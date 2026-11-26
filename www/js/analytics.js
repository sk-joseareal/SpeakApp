const CONSENT_VALUE = {
  GRANTED: 'GRANTED',
  DENIED: 'DENIED'
};

let consentUpdate = Promise.resolve();
let lastRequestedScreenName = '';
let lastAnalyticsUserId;
const analyticsDiagnostics = {
  consent: 'unknown',
  collectionEnabled: null,
  umpValues: null,
  consentUpdatedAt: null,
  nativeCallsSucceeded: 0,
  screenEventsRequested: 0,
  duplicateScreenViewsSkipped: 0,
  customEventsRequested: 0,
  lastEvent: null,
  lastError: null
};

function notifyDiagnosticsChange() {
  window.dispatchEvent(new CustomEvent('app:analytics-state-change'));
}

function isNativeAnalyticsAvailable() {
  const platform = window.Capacitor?.getPlatform?.();
  return (platform === 'android' || platform === 'ios') &&
    window.Capacitor?.Plugins?.P4w4Plugin && window.Capacitor?.Plugins?.FirebaseAnalytics;
}

const firebaseAnalytics = () => window.Capacitor?.Plugins?.FirebaseAnalytics;

function setAnalyticsUserId(user = window.user) {
  if (!isNativeAnalyticsAvailable()) return;
  const rawId = user && user.id !== undefined && user.id !== null
    ? String(user.id).trim()
    : '';
  const userId = analyticsDiagnostics.collectionEnabled === true && rawId
    ? rawId
    : null;
  if (userId === lastAnalyticsUserId) return;
  lastAnalyticsUserId = userId;
  void firebaseAnalytics().setUserId({ userId }).then(() => {
    analyticsDiagnostics.nativeCallsSucceeded += 1;
    analyticsDiagnostics.lastError = null;
    notifyDiagnosticsChange();
  }).catch((error) => {
    lastAnalyticsUserId = undefined;
    analyticsDiagnostics.lastError = error?.message || String(error);
    notifyDiagnosticsChange();
    console.warn('[analytics] User ID update failed:', error);
  });
}

window.addEventListener('app:user-change', (event) => {
  setAnalyticsUserId(event?.detail || null);
});

function analyticsConsentFromUmp(value) {
  if (typeof value !== 'string' || value.length !== 4 || !/^[0-4]{4}$/.test(value)) return null;
  // UMP stores purposes in order: ad_storage, ad_user_data, ad_personalization,
  // analytics_storage. Analytics is allowed only when UMP explicitly grants it
  // or says that consent mode does not apply in this region.
  const analyticsStorage = value[3];
  if (analyticsStorage === '1' || analyticsStorage === '3') return true;
  if (analyticsStorage === '2' || analyticsStorage === '4' || analyticsStorage === '0') return false;
  return null;
}

export function refreshAnalyticsConsent() {
  if (!isNativeAnalyticsAvailable()) return consentUpdate;

  consentUpdate = consentUpdate.catch(() => {}).then(async () => {
    const { values } = await window.Capacitor.Plugins.P4w4Plugin.getUmpConsentModeValues();
    const granted = analyticsConsentFromUmp(values) === true;
    analyticsDiagnostics.umpValues = typeof values === 'string' ? values : null;
    analyticsDiagnostics.consent = granted ? 'granted' : 'denied_or_unavailable';
    await firebaseAnalytics().setConsent({
      type: 'ANALYTICS_STORAGE',
      status: granted ? CONSENT_VALUE.GRANTED : CONSENT_VALUE.DENIED
    });
    // Basic consent mode: don't collect analytics until UMP gives an affirmative
    // analytics_storage value. Firebase persists this setting across launches.
    await firebaseAnalytics().setEnabled({ enabled: granted });
    analyticsDiagnostics.collectionEnabled = granted;
    analyticsDiagnostics.consentUpdatedAt = Date.now();
    analyticsDiagnostics.nativeCallsSucceeded += 2;
    analyticsDiagnostics.lastError = null;
    setAnalyticsUserId(window.user || null);
    notifyDiagnosticsChange();
    return granted;
  }).catch((error) => {
    analyticsDiagnostics.consent = 'error';
    analyticsDiagnostics.collectionEnabled = null;
    analyticsDiagnostics.lastError = error?.message || String(error);
    notifyDiagnosticsChange();
    console.warn('[analytics] Could not apply UMP consent:', error);
    return false;
  });

  return consentUpdate;
}

window.refreshAnalyticsConsent = refreshAnalyticsConsent;

export function getAnalyticsDiagnostics() {
  const platform = window.Capacitor?.getPlatform?.() || 'unknown';
  return {
    platform,
    nativePluginAvailable: Boolean(isNativeAnalyticsAvailable()),
    ...analyticsDiagnostics
  };
}

window.getAnalyticsDiagnostics = getAnalyticsDiagnostics;

export function trackAnalyticsScreen(screenName) {
  if (!isNativeAnalyticsAvailable() || typeof screenName !== 'string' || !screenName) return;
  if (screenName === lastRequestedScreenName) {
    analyticsDiagnostics.duplicateScreenViewsSkipped += 1;
    notifyDiagnosticsChange();
    return;
  }
  lastRequestedScreenName = screenName;
  analyticsDiagnostics.screenEventsRequested += 1;
  analyticsDiagnostics.lastEvent = { type: 'screen', name: screenName, at: Date.now() };
  notifyDiagnosticsChange();
  void firebaseAnalytics().setCurrentScreen({ screenName, screenClassOverride: 'AppTab' }).then(() => {
    analyticsDiagnostics.nativeCallsSucceeded += 1;
    analyticsDiagnostics.lastError = null;
    notifyDiagnosticsChange();
  }).catch((error) => {
    if (lastRequestedScreenName === screenName) lastRequestedScreenName = '';
    analyticsDiagnostics.lastError = error?.message || String(error);
    notifyDiagnosticsChange();
    console.warn('[analytics] Screen event failed:', error);
  });
}

export function trackAnalyticsEvent(name, params = {}) {
  if (!isNativeAnalyticsAvailable() || typeof name !== 'string' || !name) return;
  analyticsDiagnostics.customEventsRequested += 1;
  analyticsDiagnostics.lastEvent = { type: 'event', name, at: Date.now() };
  notifyDiagnosticsChange();
  void firebaseAnalytics().logEvent({ name, params }).then(() => {
    analyticsDiagnostics.nativeCallsSucceeded += 1;
    analyticsDiagnostics.lastError = null;
    notifyDiagnosticsChange();
  }).catch((error) => {
    analyticsDiagnostics.lastError = error?.message || String(error);
    notifyDiagnosticsChange();
    console.warn('[analytics] Event failed:', error);
  });
}

// Classic scripts (including the legacy push initialization file) use this
// bridge to report app events through the native Firebase Analytics plugin.
window.trackAnalyticsEvent = trackAnalyticsEvent;
