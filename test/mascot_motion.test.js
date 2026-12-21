const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('A1 blinks repeatedly and restarts idle time when returning to a mounted tab', () => {
  const read = name => fs.readFileSync(__dirname + '/../www/js/' + name + '.js', 'utf8');
  const render = read('a1-render').replace('export const resources', 'const resources').replace('export { poses, draw }', '');
  const motion = read('a1-motion').replace(/^import .*$/m, '').replace('export function mountMascots', 'function mountMascots');
  let ms = 60000, pending, change;
  const frame = {};
  const tab = { getAttribute: name => name === 'tab' ? 'home' : 'false' };
  const events = { addEventListener() {}, removeEventListener() {} };
  const parent = { matches: () => false, parentElement: { querySelector: () => null } };
  const img = {
    parentElement: parent, closest: s => s === 'ion-tab' ? tab : null,
    matches: () => false, style: { setProperty() {} }, after() {}
  };
  const host = { style: {}, setAttribute() {}, remove() {}, attachShadow: () => ({ querySelector: () => frame }) };
  const context = {
    performance: { now: () => ms }, document: { ...events, createElement: () => host },
    window: { addEventListener: (_, fn) => { change = fn; }, removeEventListener() {} },
    matchMedia: () => events, requestAnimationFrame: fn => { pending = fn; },
    cancelAnimationFrame: () => { pending = null; },
    IntersectionObserver: class {
      constructor(fn) { this.fn = fn; }
      observe() { this.fn([{isIntersecting:true}]); }
      disconnect() {}
    }
  };
  vm.runInNewContext(render + '\n' + motion, context);
  const stop = context.mount(img);
  function check(time, phase, mode, age) {
    ms = time;
    pending(ms);
    assert.ok(frame.innerHTML === context.draw(phase, -5, mode, age), mode + ' at ' + time);
  }
  check(61000, 1, 'idle', 1);
  ms = 69360;
  pending(ms);
  assert.match(frame.innerHTML, /url\(#lid\)/);
  check(81000, 5, 'wait', 0);
  change({ detail: { tab: 'chat' } });
  assert.equal(pending, null);
  ms = 95000;
  change({ detail: { tab: 'home' } });
  check(95000, 0, 'idle', 0);
  check(114000, 3, 'idle', 19);
  check(116000, 5, 'wait', 0);
  check(120000, 1, 'idle', 0);
  stop();
  assert.equal(pending, null);
});

test('A1 defaults to enabled and honors saved preferences', () => {
  const source = fs.readFileSync(__dirname + '/../www/js/mascot-pilot.js', 'utf8');
  const context = {};
  vm.runInNewContext(source.replace(/^export /gm, ''), context);
  assert.equal(context.mascotEnabled(), true);
  for (const [value, expected] of [[null, true], ['0', false], ['1', true]]) {
    context.localStorage = { getItem: () => value };
    assert.equal(context.mascotEnabled(), expected);
  }
});
