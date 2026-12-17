const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../www/js/practice-activity.js'), 'utf8');
const load = () => import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup(post) {
  let user = { id: 12, token: 'session' }, seq = 0;
  const values = new Map(), timers = [];
  const storage = { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  return { values, timers, storage, getUser: () => user, setUser: value => { user = value; },
    options: { getUser: () => user, storage, post, makeId: () => String(++seq),
      schedule: (callback, delay) => { timers.push({ callback, delay }); return timers.length; }, cancel: () => {} } };
}

test('repeated identical evaluations each send an activity marker without score/transcript/date', async () => {
  const { createPracticeActivityReporter } = await load(); const calls = [];
  const env = setup(async (user, payload) => { calls.push({ user: user.id, payload }); return { ok: true, data: { ok: true } }; });
  const reporter = createPracticeActivityReporter(env.options);
  reporter.record('training_word'); await tick(); reporter.record('training_word'); await tick();
  assert.equal(calls.length, 2); assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(calls[0].payload, { kind: 'training_word' }); assert.equal(env.values.size, 0);
  reporter.record('app_open'); await tick(); assert.equal(calls.length, 2);
});

test('failed sends survive restart and retry only for the owning account', async () => {
  const { createPracticeActivityReporter } = await load();
  const env = setup(async () => { throw Error('offline'); });
  createPracticeActivityReporter(env.options).record('free_practice'); await tick();
  assert.equal(env.values.size, 1); assert.equal(env.timers[0].delay, 30000);
  const owners = []; env.options.post = async user => { owners.push(user.id); return { ok: true }; };
  const restarted = createPracticeActivityReporter(env.options);
  env.setUser({ id: 99, token: 'other' }); await restarted.flush(); assert.deepEqual(owners, []);
  env.setUser({ id: 12, token: 'renewed' }); await restarted.flush();
  assert.deepEqual(owners, [12]); assert.equal(env.values.size, 0);
});

test('an acknowledgement cannot erase a newer attempt arriving in flight; anonymous attempts stay anonymous', async () => {
  const { createPracticeActivityReporter } = await load(); let resolve;
  const env = setup(() => new Promise(done => { resolve = done; }));
  const reporter = createPracticeActivityReporter(env.options);
  env.setUser(null); reporter.record('free_practice'); assert.equal(env.values.size, 0);
  env.setUser({ id: 12, token: 'session' }); reporter.record('training_word');
  reporter.record('training_phrase'); resolve({ ok: true }); await tick();
  assert.equal(env.values.size, 1);
  assert.equal(JSON.parse([...env.values.values()][0]).kind, 'training_phrase');
  assert.equal(env.timers[0].delay, 0);
});
