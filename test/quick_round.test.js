const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../www');
const sessions = require('../www/js/data/training-data.json').sessions;
function setup() {
  const values = new Map();
  const context = {
    localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
    trackAnalyticsEvent() {}, setTimeout() {}, clearTimeout() {},
    getSpeakSessionAudioPayload() {}, getLocalizedContentField() {},
    getPictogramAsset: () => ({}), console
  };
  const code = ['data/quick-sounds', 'data/quick-pools', 'data/quick-practice-audio', 'quick-round', 'quick-map', 'quick-practice-flow']
    .map(name => fs.readFileSync(path.join(root, 'js', name+'.js'), 'utf8'))
    .join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, '');
  return vm.runInNewContext(code + '\n({practiceWords, quickSoundPattern, QuickPracticeFlow, QuickRound, quickPools, quickCards, quickPracticeAudio, setExtraEnabled, quickMapState, quickMapEnabled, setQuickMapEnabled})', context);
}

test('every word has a packaged illustration and EN recording, and cycles before repeating', () => {
  const { practiceWords, QuickRound, quickPools, quickCards, quickPracticeAudio } = setup();
  const en = require('../www/data/speak-audio.json').locales.en;
  for (const session of sessions) {
    const pool = practiceWords(session.id, quickPools[session.id]);
    const seen = new Set();
    let last = [];
    for (let i = 0; i < 6; i++) {
      const round = new QuickRound(pool, 'test', session.id, 0);
      assert.equal(new Set(round.words).size, 4);
      for (const word of round.words) {
        assert.ok(!last.includes(word));
        const key = word.toLowerCase();
        const audio = en[word]?.audio_url || en[en.lookup[key]]?.audio_url || quickPracticeAudio[key];
        for (const file of [audio, quickCards[word].src]) assert.ok(fs.statSync(path.join(root, file)).size > 0, word);
        assert.ok(quickCards[word].meaning);
        seen.add(word);
        round.record(word, true, 1);
      }
      last = round.words;
      assert.equal(seen.size, Math.min(pool.length, (i+1)*4));
    }
    assert.equal(new QuickRound(pool, 'other', session.id, 0).discovered, 0);
    assert.equal(new QuickRound(pool, 'test', session.id, 1).discovered, 0);
  }
});

function play(flow, mistake = false) {
  for (let i = 0; i < 4; i++) {
    const target = flow.order[i];
    if (mistake && !i) {
      flow.answer((target+1)%4);
      flow.activeMark = null;
    }
    flow.answer(target);
    flow.advanceRound();
  }
}

for (const replay of [true, false]) test('optional rounds and last review, replay='+replay, () => {
  const { QuickPracticeFlow, setExtraEnabled } = setup();
  const route = { id: 'r', modules: [0,4].map(i => ({id: i, sessions: sessions.slice(i,i+4)})) };
  const screen = { classList: { toggle() {} }, querySelectorAll: () => [] };
  const home = { isConnected: true, closest() {}, classList: { add() {} },
    querySelector: selector => selector === '.qp7-screen' ? screen : null, quickPracticeProgress: {}, syncQuickPracticeProgressToBackend() {} };
  if (replay) for (const s of sessions.slice(0,8)) home.quickPracticeProgress['r:'+s.id] = { completed:true, firstTry:2 };
  const flow = new QuickPracticeFlow(home, route, 'es');
  flow.playWord = () => {};
  flow.startSession();
  assert.deepEqual(flow.words, sessions[0].speak.spelling.words);
  assert.doesNotMatch(screen.innerHTML, /data-qp7="more"/);
  setExtraEnabled(true);
  flow.selectSession(1);
  assert.equal(flow.extra.discovered, 0);
  assert.doesNotMatch(screen.innerHTML, /palabras practicadas/);
  play(flow);
  assert.doesNotMatch(screen.innerHTML, /palabras practicadas|Toca para repasar/);
  assert.match(screen.innerHTML, /data-qp7="next".*Siguiente:.*name="arrow-forward".*data-qp7="more".*name="refresh".*Practicar 4 más/s);
  assert.match(screen.innerHTML, /class="qp7-sound"/);
  assert.match(screen.innerHTML, /Practicar 4 más/);
  assert.equal(flow.getReviewDestination().sessionIndex, 0);
  flow.onClick({ target: { closest: () => ({ dataset: { qp7: 'more' } }) } });
  play(flow, true);
  assert.equal(flow.progress().firstTry, 4);
  assert.equal(flow.extra.discovered, 8);
  assert.equal(flow.extra.state.stats[flow.words[flow.order[0]]].errors, 1);
  flow.selectSession(2);
  assert.equal(flow.extra.discovered, 0);
  assert.doesNotMatch(screen.innerHTML, /palabras practicadas/);
  flow.selectSession(1);
  assert.equal(flow.extra.discovered, 8);
  assert.doesNotMatch(screen.innerHTML, /palabras practicadas/);
  flow.answer(flow.order[0]);
  assert.equal(flow.extra.discovered, 9);
  assert.doesNotMatch(screen.innerHTML, /palabras practicadas/);
  for (const index of [0,2,3]) {
    flow.nextSound();
    assert.equal(flow.sessionIndex, index);
    play(flow);
  }
  assert.equal(flow.phase, 'review');
  assert.match(screen.innerHTML, /Ver resultados/);
  assert.equal(flow.getReviewDestination().type, 'result');
  flow.onClick({ target: { closest: () => ({ dataset: { qp7: 'more' } }) } });
  play(flow);
  flow.nextSound();
  assert.equal(flow.phase, 'summary');
  assert.match(screen.innerHTML, /Seguir.*Terminar por hoy/s);
  setExtraEnabled(false);
  flow.nextModule();
  assert.equal(flow.moduleIndex, 1);
  assert.deepEqual(flow.words, sessions[4].speak.spelling.words);
  for (let i=0;i<4;i++) {
    play(flow);
    if (i<3) flow.nextSound();
  }
  assert.equal(flow.phase, 'summary');
  assert.match(screen.innerHTML, /Volver a las rutas/);
  assert.doesNotMatch(screen.innerHTML, /Terminar por hoy/);
});

test('module picker defaults to enabled and uses completed sessions, not perfect scores, to unlock', () => {
  const { quickMapEnabled, setQuickMapEnabled, quickMapState } = setup();
  assert.equal(quickMapEnabled(), true);
  setQuickMapEnabled(true);
  assert.equal(quickMapEnabled(), true);
  const routes = ['a','b'].map(id => ({ id, modules: [0,4].map(i => ({ sessions: sessions.slice(i,i+4) })) }));
  const progress = {};
  const view = (access = true) => quickMapState(routes, progress, [true, access]);
  assert.equal(view().entries[0].modules[1].accessible, false);
  [4,2,0].forEach((firstTry,i) => { progress['a:'+sessions[i].id] = { completed:true, firstTry }; });
  assert.equal(view().entries[0].modules[0].tones.join(','), 'complete,needs-practice,failed,unstarted');
  assert.equal(view().entries[0].modules[1].accessible, false);
  for (const s of sessions.slice(3,8)) progress['a:'+s.id] = { completed:true, firstTry:0 };
  assert.equal(view().entries[0].modules[1].accessible, true);
  assert.equal(view().open, 1);
  assert.equal(view(false).open, 0);
  assert.equal(view(false).entries[1].modules[0].accessible, false);
  setQuickMapEnabled(false);
  assert.equal(quickMapEnabled(), false);
});

for (const extra of [true,false]) test('manual module review preserves resume and scores, extra='+extra, () => {
  const { QuickPracticeFlow, setExtraEnabled } = setup();
  setExtraEnabled(extra);
  const route = { id:'r', modules:[0,4].map(i => ({id:'m'+i, sessions:sessions.slice(i,i+4)})) };
  const home = { quickPracticeProgress:{}, syncQuickPracticeProgressToBackend() {} };
  for (const s of sessions.slice(0,5)) home.quickPracticeProgress['r:'+s.id] = { completed:true, firstTry:4 };
  const enter = index => {
    const flow = new QuickPracticeFlow(home, route, 'es', index);
    flow.playWord = () => {};
    return flow;
  };
  const original = enter(1);
  assert.equal(original.sessionIndex, 1);
  original.selectSession(3);
  const review = enter(0);
  review.startSession();
  for (let i=0;i<4;i++) {
    assert.equal(review.sessionIndex, i);
    play(review, true);
    assert.equal(review.progress().firstTry, 4);
    if (review.phase === 'review') review.nextSound();
  }
  assert.equal(review.phase, 'summary');
  assert.equal(enter().sessionIndex, 3);
  review.nextModule();
  assert.equal(review.moduleIndex, 1);
  assert.equal(review.sessionIndex, 3);
});

test('module illustrations default to words and both optional sets cover every route', () => {
  let style;
  const { moduleIllustration } = vm.runInNewContext(
    fs.readFileSync(path.join(root, 'js/quick-map.js'), 'utf8').replace(/^export /gm, '') + '\n({moduleIllustration})',
    { localStorage: { getItem: () => style } }
  );
  const { routes } = require('../www/js/data/training-data.json');
  const files = new Set();
  for (const route of routes) {
    for (const id of route.moduleIds) {
      style = null;
      assert.equal(moduleIllustration(route.id, id, 'word'), 'word');
      for (style of ['objects', 'mascot']) {
        const src = moduleIllustration(route.id, id, 'word');
        assert.equal(src, `assets/quick-practice/modules/${style}-${id}.webp`);
        assert.equal(fs.readFileSync(path.join(root, src)).toString('ascii', 8, 12), 'WEBP');
        files.add(src);
      }
    }
  }
  assert.equal(files.size, 24);
  assert.equal(moduleIllustration('route3', 'module-13', 'word'), 'word');
});

test('review spellings cover all pools and the original words by session', () => {
  const { practiceWords, quickPools, quickSoundPattern, QuickPracticeFlow } = setup();
  const exceptions = [];
  let count = 0;
  for (const { id, speak } of sessions) {
    const pool = practiceWords(id, quickPools[id]);
    const original = Object.getOwnPropertyDescriptor(QuickPracticeFlow.prototype, 'originalWords').get.call({session:{id,speak}});
    assert.equal(original.length, 4);
    assert.ok(original.every(word => pool.includes(word)));
    if (id === 'session-31') assert.ok(original.includes('HAT') && !pool.includes('HEART'));
    if (id === 'session-45') assert.ok(original.includes('EGGS') && !pool.includes('EXPERT'));
    for (const word of pool) {
      const pattern = quickSoundPattern(id, word);
      assert.equal(pattern?.toUpperCase(), word, id + ' ' + word);
      if (!/[A-Z]/.test(pattern)) exceptions.push(id + ':' + word);
      const html = QuickPracticeFlow.prototype.reviewWord.call({session:{id}},word);
      assert.equal(html.replace(/<[^>]*>/g,''), word);
      count++;
    }
  }
  assert.equal(count, 744);
  assert.deepEqual(exceptions, []);
  for (const [n, spelling] of [[1,'PaPer'],[1,'haPPy'],[5,'hAppy'],[17,'PHone'],[16,'EAt'],[35,'speCIal'],[36,'waTCH'],[4,'Tooth'],[33,'tooTH'],[19,'biCycle']]) {
    assert.equal(quickSoundPattern('session-'+n,spelling),spelling);
  }
});
