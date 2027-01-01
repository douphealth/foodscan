#!/usr/bin/env node
/** The worker has no imports: the two modules that the page and the server share are copied here, without "export" and "import".
 *    node tools/sync-domain.mjs     then: node build.mjs --update-manifest && node build.mjs
 *  qa/after10902.test.mjs and qa/after11400.test.mjs fail when a copy is old. */
import fs from 'node:fs';
const root = new URL('..', import.meta.url), read = f => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n'), bare = t => t.replace(/^export /gm, '').replace(/^import .*\n/gm, '').trimEnd();
const put = (f, from, test, name, first, give) => fs.writeFileSync(new URL(f, root), `// ${f}\n// the same text as ${from} without "export" and "import" (${test} compares them)\nvar ${name} = /* @__PURE__ */ (() => {\n${first}${bare(read(from))}\nreturn { ${give} };\n})();\n`);
put('src/domain/tongues.js', 'assets/fs-tongues-v119.mjs', 'qa/after11400.test.mjs', 'tongues', '', 'fold, tonguesOf, named, wishes, flourOpen, TONGUES');
put('src/domain/second-look.js', 'assets/fs-read-v119.mjs', 'qa/after10902.test.mjs', 'secondLook', 'const { tonguesOf, flourOpen } = tongues;\n', 'doubt, readable');
console.log('copied: tongues, second-look');
