const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../www/js/interstitial-ads.js'), 'utf8')
  .replace("import { onboardingDone } from './state.js';", '')
  .replace("import { initializeAnalytics, refreshAnalyticsConsent } from './analytics.js';", '')
  .replace('export function setupInterstitialAds()', 'function setupInterstitialAds()');

async function runScenario({ premium = false, consent = true, consentError = null,
  native = true, policy = null, loadError = null } = {}) {
  let now = 0;
  let shown = 0;
  let prepared = 0;
  let initialized = 0;
  const listeners = new Map();
  const adMob = {
    addListener: async (name, callback) => { listeners.set(name, callback); },
    initialize: async () => { initialized++; },
    requestConsentInfo: async () => {
      if (consentError) throw consentError;
      return { canRequestAds: consent, isConsentFormAvailable: false };
    },
    prepareInterstitial: async ({ adId }) => {
      assert.equal(adId, 'ca-app-pub-7994364056975402/4260842519');
      prepared++;
      if (loadError) throw loadError;
    },
    showInterstitial: async () => { shown++; }
  };
  const events = new Map();
  const window = {
    user: { premium },
    interstitialAdsBackendConfig: policy,
    Capacitor: native ? { getPlatform: () => 'android', Plugins: { AdMob: adMob } } : null,
    addEventListener: (name, callback) => events.set(name, callback),
    dispatchEvent: (event) => { events.get(event.type)?.(event); }
  };
  const context = vm.createContext({
    window,
    initializeAnalytics: async () => {},
    refreshAnalyticsConsent: async () => {},
    onboardingDone: () => true,
    CustomEvent: class { constructor(type) { this.type = type; } },
    Date: class extends Date { static now() { return now; } },
    setTimeout: () => 1,
    clearTimeout: () => {},
    console
  });
  vm.runInContext(`${source}\nsetupInterstitialAds();`, context);
  const emit = async (name, detail = {}) => {
    events.get(name)?.({ detail });
    for (let i = 0; i < 8; i++) await Promise.resolve();
  };
  const click = async () => {
    window.maybeShowInterstitialAtBreak('tab-change');
    for (let i = 0; i < 8; i++) await Promise.resolve();
  };
  await emit('app:ui-ready');
  await emit('app:tab-change', { tab: 'home' });
  return {
    click,
    emit,
    dismiss: () => listeners.get('interstitialAdDismissed')?.(),
    advance: (ms) => { now += ms; },
    setPremium: (value) => { window.user.premium = value; },
    setPolicy: (value) => { window.interstitialAdsBackendConfig = value; },
    setOverride: (value) => window.setInterstitialAdTestOverride(value),
    requestBreak: (source) => window.maybeShowInterstitialAtBreak?.(source),
    getState: () => window.getInterstitialAdDiagnostics(),
    counts: () => ({ shown, prepared, initialized })
  };
}

(async () => {
  const standard = await runScenario();
  await standard.click('freeride');
  await standard.click('home');
  await standard.click('tu');
  assert.equal(standard.counts().shown, 0);
  standard.advance(2 * 60 * 1000);
  await standard.click('home');
  assert.equal(standard.counts().shown, 1);
  standard.dismiss();
  await Promise.resolve();
  assert.equal(standard.counts().prepared, 2);
  await standard.click('freeride');
  await standard.click('home');
  await standard.click('tu');
  assert.equal(standard.counts().shown, 1);
  standard.advance(5 * 60 * 1000);
  await standard.click('home');
  assert.equal(standard.counts().shown, 2);
  standard.dismiss();
  standard.setPremium(true);
  await standard.emit('app:user-change');
  standard.advance(10 * 60 * 1000);
  await standard.click('freeride');
  assert.equal(standard.counts().shown, 2);

  const premium = await runScenario({ premium: true });
  assert.deepEqual(premium.counts(), { shown: 0, prepared: 0, initialized: 0 });

  const denied = await runScenario({ consent: false });
  assert.deepEqual(denied.counts(), { shown: 0, prepared: 0, initialized: 1 });

  const browser = await runScenario({ native: false });
  assert.deepEqual(browser.counts(), { shown: 0, prepared: 0, initialized: 0 });
  assert.equal(browser.getState().status, 'plugin-unavailable');

  const remote = await runScenario({ policy: {
    enabled: true, firstDelayMs: 0, minIntervalMs: 0, minBreaksBetweenAds: 2, maxAdsPerHour: 4
  } });
  await remote.click('freeride');
  await remote.click('home');
  assert.equal(remote.counts().shown, 1);
  remote.dismiss();
  remote.setPolicy({ enabled: false, firstDelayMs: 0, minIntervalMs: 0, minBreaksBetweenAds: 2, maxAdsPerHour: 4 });
  await remote.click('tu');
  await remote.click('home');
  assert.equal(remote.counts().shown, 1);
  assert.equal(remote.getState().source, 'backendV4');
  assert.equal(remote.getState().autoShown, 1);
  assert.equal(remote.getState().ready, true);
  assert.equal(remote.setOverride({ enabled: true, firstDelayMs: 0, minIntervalMs: 0,
    minBreaksBetweenAds: 2, maxAdsPerHour: 4 }), true);
  assert.equal(remote.getState().source, 'manual');

  const completion = await runScenario({ policy: {
    enabled: true, firstDelayMs: 0, minIntervalMs: 0, minBreaksBetweenAds: 2, maxAdsPerHour: 4
  } });
  await completion.click();
  const afterAd = completion.requestBreak('training-summary-continue');
  for (let i = 0; i < 8; i++) await Promise.resolve();
  assert.equal(completion.getState().autoShown, 1);
  completion.dismiss();
  assert.equal(await afterAd, true);

  const noFill = await runScenario({ loadError: { code: 3, message: 'No fill' } });
  assert.equal(noFill.getState().ready, false);
  assert.equal(noFill.getState().loadFailures, 1);
  assert.equal(noFill.getState().lastLoadError.code, 3);

  const consentFailure = await runScenario({ consentError: new Error('Request consent info failed') });
  assert.equal(consentFailure.getState().status, 'init-failed');
  assert.equal(consentFailure.getState().lastInitPhase, 'requestConsentInfo');
  assert.equal(consentFailure.getState().loadAttempts, 0);
  assert.equal(consentFailure.getState().lastInitError.message, 'Request consent info failed');
  console.log('Interstitial ad scenarios passed');
})().catch((error) => { console.error(error); process.exitCode = 1; });
