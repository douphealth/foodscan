/* v63: cloud backup, hardened (replaces the v52-v62 token endpoint).
 * Off unless FOODSCAN_SYNC=1 and a D1 binding FOOD_DB exist. The shipped app does not call it, so it is dormant by default.
 * The backup key is a client-generated 256-bit secret sent only in the Authorization header (never in the address, so it is never logged);
 * the server stores only its SHA-256, accepts only an opaque base64 blob (a readable JSON backup is refused), caps size, rows and write
 * rate, answers unknown keys with a plain 404, lets the owner delete, and forgets backups after 180 days. */
const FS63_SYNC_MAX = 262144, FS63_SYNC_ROWS = 20000, FS63_SYNC_RETENTION = 180 * 86400000, FS63_SYNC_GAP = 5000;
const fs63SyncReady = new WeakMap();
const fs63Sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const fs63Token = request => (request.headers.get('Authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1] || null;
async function fs63Sync(request, env) {
  if (env?.FOODSCAN_SYNC !== '1' || !env?.FOOD_DB) return error('route_not_found', 'Unknown API route.', 404);
  if (new URL(request.url).searchParams.has('token')) return error('token_in_url_refused', 'Send the backup key in the Authorization header, never in the address.', 400);
  const db = env.FOOD_DB, headers = { 'Cache-Control': 'no-store' };
  try {
    // 108.6: cloud_sync_v2 comes from d1-schema/food_db.sql. Backups older than 180 days are deleted (at most once an hour per server), not only when full.
    const now0 = Date.now(); if ((fs63SyncReady.get(db) || 0) < now0 - 3600e3) { fs63SyncReady.set(db, now0); await db.prepare('DELETE FROM cloud_sync_v2 WHERE updated_at<?').bind(now0 - FS63_SYNC_RETENTION).run(); }
    if (request.method === 'POST') {
      const token = fs63Token(request); if (!token) return error('unauthorized', 'A 256-bit backup key is required.', 401, {}, headers);
      let body; try { body = JSON.parse(await boundedRequest(request, FS63_SYNC_MAX + 2048)); } catch { return error('bad_request', 'Send JSON.', 400, {}, headers); }
      const data = body?.data;
      if (typeof data !== 'string' || !data || data.length > FS63_SYNC_MAX || !/^[A-Za-z0-9+/_=-]+$/.test(data)) return error('bad_request', 'The backup must be one encrypted base64 blob of at most 256 KB.', 400, {}, headers);
      const id = await fs63Sha(token), now = Date.now();
      // 108.6: one statement decides both limits, so two backups at the same moment cannot both pass a check made before either was written:
      // an existing backup is replaced only if it is at least FS63_SYNC_GAP old; a new one is added only while fewer than FS63_SYNC_ROWS are kept.
      const saved = await db.prepare('INSERT INTO cloud_sync_v2(id,payload,created_at,updated_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM cloud_sync_v2) < ? OR EXISTS (SELECT 1 FROM cloud_sync_v2 WHERE id=?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at WHERE cloud_sync_v2.updated_at <= ? RETURNING updated_at')
        .bind(id, data, now, now, FS63_SYNC_ROWS, id, now - FS63_SYNC_GAP).first();
      if (saved) return new Response(null, { status: 204, headers });
      const existing = await db.prepare('SELECT updated_at FROM cloud_sync_v2 WHERE id=?').bind(id).first();
      if (existing) return error('rate_limited', 'Wait a few seconds between backups.', 429, {}, { ...headers, 'Retry-After': '5' });
      return error('capacity', 'Backups are full. Try again later.', 503, {}, headers);
    }
    if (request.method === 'GET' || request.method === 'DELETE') {
      const token = fs63Token(request); if (!token) return error('unauthorized', 'A 256-bit backup key is required.', 401, {}, headers);
      const id = await fs63Sha(token);
      if (request.method === 'DELETE') { await db.prepare('DELETE FROM cloud_sync_v2 WHERE id=?').bind(id).run(); return new Response(null, { status: 204, headers }); }
      const row = await db.prepare('SELECT payload, updated_at FROM cloud_sync_v2 WHERE id=? AND updated_at>=?').bind(id, Date.now() - FS63_SYNC_RETENTION).first();
      if (!row) { await db.prepare('DELETE FROM cloud_sync_v2 WHERE id=? AND updated_at<?').bind(id, Date.now() - FS63_SYNC_RETENTION).run(); return error('not_found', 'No backup found.', 404, {}, headers); } // an expired backup is deleted, not kept
      return json({ status: 'success', data: row.payload, updatedAt: row.updated_at }, 200, headers);
    }
    return error('method_not_allowed', 'Use GET, POST or DELETE.', 405, {}, headers);
  } catch { return error('sync_error', 'Cloud backup failed.', 500, {}, headers); }
}
/* END v63 sync */

/* v60.1: static source catalogue, isolated from upstream availability. */
const fs60Files=new Map(),fs61AssetText=new WeakMap(),fs61AssetChecks=new WeakMap();
const FS61_ROOT='/assets/greece-r20261208/';
async function fs60ReadAsset(request,env,name){
 if(!/^(index|categories|search|codes-\d{2}|part-[a-z0-9-]+)\.json$/.test(name))throw new Error('catalogue_path');
 const key=new URL(request.url).origin+'|'+name;
 if(!fs60Files.has(key)){
  const task=(async()=>{const response=await env.ASSETS.fetch(new Request(new URL(FS61_ROOT+name,request.url)));if(!response.ok)throw new Error('catalogue_asset_missing');const raw=await response.text();if(raw.length>4*1024*1024)throw new Error('catalogue_asset_too_large');const data=JSON.parse(raw);if(data.schema!==2)throw new Error('catalogue_asset_invalid');fs61AssetText.set(data,raw);return data;})();
  fs60Files.set(key,task);task.catch(()=>{if(fs60Files.get(key)===task)fs60Files.delete(key);});
  if(fs60Files.size>48)for(const old of fs60Files.keys())if(old!==key&&!old.endsWith('|index.json')){fs60Files.delete(old);break;}
 }
 return fs60Files.get(key);
}
async function fs60Manifest(request,env,allowExpired=false){
 const m=await fs60ReadAsset(request,env,'index.json');
 if(m.schema!==2||m.country!=='greece'||!Number.isFinite(m.exportedAt)||m.exportedAt<=0||m.exportedAt>Date.now()+300000||Date.now()-m.exportedAt>(allowExpired?365:90)*86400000)throw new Error('catalogue_expired');
 return m;
}
async function fs61Rows(request,env,m,files){
 const products=[],failures=[];
 for(let i=0;i<files.length;i+=3){
  const batch=await Promise.allSettled(files.slice(i,i+3).map(async name=>{
   if(!m.shards[name])throw new Error('catalogue_path');const data=await fs60ReadAsset(request,env,name);
   if(data.revision!==m.revision||data.exportedAt!==m.exportedAt||!Array.isArray(data.products)||data.products.length!==m.shards[name].count)throw new Error('catalogue_revision_mismatch');
   if(m.integrity==='sha256'){
    if(!fs61AssetChecks.has(data)){const check=(async()=>{const bytes=new TextEncoder().encode(fs61AssetText.get(data)||'');const expected=m.shards[name];if(bytes.length!==expected.bytes)throw new Error('catalogue_integrity_failed');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==expected.sha256)throw new Error('catalogue_integrity_failed');})();fs61AssetChecks.set(data,check);check.catch(()=>{fs61AssetChecks.delete(data);fs60Files.delete(new URL(request.url).origin+'|'+name);});}
    await fs61AssetChecks.get(data);
   }return data.products;
  }));
  for(let j=0;j<batch.length;j++){const item=batch[j];if(item.status==='fulfilled')products.push(...item.value);else failures.push({file:files[i+j],code:String(item.reason.message||'catalogue_unavailable')});}
 }
 return {products,failures};
}
async function fs60LocalAlternatives(request,env){
 const u=new URL(request.url),country=marketCountry(request),category=u.searchParams.get('category')||'',page=marketPage(request);
 if(u.searchParams.get('refresh')==='1')return null;
 // 101 (fix 8): the bundled catalogue is a GREEK supermarket catalogue. Outside Greece it never supplies "better choices" (v100 let
 // Greek products whose OFF record also lists France, e.g. «Μερέντα», into French results); the live, country-filtered search answers.
 if(!fs101Greek(request))return null;
 if(!/^[a-z]{2}:[a-z0-9][a-z0-9-]{1,100}$/.test(category))return error('invalid_category','Choose a source-listed food category.',400);
 if(!page)return error('invalid_page','Page must be from 1 to 50.',400);
 try{
  const m=await fs60Manifest(request,env),index=await fs60ReadAsset(request,env,'categories.json');
  if(index.revision!==m.revision)throw new Error('catalogue_revision_mismatch');
  const data=await fs61Rows(request,env,m,index.categories[category]||[]);
  const products=data.products.filter(p=>p.categories_tags?.includes(category));
  if(!products.length&&data.failures.length)return null;
  products.sort((a,b)=>String(a.code).localeCompare(String(b.code)));const size=48,total=products.length;
  return json({products:products.slice((page-1)*size,page*size),country:country||null,category,page,total,hasMore:page*size<total,partial:false,recordMode:'dated-catalogue-record-v1',provider:'off-catalogue',source:'Open Food Facts daily CSV export',fetchedAt:m.exportedAt,
   catalogue:{status:data.failures.length?'partial':'ready',datasetMarket:'greece',market:country||'any',marketCoverage:country&&country!=='greece'?'listed-subset':'greece-snapshot',failedFiles:data.failures,count:m.productCount,exportedAt:m.exportedAt,revision:m.revision,source:m.source},version:VERSION,coverage:m.coverage},200,{'X-FoodScan-Cache':'BUNDLED-CATALOGUE','Cache-Control':'public, max-age=300'});
 }catch{return null;}
}
/* 101: which record answers /api/product.
 *  - Outside Greece the bundled GREEK catalogue is never used (fix 8): the live Open Food Facts record (edge-cached, saved copies
 *    up to 30 days when the source is busy) answers, and the phone reads Open Food Facts directly if this server is paused.
 *  - In Greece (fix 3) the catalogue is a dated export (30 Oct 2026, no categories): the live record is asked for in parallel,
 *    within FS_LIVE_UPGRADE_MS, and wins when it is at least as recent (it carries categories and any later correction).
 *    The catalogue answers when the live record is slow, busy or missing. */
const FS_LIVE_UPGRADE_MS = 1800;
/* 111: when Open Food Facts is slow and this data centre still has the last record (kept up to 30 days), that record answers after 1.5 s, marked STALE as it
 * always was after a failure, and the read goes on in the background and renews the copy. Without a kept record nothing changes. */
const FS_STALE_AFTER_MS = 1500;
async function fs111Soon(request, ctx, code, task) {
  const cache = globalThis.caches?.default; if (!cache) return await task;
  let timer; const early = await Promise.race([task, new Promise((ok) => { timer = setTimeout(() => ok(null), FS_STALE_AFTER_MS); })]); clearTimeout(timer);
  if (early) return early;
  ctx?.waitUntil?.(task.then(() => {}, () => {}));
  const kept = await staleCopy(cache, new Request(`${new URL(request.url).origin}/api/cache/${CACHE_SCHEMA}/stale/product/${code.padStart(14, "0")}`));
  return kept ? withCache(kept, "STALE", { "X-FoodScan-Country": request.cf?.country || "" }) : await task;
}
function fs101Greek(request) { const c = marketCountry(request); return c === 'greece' || (!c && !request.cf?.country); }
async function fs101Product(request, env, ctx, code) {
  const refresh = new URL(request.url).searchParams.get('refresh') === '1';
  if (!fs101Greek(request)) return refresh ? await productResponse(request, env, ctx, code) : await fs111Soon(request, ctx, code, productResponse(request, env, ctx, code));
  if (refresh) {
    /* 109.0.1: ?refresh=1 is the app's background check of a record it already shows. When the source is busy, limited or down, the answer is the dated
     * catalogue record, marked refresh.ok=false with the reason and a Retry-After. With no stored record the failure itself is the answer. */
    const live = await productResponse(request, env, ctx, code);
    if (live.status !== 429 && live.status < 500) return live;
    const stored = await fs60LocalProduct(request, env, code); if (!stored) return live;
    const why = (await live.clone().json().catch(() => null))?.error, wait = Math.max(1, Number(live.headers.get('Retry-After')) || 60);
    return json({ ...await stored.json(), refresh: { ok: false, code: why?.code || 'upstream_http', status: live.status, retryAfter: wait } }, 200, { 'X-FoodScan-Cache': 'DATED-CATALOGUE', 'X-FoodScan-Refresh': 'failed', 'Retry-After': String(wait) });
  }
  // 111: the live record is asked for together with the catalogue file, not after it (the same number of requests; the wait for the slower of the two, not the sum)
  const live0 = productResponse(request, env, ctx, code); live0.catch(() => {});
  const local = await fs60LocalProduct(request, env, code);
  if (!local) return await fs111Soon(request, ctx, code, live0);
  const liveTask = live0.catch(() => null);
  if (ctx?.waitUntil) ctx.waitUntil(liveTask.then(() => {}));
  const live = await Promise.race([liveTask, new Promise((ok) => setTimeout(() => ok(null), FS_LIVE_UPGRADE_MS))]);
  if (live && live.status === 200 && live.headers.get('X-FoodScan-Cache') !== 'STALE') {
    try {
      const [lb, cb] = await Promise.all([live.clone().json(), local.clone().json()]);
      const lt = Number(lb?.product?.last_modified_t) || 0, ct = Number(cb?.product?.last_modified_t) || 0;
      if (lb?.product && lt >= ct) { const h = new Headers(live.headers); h.set('X-FoodScan-Record', 'live-newer-than-catalogue'); return new Response(live.body, {status:200, headers:h}); }
    } catch {}
  }
  return local;
}
async function fs60LocalProduct(request,env,code){
 try{
  const m=await fs60Manifest(request,env,true),key=String(code).padStart(14,'0'),bucket=String(Number(key.slice(-6))%32).padStart(2,'0'),index=await fs60ReadAsset(request,env,`codes-${bucket}.json`);
  if(index.revision!==m.revision)return null;const file=index.codes?.[key];if(!file)return null;
  const data=await fs61Rows(request,env,m,[file]),product=data.products.find(p=>String(p.code).padStart(14,'0')===key);if(!product)return null;
  // family: the catalogue's product family (the shard the barcode is filed in); 87.2 uses it to find similar products for records with no nutrition
  return json({status:1,product,fetchedAt:m.exportedAt,catalogueSnapshot:{provider:'openfoodfacts-daily-export',exportedAt:m.exportedAt,revision:m.revision,source:m.source,family:(/^part-([a-z-]+)-\d+\.json$/.exec(file)||[])[1]||null},version:VERSION},200,{'X-FoodScan-Cache':'DATED-CATALOGUE'});
 }catch{return null;}
}
