/* 110: what somebody at home must not eat (see must110.shared.mjs) */
import test from 'node:test'; import { assert, setMe, home, run } from './must110.shared.mjs';
test('somebody else at home has the setting: the same rule for the whole screen', async t => {
  setMe({ avoids: [], diet: 'none' }); const { seen, bad } = await run(r => home([{ id: 'p1', name: 'Ελένη', needs: [], age: '7-10', avoids: r.avoids, diet: r.diet }])); t.diagnostic(JSON.stringify(seen)); assert.deepEqual(bad.slice(0, 5), []);
});
