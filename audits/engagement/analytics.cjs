// Exercise the real queue without a device, network or credentials.
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const { setImmediate: tick } = require('node:timers/promises');

function load(path, imports = {}) {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const result = {};
  new Function('exports', 'require', outputText)(result, name => imports[name]);
  return result;
}
const storage = new Map();
const sent = [];
let id = 'a';
let offline = true;
const session = () => id && ({ user: { id }, access_token: id });
const supabase = {
  auth: {
    getSession: async () => ({ data: { session: session() } }),
    getUser: async () => ({ data: { user: session()?.user } }),
  },
  from: () => ({ update: () => ({ eq: async () => ({}) }) }),
  rpc: (_, { p_events }) => ({
    async setHeader(key, value) {
      if (offline) return { error: true };
      sent.push({ key, value, batch: p_events });
      await tick();
      return {};
    },
  }),
};
const { AnalyticsService: service } = load('src/services/analytics.service.ts', {
  '@/utils/analytics-events': load('src/utils/analytics-events.ts'),
  '@/lib/supabase/client': { supabase },
  '@/state/auth': { useAuthStore: { getState: () => ({ session: session() }) } },
  '@react-native-async-storage/async-storage': { default: {
    getItem: async key => storage.get(key),
    setItem: async (key, value) => storage.set(key, value),
    removeItem: async key => storage.delete(key),
  } },
});
async function verify() {
  const track = () => service.track('agenda_viewed');
  for (let i = 0; i < 47; i++) track();
  await tick();
  assert.equal(sent.length, 0);
  offline = false;
  const flushing = service.flush();
  track();
  await flushing;
  assert.deepEqual(sent.map(r => r.batch.length), [20, 20, 8]);
  assert.equal(new Set(sent.flatMap(r => r.batch.map(e => e.client_event_id))).size, 48);
  assert.ok(sent.every(r => r.key === 'Authorization' && r.value === 'Bearer a'));
  offline = true;
  track();
  await tick();
  id = 'b';
  offline = false;
  await service.flush();
  assert.equal(sent.length, 3);
  track();
  await tick();
  await tick();
  assert.equal(sent[3].value, 'Bearer b');
  assert.equal(sent[3].batch.length, 1);
  offline = true;
  track();
  await tick();
  await service.setOptOut(true);
  offline = false;
  track();
  await tick();
  await service.flush();
  assert.equal(storage.has('analytics_queue_v1'), false);
  assert.equal(sent.length, 4);
  console.log('PASS offline, concurrent insert, account switch, opt-out');
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
