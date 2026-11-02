const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../www/js/init.js'), 'utf8');
const part = (from, to) => {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start);
  return source.slice(start, end);
};
const remote = () => ({ word_scores: { 'session-1': { OPEN: { percent: 100, ts: 123 } } },
  phrase_scores: { 'session-1': { percent: 79, ts: 124 } }, session_rewards: {}, badges: {} });
const setup = () => {
  let owner = 'user:100008', localOwner = owner, pending = [], fetches = 0, fetchRemote = async () => remote();
  const events = new Map(), syncs = [];
  const window = { r34lp0w3r: { speakWordScores: {}, speakPhraseScores: {},
    speakSessionRewards: { 'reference-unit:10:10026': { rewardQty: 1, ts: 100 } }, speakBadges: {} },
    persistSpeakStores() {}, notifySpeakStoresChange() {}, applyUserPlanTabVisibility() {},
    addEventListener: (name, fn) => events.set(name, fn), syncSpeakProgress: async opts => syncs.push(opts) };
  const context = vm.createContext({ window, console, SPEAK_EVENTS_KEY: 'events',
    isValidSpeakUserId: value => value != null && String(value) !== '',
    getSpeakSyncOwner: () => owner, resolveSpeakLocalOwnerHint: () => localOwner,
    readSpeakArray: () => pending, getSpeakDeviceOwner: () => '',
    fetchSpeakSnapshotForOwner: async () => { fetches++; return fetchRemote(); },
    readUserIdFromDetail: detail => detail?.id ?? null,
    resolveSpeakUserId: () => owner ? owner.slice(5) : null,
    ensurePlatform() {}, ensureUUID() {}, initVoicesIfBrowser() {}, syncStartupDeviceSeen() {}, pingSessionValidity() {},
    document: { readyState: 'complete', addEventListener() {} },
    speakLastUserId: 100008, writeSpeakSyncConflict() {}, clearSpeakSyncConflict() {}
  });
  vm.runInContext(part('function hasMeaningfulWordScores(', 'const fetchSpeakSnapshotForOwner ='), context);
  vm.runInContext(part('const isSpeakSnapshotEmpty =', 'let speakSyncTimer = null;'), context);
  vm.runInContext(part('const maybeRestoreSpeakProgressOnLogin =', 'const getSpeakSyncOwner ='), context);
  vm.runInContext(part("window.addEventListener('app:user-change'", "const SPEAK_DEBUG_KEY ="), context);
  return { window, events, syncs, get fetches() { return fetches; },
    boot: () => vm.runInContext(source.slice(source.indexOf('const onReady =')), context),
    restore: () => vm.runInContext('maybeRestoreSpeakProgressOnLogin(100008)', context),
    setOwner: value => { owner = value; }, setLocalOwner: value => { localOwner = value; },
    setPending: value => { pending = value; }, setFetch: value => { fetchRemote = value; } };
};

test('Learn-only reward does not suppress Training restoration or get erased by it', async () => {
  const h = setup();
  assert.equal(await h.restore(), true);
  assert.equal(h.fetches, 1);
  assert.equal(h.window.r34lp0w3r.speakWordScores['session-1'].OPEN.percent, 100);
  assert.equal(h.window.r34lp0w3r.speakPhraseScores['session-1'].percent, 79);
  assert.equal(h.window.r34lp0w3r.speakSessionRewards['reference-unit:10:10026'].rewardQty, 1);
});

test('restoration does not cross accounts, overwrite existing Training, or resurrect pending clears', async () => {
  for (const prepare of [h => h.setLocalOwner('user:other'), h => h.setPending([{ type: 'word_score_cleared' }]),
    h => { h.window.r34lp0w3r.speakWordScores = { s1: { NEW: { percent: 79 } } }; }]) {
    const h = setup(); prepare(h);
    assert.equal(await h.restore(), false);
    assert.equal(h.fetches, 0);
  }
});

test('late response after logout or a newly queued clear cannot hydrate another/current owner', async () => {
  for (const duringFetch of [h => h.setOwner(''), h => h.setOwner('user:other'),
    h => h.setPending([{ type: 'word_score_cleared' }])]) {
    const h = setup();
    h.setFetch(async () => { duringFetch(h); return remote(); });
    assert.equal(await h.restore(), false);
    assert.equal(Object.keys(h.window.r34lp0w3r.speakWordScores).length, 0);
  }
});

test('same-user session refresh retries missing Training instead of skipping it as an existing login', async () => {
  const h = setup();
  h.events.get('app:user-change')({ detail: { id: 100008 } });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.fetches, 1);
  assert.equal(h.window.r34lp0w3r.speakWordScores['session-1'].OPEN.percent, 100);
  assert.equal(h.syncs.length, 1);
});

test('startup restores a stored authenticated session even when its login event preceded init.js', async () => {
  const h = setup();
  // No app:user-change event: the preceding script already loaded window.user.
  h.boot();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.fetches, 1);
  assert.equal(h.window.r34lp0w3r.speakWordScores['session-1'].OPEN.percent, 100);
  assert.equal(h.syncs.length, 0); // Startup restoration reads; it does not submit a snapshot.
});

test('startup does not restore a signed-out user', async () => {
  const h = setup(); h.setOwner('');
  h.boot();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.fetches, 0);
});
