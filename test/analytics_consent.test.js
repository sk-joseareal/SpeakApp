const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../www/js/analytics.js'), 'utf8').replace(/export /g, '');
const pushSource = fs.readFileSync(path.join(__dirname, '../www/js/_r34lp0w3r_.js'), 'utf8');
const pushStart = pushSource.indexOf("    Push.addListener('pushNotificationActionPerformed',");
const pushEnd = pushSource.indexOf('\n    });', pushStart) + '\n    });'.length;
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

function harness({ values = '1111', umpWait, readWait, premium = false, adsEnabled = true, platform = 'ios', umpError = false, enableError = false } = {}) {
  let now = 1000, enabled = false, failRead = false;
  const calls = [], resumeListeners = {}, listeners = {};
  const window = {
    user: { premium }, interstitialAdsBackendConfig: { enabled: adsEnabled },
    Capacitor: { getPlatform: () => platform, Plugins: {
      P4w4Plugin: { async getUmpConsentModeValues() {
        if (readWait) await readWait;
        if (failRead) throw new Error('read failed');
        return { values };
      } },
      AdMob: { async requestConsentInfo() { calls.push(['ump']); if (umpWait) await umpWait; if (umpError) throw new Error('offline'); } },
      FirebaseAnalytics: {
        async setEnabled({ enabled: value }) { if (value && enableError) throw new Error('enable failed'); enabled = value; calls.push(['enabled', value]); },
        async setConsent({ status }) { calls.push(['consent', status]); },
        async setUserId() {},
        async logEvent(event) { calls.push(['event', event, enabled]); },
        async setCurrentScreen(event) { calls.push(['screen', event, enabled]); }
      },
      App: { addListener(name, fn) { resumeListeners[name] = fn; } }
    } },
    addEventListener(name, fn) { listeners[name] = fn; }, dispatchEvent() {}
  };
  const context = vm.createContext({ window, console: { warn() {} }, CustomEvent: class {}, Date: class extends Date { static now() { return now; } } });
  return {
    window, calls, context,
    load() { vm.runInContext(source, context); return vm.runInContext('initializeAnalytics()', context); },
    tap() {
      let listener;
      Object.assign(context, { Push: { addListener(_name, fn) { listener = fn; } }, logFullObject() {}, Rlog() {}, dispatchPushNotificationDestination() {}, queuePushInboxNotification() {} });
      vm.runInContext(pushSource.slice(pushStart, pushEnd), context);
      listener({ actionId: 'tap', notification: { data: { campaign_name: 'test_campaign' } } });
    },
    screen(name) { vm.runInContext('trackAnalyticsScreen', context)(name); },
    setValues(value) { values = value; },
    failRead() { failRead = true; },
    advance(ms) { now += ms; },
    events: () => calls.filter(([name]) => name === 'event'),
    screens: () => calls.filter(([name]) => name === 'screen'),
    resume() { resumeListeners.appStateChange({ isActive: true }); }
  };
}

for (const platform of ['ios', 'android']) {
  test(`${platform}: retained cold-start push waits for bridge, UMP and native enable, and sends once`, async () => {
    const wait = deferred();
    const h = harness({ platform, umpWait: wait.promise });
    h.tap();
    const ready = h.load();
    assert.equal(h.events().length, 0);
    assert.equal(h.window.getAnalyticsDiagnostics().pendingEvents, 1);
    wait.resolve(); await ready;
    assert.equal(h.events().length, 1);
    assert.equal(h.events()[0][1].name, 'push_notification_open');
    assert.equal(h.events()[0][1].params.campaign_name, 'test_campaign');
    assert.equal(h.events()[0][2], true);
    await h.window.refreshAnalyticsConsent();
    assert.equal(h.events().length, 1);
  });
}

test('startup initializes consent for Premium users with ads disabled without initializing ads', async () => {
  const h = harness({ premium: true, adsEnabled: false });
  await h.load(); h.tap();
  assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, true);
  assert.equal(h.calls.filter(([name]) => name === 'ump').length, 1);
  assert.equal(h.events().length, 1);
});

test('events and screens arriving before consent resolves are withheld', async () => {
  const read = deferred();
  const h = harness({ readWait: read.promise });
  const ready = h.load();
  h.screen('home'); h.tap();
  assert.equal(h.events().length, 0); assert.equal(h.screens().length, 0);
  read.resolve(); await ready;
  assert.equal(h.events().length, 1); assert.equal(h.screens().length, 1);
  assert.ok([...h.events(), ...h.screens()].every(call => call[2]));
});

test('denied consent discards pending events and never replays denied-period events on later grant', async () => {
  const h = harness({ values: '1112' });
  h.tap(); await h.load(); h.tap(); h.screen('home');
  assert.equal(h.events().length, 0);
  assert.equal(h.window.getAnalyticsDiagnostics().pendingEvents, 0);
  h.setValues('1111'); await h.window.refreshAnalyticsConsent();
  assert.equal(h.events().length, 0);
  h.tap(); h.screen('home');
  assert.equal(h.events().length, 1); assert.equal(h.screens().length, 1);
});

test('unknown and unconfigured consent never enable collection; a prompt can later resolve unknown', async () => {
  for (const values of [null, 'bad', '1110', '1114']) {
    const h = harness({ values }); await h.load(); h.tap();
    assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, false);
    assert.equal(h.events().length, 0);
  }
  const h = harness({ values: '1110' }); await h.load(); h.tap();
  h.setValues('1111'); await h.window.refreshAnalyticsConsent();
  assert.equal(h.events().length, 1);
});

test('permission revocation blocks new events immediately and discards those awaiting the read', async () => {
  const h = harness(); await h.load();
  h.setValues('1112'); const update = h.window.refreshAnalyticsConsent(); h.tap();
  assert.equal(h.events().length, 0);
  await update;
  assert.equal(h.events().length, 0);
  assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, false);
});

test('read errors fail closed, discard buffered events and disable previously enabled collection', async () => {
  const h = harness(); await h.load(); h.failRead();
  const update = h.window.refreshAnalyticsConsent(); h.tap(); await update;
  assert.equal(h.events().length, 0);
  assert.equal(h.window.getAnalyticsDiagnostics().consent, 'error');
  assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, false);
  assert.equal(h.window.getAnalyticsDiagnostics().pendingEvents, 0);
});

test('network error uses saved consent; not-applicable permits collection and denial still blocks', async () => {
  for (const [values, expected] of [['3333', 1], ['1112', 0]]) {
    const h = harness({ values, umpError: true }); await h.load(); h.tap();
    assert.equal(h.events().length, expected);
  }
});

test('pending events are bounded, expire and are not persisted', async () => {
  const wait = deferred(); const h = harness({ umpWait: wait.promise });
  h.tap(); const ready = h.load();
  for (let n = 0; n < 60; n++) h.tap();
  assert.equal(h.window.getAnalyticsDiagnostics().pendingEvents, 50);
  h.advance(121000); wait.resolve(); await ready;
  assert.equal(h.events().length, 0);
  assert.equal(h.window.getAnalyticsDiagnostics().pendingEvents, 0);
});

test('foreground refresh applies the new consent and repeated refreshes do not send twice', async () => {
  const h = harness(); await h.load(); h.tap();
  h.setValues('1112'); h.resume();
  await h.window.refreshAnalyticsConsent(); h.tap();
  assert.equal(h.events().length, 1);
  assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, false);
});


test('failure enabling the native SDK drops buffered events and leaves collection disabled', async () => {
  const h = harness({ enableError: true }); h.tap(); await h.load(); h.tap();
  assert.equal(h.events().length, 0);
  assert.equal(h.window.getAnalyticsDiagnostics().collectionEnabled, false);
  assert.equal(h.window.getAnalyticsDiagnostics().consent, 'error');
});

test('startup can use saved consent without an advertising plugin', async () => {
  const h = harness(); delete h.window.Capacitor.Plugins.AdMob;
  await h.load(); h.tap();
  assert.equal(h.events().length, 1);
  assert.equal(h.calls.filter(([name]) => name === 'ump').length, 0);
});

test('concurrent refreshes finish before queued events are dispatched and do not duplicate them', async () => {
  const h = harness(); await h.load();
  const first = h.window.refreshAnalyticsConsent();
  const second = h.window.refreshAnalyticsConsent(); h.tap();
  assert.equal(h.events().length, 0);
  await Promise.all([first, second]);
  assert.equal(h.events().length, 1);
  assert.equal(h.events()[0][2], true);
});
