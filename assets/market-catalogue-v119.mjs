import {parseProduct,validBarcode} from './domain-v119.mjs';
export const CATALOGUE_URL='/assets/greece-r20261208/index.json';
export const SNAPSHOT_MAX_AGE=90*86400000;
const ROOT='/assets/greece-r20261208/';
const SEARCH_URL='/assets/search-index-v118.json'; // 111: the same rows column by column (tools/build-search-index.mjs), a third smaller on the wire and quicker to read
const ageOK=(at,now=Date.now(),max=SNAPSHOT_MAX_AGE)=>Number.isFinite(at)&&at>0&&at<=now+300000&&now-at<=max;
/** Past 90 days a snapshot is no longer evidence for recommendations, but lookups and search keep working (labelled) for up to a year. */
export const LOOKUP_MAX_AGE=365*86400000;
export function snapshotUsable(p,now=Date.now()) {
 const s=p?.catalogueSnapshot;
 return p?.provenance==='off'&&!p.partial&&validBarcode(String(p.barcode||''))&&s?.provider==='openfoodfacts-daily-export'&&ageOK(s.exportedAt,now);
}
const abortError=()=>new DOMException('Aborted','AbortError');
/** 112.0.4: five files at a time; the next one starts as soon as one is done (it was three, then the next three). While narrow() says so only two files share the line:
 * the first rows of a list hang on them. Answers as Promise.allSettled does, in order. */
const LANES=5;
async function settled(list,job,signal,narrow=()=>false){
 const out=new Array(list.length),extra=[];let next=0,wide=!narrow();const start=wide?LANES:2;
 const lane=async()=>{while(next<list.length&&!signal?.aborted){const i=next++;try{out[i]={status:'fulfilled',value:await job(list[i])};}catch(reason){out[i]={status:'rejected',reason};}
  if(!wide&&!narrow()){wide=true;for(let n=start;n<LANES;n++)extra.push(lane());}}};
 await Promise.all(Array.from({length:start},lane));await Promise.all(extra);if(signal?.aborted)throw abortError();return out;
}
class CatalogueError extends Error{constructor(code,status=0){super(code);this.name='CatalogueError';this.code=code;this.status=status;}}
function waitFor(task,signal){
 if(signal?.aborted)return Promise.reject(abortError());
 return new Promise((resolve,reject)=>{const cancel=()=>reject(abortError());signal?.addEventListener('abort',cancel,{once:true});task.then(resolve,reject).finally(()=>signal?.removeEventListener('abort',cancel));});
}
const fold=value=>String(value||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/ς/g,'σ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* 62.0 search key. Greek and Latin spellings of the same word reduce to one skeleton, so "γιωτης", "Giotis" and "GIOTIS" meet, and a shopper
 * typing Greeklish ("galaktos", "feta", "xalvas") finds the Greek record. The same function builds the index at release time and folds the
 * query in the browser, so the two can never drift. Accents, final sigma, punctuation and double letters are normalised first. */
const GREEK={'α':'a','β':'v','γ':'g','δ':'d','ε':'e','ζ':'z','η':'i','θ':'th','ι':'i','κ':'k','λ':'l','μ':'m','ν':'n','ξ':'x','ο':'o','π':'p','ρ':'r','σ':'s','τ':'t','υ':'y','φ':'f','χ':'ch','ψ':'ps','ω':'o'};
const DIGRAPHS=[[/ou/g,'u'],[/ei/g,'i'],[/oi/g,'i'],[/ai/g,'e'],[/ph/g,'f'],[/th/g,'t'],[/ch/g,'x'],[/kh/g,'x'],[/y/g,'i'],[/w/g,'v'],[/ps/g,'p'],[/mp/g,'b'],[/nt/g,'d'],[/gk/g,'g'],[/gg/g,'g'],[/(.)\1+/g,'$1']];
export function skeleton(value){
 // Greek digraphs first (ου, ει, οι, αι, μπ, ντ, γκ, αυ/ευ), then letter by letter.
 let s=fold(value).replace(/ου/g,'u').replace(/[εου]ι/g,'i').replace(/αι/g,'e').replace(/μπ/g,'b').replace(/ντ/g,'d').replace(/γ[κγ]/g,'g')
  .replace(/([αε])υ(?=[κξπστφχψ])/g,'$1f').replace(/([αε])υ/g,'$1v');
 s=s.replace(/[α-ω]/g,c=>GREEK[c]??c);
 for(const [re,to] of DIGRAPHS)s=s.replace(re,to);
 return s.replace(/\s+/g,' ').trim();
}
const market=value=>value==='any'||!value?'':String(value).toLowerCase().replace(/^en:/,'');
const keyOf=value=>String(value).padStart(14,'0');
const listed=(p,country)=>!country||p.countries?.includes('en:'+country);
function trimLRU(map,max,protectedKey){for(const key of map.keys()){if(map.size<=max)break;if(key!==protectedKey)map.delete(key);}}
/** 111: rows of the compact index: file runs, codes as differences in base 36 (! = 8 digits, ~ = 14), one line of text per food, one digit q. */
export function readIndex(d){
 const codes=d.codes.split(','),texts=d.text.split('\n'),out=new Array(codes.length);let prev=0,f=0,left=d.files[0]?.[1]||0;
 for(let i=0;i<codes.length;i++){while(left===0&&f<d.files.length-1)left=d.files[++f][1];left--;
  const raw=codes[i],end=raw[raw.length-1],odd=end==='!'||end==='~';prev+=parseInt(odd?raw.slice(0,-1):raw,36);
  out[i]={code:String(prev).padStart(end==='!'?8:end==='~'?14:13,'0'),file:d.files[f][0],text:' '+texts[i]+' ',norm:texts[i],q:d.q.charCodeAt(i)-48};}
 return out;
}
export function createCatalogue(fetcher=(...args)=>fetch(...args)){
 const cache=new Map(),raws=new Map(),normalized=new Map(),searchRows=new Map(),searchIndexes=new Map();
 let early=null; // 111: the first search asks for the index together with the manifest
 const counters={requests:0,rawHits:0,normalizedHits:0,recordsParsed:0,hashChecks:0};
 function read(file){
  if(!/^(?:index|categories|search|codes-\d{2}|part-[a-z0-9-]+)\.json$/.test(file))return Promise.reject(new CatalogueError('catalogue_invalid_path'));
  if(cache.has(file)){counters.rawHits++;const hit=cache.get(file);cache.delete(file);cache.set(file,hit);return hit;}
  const job=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
   try{counters.requests++;const res=await fetcher(ROOT+file,{signal:controller.signal});if(!res.ok)throw new CatalogueError(res.status===404?'catalogue_asset_missing':'catalogue_asset_unavailable',res.status);
    const text=await res.text();if(text.length>4*1024*1024)throw new CatalogueError('catalogue_asset_too_large');
    let data;try{data=JSON.parse(text);}catch{throw new CatalogueError('catalogue_asset_invalid');}
    if(!data||data.schema!==2)throw new CatalogueError('catalogue_asset_invalid');
    return {data,text};
   }catch(e){if(e.name==='AbortError')throw new CatalogueError('catalogue_asset_timeout');throw e;}finally{clearTimeout(timer);}
  })();cache.set(file,job);job.catch(()=>{if(cache.get(file)===job)cache.delete(file);});trimLRU(cache,16,'index.json');return job;
 }
 async function manifest(signal,{allowExpired=false}={}){
  const {data:m}=await waitFor(read('index.json'),signal);
  if(m.country!=='greece'||!ageOK(m.exportedAt,Date.now(),allowExpired?LOOKUP_MAX_AGE:SNAPSHOT_MAX_AGE))throw new CatalogueError('catalogue_expired');
  if(!m.shards||!m.families||m.barcodeBuckets!==32||!Number.isInteger(m.productCount)||m.productCount<=0)throw new CatalogueError('catalogue_asset_invalid');return m;
 }
 function checkRevision(batch,m){if(batch.revision!==m.revision||batch.schema!==2)throw new CatalogueError('catalogue_revision_mismatch');}
 const snapshotOf=m=>({provider:'openfoodfacts-daily-export',exportedAt:m.exportedAt,revision:m.revision,source:m.source});
 /** Fetches, size-checks and hash-checks one shard and returns its raw records. No record is parsed here: a barcode lookup parses one. */
 function loadRaw(m,file,signal){
  const cacheKey=m.revision+'|'+file;
  if(raws.has(cacheKey)){counters.normalizedHits++;const value=raws.get(cacheKey);raws.delete(cacheKey);raws.set(cacheKey,value);return waitFor(value,signal);}
  const job=(async()=>{
   const {data,text}=await read(file);checkRevision(data,m);
   if(data.exportedAt!==m.exportedAt||!Array.isArray(data.products)||data.products.length!==m.shards[file].count)throw new CatalogueError('catalogue_asset_invalid');
   const expected=m.shards[file];
   // The application origin supplies the manifest. This detects corrupt/mixed deploys,
   // not a cryptographic certification of the underlying community nutrition data.
   if(m.integrity==='sha256'){
    if(!globalThis.crypto?.subtle)throw new CatalogueError('catalogue_integrity_unavailable');
    const bytes=new TextEncoder().encode(text);if(bytes.length!==expected.bytes)throw new CatalogueError('catalogue_integrity_failed');
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');counters.hashChecks++;
    if(hash!==expected.sha256)throw new CatalogueError('catalogue_integrity_failed');
   }
   const byRaw=new Map(),parsed=new Map();
   for(const raw of data.products){const code=keyOf(raw.code);if(byRaw.has(code))throw new CatalogueError('catalogue_duplicate_barcode');byRaw.set(code,raw);}
   return {raws:data.products,byRaw,parsed};
  })();raws.set(cacheKey,job);job.catch(()=>{if(raws.get(cacheKey)===job)raws.delete(cacheKey);cache.delete(file);});trimLRU(raws,12,cacheKey);
  return waitFor(job,signal);
 }
 function parseOne(m,shard,raw){
  const code=keyOf(raw.code);if(shard.parsed.has(code))return shard.parsed.get(code);
  const value=parseProduct({product:raw,fetchedAt:m.exportedAt},String(raw.code));counters.recordsParsed++;
  const p=value&&{...value,stores:String(raw.stores||'').slice(0,500),catalogueSnapshot:snapshotOf(m)};
  shard.parsed.set(code,p||null);return p||null;
 }
 async function loadShard(m,file,signal){
  const cacheKey=m.revision+'|'+file;
  if(normalized.has(cacheKey)){counters.normalizedHits++;const value=normalized.get(cacheKey);normalized.delete(cacheKey);normalized.set(cacheKey,value);return waitFor(value,signal);}
  const job=(async()=>{
   const shard=await loadRaw(m,file);const products=[];
   for(const raw of shard.raws){const p=parseOne(m,shard,raw);if(p)products.push(p);}
   return {products,byCode:new Map(products.map(p=>[keyOf(p.barcode),p]))};
  })();normalized.set(cacheKey,job);job.catch(()=>{if(normalized.get(cacheKey)===job)normalized.delete(cacheKey);});trimLRU(normalized,8,cacheKey);
  return waitFor(job,signal);
 }
 async function rows(m,files,signal){
  const output=[],failed=[],paths=[...new Set(files)].filter(f=>m.shards[f]&&/^part-[a-z0-9-]+\.json$/.test(f));let loaded=0;
  if(signal?.aborted)throw abortError();
  (await settled(paths,f=>loadShard(m,f,signal),signal)).forEach((result,i)=>{if(result.status==='fulfilled'){loaded++;output.push(...result.value.products);}else{if(signal?.aborted)throw abortError();failed.push({file:paths[i],code:result.reason.code||'catalogue_asset_unavailable'});}});
  return {products:output,loaded,failed,requested:paths.length};
 }
 const info=(m,country='',rest={})=>({status:'ready',count:m.productCount,exportedAt:m.exportedAt,source:m.source,revision:m.revision,market:country||'any',datasetMarket:'greece',marketCoverage:country&&country!=='greece'?'listed-subset':'greece-snapshot',...rest});
 async function query(plan,{country='greece',signal}={}){
  country=market(country);
  // 101 (fix 8): this is a GREEK supermarket catalogue. For any other market (or no known market) it answers nothing, so the live,
  // country-filtered source is used and no Greek product reaches a non-Greek shopper's "better choices".
  if(country!=='greece')return {products:[],catalogue:{status:'not_this_market',market:country||'any',datasetMarket:'greece',matchingRecords:0,failedFiles:[]}};
  const m=await manifest(signal);let files=[],filterTags=null;
  if(plan?.family&&m.families[plan.family]){
   files=[...m.families[plan.family].files];
   // 64.0: a refreshed catalogue is partitioned by the builder's family guess, which can differ from the app's for some products. The shards that hold the
   // product's own SPECIFIC category tags (a handful of shards, never a broad tag) are read as well, so a partition difference cannot hide a candidate.
   if(plan.candidates?.length){const {data:index}=await waitFor(read('categories.json'),signal);checkRevision(index,m);
    for(const c of plan.candidates){if(c.family)continue;const tagFiles=index.categories?.[c.tag]||[];if(tagFiles.length&&tagFiles.length<=6)files.push(...tagFiles);}}
  }
  else if(plan?.candidates?.length){const {data:index}=await waitFor(read('categories.json'),signal);checkRevision(index,m);filterTags=plan.candidates.map(c=>c.tag);files=filterTags.flatMap(tag=>index.categories?.[tag]||[]);}
  const data=await rows(m,files,signal);
  const products=data.products.filter(p=>listed(p,country)&&(!filterTags||p.categories.some(c=>filterTags.includes(c))));
  return {products,catalogue:info(m,country,{status:data.failed.length?(data.loaded?'partial':'unavailable'):'ready',loadedFiles:data.loaded,totalFiles:data.requested,failedFiles:data.failed,matchingRecords:products.length,family:plan?.family||null})};
 }
 async function product(code,{signal,country}={}){
  if(!validBarcode(String(code)))return null;
  if(country!==undefined&&market(country)!=='greece')return null; // 101 (fix 8)
  const key=keyOf(code),bucket=String(Number(key.slice(-6))%32).padStart(2,'0');read(`codes-${bucket}.json`).catch(()=>{}); // 111: asked for together with the manifest (which must say 32 buckets)
  const m=await manifest(signal,{allowExpired:true}),{data:index}=await waitFor(read(`codes-${bucket}.json`),signal);checkRevision(index,m);const file=index.codes?.[key];if(!file)return null;
  if(!m.shards[file])throw new CatalogueError('catalogue_invalid_path');
  const shard=await loadRaw(m,file,signal),raw=shard.byRaw.get(key);
  return raw?parseOne(m,shard,raw):null;
 }
 /** 108.5: whether the catalogue lists a barcode: the index and one small codes file, both kept for product() to reuse. A caller can then ask
  *  for the live record while product() reads the (much larger) part file, instead of after it. */
 async function lists(code,{signal,country}={}){
  if(!validBarcode(String(code)))return false;
  if(country!==undefined&&market(country)!=='greece')return false;
  const key=keyOf(code),bucket=String(Number(key.slice(-6))%32).padStart(2,'0');read(`codes-${bucket}.json`).catch(()=>{});
  const m=await manifest(signal,{allowExpired:true}),{data:index}=await waitFor(read(`codes-${bucket}.json`),signal);checkRevision(index,m);const file=index.codes?.[key];
  return Boolean(file&&m.shards[file]);
 }
 /** The 62.0 index carries a precomputed skeleton per row; an older deployment without it falls back to folding every row once. */
 async function searchIndex(m,signal){
  if(searchIndexes.has(m.revision))return searchIndexes.get(m.revision);
  const job=(async()=>{
   try{
    const asked=early||fetcher(SEARCH_URL);early=null;const res=await waitFor(asked,signal);
    if(res.ok){const data=await res.json();if(data?.schema===3&&data.revision===m.revision&&data.q?.length===m.productCount)return readIndex(data);}
   }catch(e){if(e?.name==='AbortError'&&signal?.aborted)throw e;}
   const {data:index}=await waitFor(read('search.json'),signal);checkRevision(index,m);
   return index.rows.map(row=>{const norm=skeleton(row[1]+' '+row[2]);return {code:row[0],file:row[3],countries:row[4],text:' '+norm+' ',norm};});
  })();searchIndexes.set(m.revision,job);job.catch(()=>{if(searchIndexes.get(m.revision)===job)searchIndexes.delete(m.revision);});return job;
 }
 /** 112.0.3: the words of the index and how many foods have each, for the spelling help; made the first time somebody mistypes. */
 const vocabulary=new WeakMap();
 function wordsIn(index){let v=vocabulary.get(index);if(!v){v=new Map();for(const x of index)for(const w of new Set(x.norm.split(' ')))if(w)v.set(w,(v.get(w)||0)+1);vocabulary.set(index,v);}return v;}
 /** 111: the index is asked for together with the manifest. 112.0.4: read to its end at once, so that a warm start leaves nothing on the way. */
 function askIndex(){if(searchIndexes.size||early)return;const job=early=Promise.resolve().then(()=>fetcher(SEARCH_URL)).then(async res=>{const text=res.ok?await res.text():'';return {ok:res.ok,json:async()=>JSON.parse(text)};});job.catch(()=>{if(early===job)early=null;});}
 /** 112.0.4: somebody touches the search field, or stops for a moment in the middle of a word: what the answer will need is fetched now. Files of this app only, nothing is asked of the server's search. */
 let warming=null;
 async function warm(query='',{country='greece'}={}){
  if(market(country)!=='greece')return;askIndex();read('index.json').catch(()=>{});warming?.abort();
  // from four letters on the beginning of a word finds the word; a newer word stops the files of the one before that have not started
  if(skeleton(query).split(' ').at(-1).length>3)await search(query,{country,signal:(warming=new AbortController()).signal,seen:()=>{}}).catch(()=>{});
 }
 /** Ranked, country-filtered, PAGED search over the whole index. 63.0: nothing that matches is dropped: the page is cut from the full ranking
  * (no five-shard / 80-hit ceiling), only that page's shards are fetched, and a shard that fails to load is reported (failedFiles, unavailable)
  * instead of silently shrinking the list.
  * 112.0.3: mend(words, count, found) is asked only when three foods or fewer have the words as written; it names other words, or null. None had them: the
  * answer is for the other words and says so (mended). A few had them: they stay, and the answer only names the other words (maybe). */
 async function search(query,{country='greece',signal,limit=20,page=1,mend,seen}={}){
  country=market(country);let text=skeleton(query),tokens=text.split(' ').filter(Boolean),mended=null,maybe=null;
  const size=Math.max(1,Math.min(30,Math.floor(Number(limit))||20)),pageNo=Math.max(1,Math.min(500,Math.floor(Number(page))||1));
  if(country!=='greece')return {products:[],partial:false,hasMore:false,total:0,page:pageNo,pageSize:size,catalogue:{status:'not_this_market',market:country||'any',datasetMarket:'greece'}}; // 101 (fix 8)
  if(text.length<2)return {products:[],partial:false,hasMore:false,total:0,page:pageNo,pageSize:size};
  askIndex();const m=await manifest(signal,{allowExpired:true});const index=await waitFor(searchIndex(m,signal),signal);
  const has=(x,list)=>{if(country&&x.countries&&!x.countries.includes('en:'+country))return false;for(const token of list)if(!(x.text.includes(' '+token+' ')||token.length>=4&&x.text.includes(' '+token)))return false;return true;};
  if(mend){let found=0;for(const x of index)if(has(x,tokens)&&++found>3)break;
   if(found<=3){const other=await mend(wordsIn(index),list=>{let n=0;for(const x of index)if((!country||!x.countries||x.countries.includes('en:'+country))&&list.every(w=>x.text.includes(' '+w+' ')))n++;return n;},found);if(other&&found)maybe=other;else if(other){mended=other;tokens=other.map(x=>x.w);text=tokens.join(' ');}}}
  const hits=[];
  for(const x of index){
   if(!has(x,tokens))continue;
   // 106: relevance first (10-point steps); among equally relevant rows the complete records lead (q is at most 7), then the shorter text.
   hits.push({...x,rank:(x.norm.startsWith(text)?20:0)+(x.norm.includes(text)?10:0)+(x.q||0)-x.norm.length*.001});
  }
  hits.sort((a,b)=>b.rank-a.rank||String(a.code).localeCompare(String(b.code)));
  const total=hits.length,slice=hits.slice((pageNo-1)*size,pageNo*size),expired=!ageOK(m.exportedAt);
  const files=[...new Set(slice.map(x=>x.file))].filter(f=>m.shards[f]),failed=[],shards=new Map();
  /* 112.0.4: seen(products) gets the unbroken beginning of the page, once, when three or more foods are there and other files are still on their way */
  const start=()=>{const out=[];for(const x of slice){const shard=shards.get(x.file),raw=shard?.byRaw.get(keyOf(x.code));if(!raw)break;const p=parseOne(m,shard,raw);if(p&&listed(p,country))out.push(p);}return out;};
  const came=f=>{if(!seen||mended||maybe||signal?.aborted||shards.size>=files.length)return;const l=start();if(l.length>2){const tell=seen;seen=null;tell(l);}};
  (await settled(files,async f=>{const shard=await loadRaw(m,f,signal);shards.set(f,shard);came();return shard;},signal,()=>Boolean(seen))).forEach((r,i)=>{if(r.status!=='fulfilled')failed.push({file:files[i],code:r.reason.code||'catalogue_asset_unavailable'});});
  const products=[];let unavailable=0;
  for(const x of slice){const shard=shards.get(x.file),raw=shard?.byRaw.get(keyOf(x.code));if(!raw){unavailable++;continue;}const p=parseOne(m,shard,raw);if(p&&listed(p,country))products.push(p);else unavailable++;}
  return {products,partial:failed.length>0,recordMode:'dated-catalogue-record-v1',provider:'off-catalogue',source:'Open Food Facts catalogue snapshot',hasMore:pageNo*size<total,total,page:pageNo,pageSize:size,unavailable,mended,maybe,catalogue:info(m,country,{matchingRecords:total,failedFiles:failed,status:failed.length?'partial':expired?'expired':'ready',expired})};
 }
 return {query,product,lists,search,warm,manifest,stats:()=>({...counters,rawFiles:cache.size,normalizedShards:normalized.size}),clear:()=>{cache.clear();raws.clear();normalized.clear();searchRows.clear();searchIndexes.clear();}};
}
export const marketCatalogue=createCatalogue();
