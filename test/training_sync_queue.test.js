const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../www/js/init.js'), 'utf8');
const start = source.indexOf('let speakSyncTimer = null;');
const end = source.indexOf("window.addEventListener('online'", start);
assert.ok(start >= 0 && end > start, 'training sync implementation must be present');

const setup = ({ missingTraining = false } = {}) => {
  const storage = new Map();
  const timers = new Map();
  const snapshots = [];
  let timerId = 0;
  let owner = 'user:2750473';
  let respond;
  let started;
  const requestStarted = new Promise(resolve => { started = resolve; });
  const localStorage = {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value)
  };
  const window = { navigator: { onLine: true } };
  const context = {
    window, localStorage, console,
    SPEAK_EVENTS_KEY: 'events',
    SPEAK_SYNC_OWNER_KEY: 'owner',
    SPEAK_SYNC_TS_KEY: 'synced-at',
    SPEAK_SYNC_BATCH: 200,
    SPEAK_MAX_EVENTS: 500,
    SPEAK_SYNC_DEBOUNCE_MS: 4000,
    readSpeakArray: key => JSON.parse(storage.get(key) || '[]'),
    writeSpeakArray: (key, value) => storage.set(key, JSON.stringify(value)),
    getSpeakSyncOwner: () => owner,
    resolveSpeakRemoteAuth: () => ({ userId: 2750473, token: 'test-token' }),
    resolveSpeakStateEndpoints: () => ({ syncEndpoint: '/sync' }),
    resolveSpeakSyncConflictIfNeeded: async () => null,
    isSpeakSnapshotEmpty: () => false,
    hasLocalSpeakTrainingProgress: () => !missingTraining,
    resolveSpeakLocalOwnerHint: () => owner,
    buildSpeakSnapshot: () => ({}),
    buildSpeakStateHeaders: () => ({}),
    applySpeakSnapshot: (snapshot, opts) => {
      if (!missingTraining) throw new Error('unexpected snapshot application');
      snapshots.push({ snapshot, replace: opts.replace });
    },
    createSpeakEventId: () => 'generated-id',
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => timers.delete(id),
    fetch: async (_url, request) => {
      started(JSON.parse(request.body));
      return new Promise(resolve => { respond = data => resolve({ ok: true, json: async () => data }); });
    }
  };
  vm.runInNewContext(source.slice(start, end), context);
  return {
    window, storage, timers, requestStarted, snapshots,
    respond: data => respond(data),
    setOwner: value => { owner = value; },
    queue: () => JSON.parse(storage.get('events') || '[]')
  };
};

test('acknowledging a batch preserves OPEN queued while the request is in flight', async () => {
  const h = setup();
  h.window.queueSpeakEvent({ id: 'paper', word: 'PAPER' });
  h.window.queueSpeakEvent({ id: 'pencil', word: 'PENCIL' });
  const sync = h.window.syncSpeakProgress();
  const request = await h.requestStarted;
  assert.deepEqual(request.events.map(event => event.id), ['paper', 'pencil']);
  h.window.queueSpeakEvent({ id: 'open', word: 'OPEN' });
  h.respond({ acked_ids: ['paper', 'pencil'] });
  await sync;
  assert.deepEqual(h.queue().map(event => event.id), ['open']);
});

test('a Learn reward sync hydrates missing Training from its response without replacing local rewards', async () => {
  const h = setup({ missingTraining: true });
  h.window.queueSpeakEvent({ id: 'learn', type: 'session_reward', session_id: 'reference-unit:10:10026' });
  const sync = h.window.syncSpeakProgress();
  await h.requestStarted;
  h.respond({ acked_ids: ['learn'], snapshot: { word_scores: { s1: { OPEN: { percent: 100 } } } } });
  await sync;
  assert.equal(h.snapshots.length, 1);
  assert.equal(h.snapshots[0].replace, false);
});

test('automatic recovery cannot resurrect a word clear queued during the sync', async () => {
  const h = setup({ missingTraining: true });
  h.window.queueSpeakEvent({ id: 'learn' });
  const sync = h.window.syncSpeakProgress();
  await h.requestStarted;
  h.window.queueSpeakEvent({ id: 'clear', type: 'word_score_cleared' });
  h.respond({ acked_ids: ['learn'], snapshot: { word_scores: { s1: { OPEN: { percent: 100 } } } } });
  await sync;
  assert.equal(h.snapshots.length, 0);
  assert.deepEqual(h.queue().map(event => event.id), ['clear']);
});

test('pending events are rescheduled if their debounce fired during the request', async () => {
  const h = setup();
  h.window.queueSpeakEvent({ id: 'paper' });
  const sync = h.window.syncSpeakProgress();
  await h.requestStarted;
  h.window.queueSpeakEvent({ id: 'open' });
  const [timerId, callback] = [...h.timers.entries()].at(-1);
  h.timers.delete(timerId);
  callback();
  h.respond({ acked_ids: ['paper'] });
  await sync;
  assert.ok(h.timers.size > 0, 'remaining events need a new send timer');
});

test('an acknowledgement cannot remove events that were not sent in that batch', async () => {
  const h = setup();
  h.window.queueSpeakEvent({ id: 'paper' });
  const sync = h.window.syncSpeakProgress();
  await h.requestStarted;
  h.window.queueSpeakEvent({ id: 'open' });
  h.respond({ acked_ids: ['paper', 'open'] });
  await sync;
  assert.deepEqual(h.queue().map(event => event.id), ['open']);
});

test('a response from a previous user does not update the new user sync state', async () => {
  const h = setup();
  h.window.queueSpeakEvent({ id: 'paper' });
  const sync = h.window.syncSpeakProgress();
  await h.requestStarted;
  h.setOwner('user:other');
  h.storage.set('events', JSON.stringify([{ id: 'other-user-event' }]));
  h.respond({ acked_ids: ['paper'], snapshot: {} });
  await sync;
  assert.deepEqual(h.queue().map(event => event.id), ['other-user-event']);
  assert.equal(h.storage.has('owner'), false);
});
