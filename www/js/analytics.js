const CONSENT_VALUE = {
  GRANTED: 'GRANTED',
  DENIED: 'DENIED'
};

let consentUpdate = Promise.resolve(false);
let pendingConsentUpdates = 0;
let initialization = null;
let initializing = false;
let consentDenied = false;
const MAX_PENDING = 50;
const MAX_PENDING_AGE_MS = 2 * 60 * 1000;
let pendingAnalytics = [];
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
  droppedEvents: 0,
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
  if (analyticsStorage === '2') return false;
  // Unknown or unconfigured is never permission to collect.
  if (analyticsStorage === '4' || analyticsStorage === '0') return null;
  return null;
}

function discardPendingAnalytics() {
  analyticsDiagnostics.droppedEvents += pendingAnalytics.length;
  pendingAnalytics = [];
  lastRequestedScreenName = '';
}

function flushPendingAnalytics() {
  if (initializing || pendingConsentUpdates || analyticsDiagnostics.collectionEnabled !== true) return;
  const items = pendingAnalytics;
  pendingAnalytics = [];
  for (const item of items) {
    if (Date.now() - item.at > MAX_PENDING_AGE_MS) {
      analyticsDiagnostics.droppedEvents += 1;
      continue;
    }
    const request = item.type === 'screen'
      ? firebaseAnalytics().setCurrentScreen({ screenName: item.name, screenClassOverride: 'AppTab' })
      : firebaseAnalytics().logEvent({ name: item.name, params: item.params });
    void request.then(() => {
      analyticsDiagnostics.nativeCallsSucceeded += 1;
      notifyDiagnosticsChange();
    }).catch((error) => {
      if (item.type === 'screen' && lastRequestedScreenName === item.name) lastRequestedScreenName = '';
      analyticsDiagnostics.lastError = error?.message || String(error);
      notifyDiagnosticsChange();
      console.warn('[analytics] Event failed:', error);
    });
  }
  notifyDiagnosticsChange();
}

function enqueueAnalytics(item) {
  if (consentDenied) {
    analyticsDiagnostics.droppedEvents += 1;
    return;
  }
  const now = Date.now();
  const valid = pendingAnalytics.filter((entry) => now - entry.at <= MAX_PENDING_AGE_MS);
  analyticsDiagnostics.droppedEvents += pendingAnalytics.length - valid.length;
  pendingAnalytics = valid;
  if (now - item.at > MAX_PENDING_AGE_MS) {
    analyticsDiagnostics.droppedEvents += 1;
    return;
  }
  if (pendingAnalytics.length >= MAX_PENDING) {
    pendingAnalytics.shift();
    analyticsDiagnostics.droppedEvents += 1;
  }
  pendingAnalytics.push(item);
  flushPendingAnalytics();
}

export function refreshAnalyticsConsent() {
  if (!isNativeAnalyticsAvailable()) return Promise.resolve(false);
  // Block all new dispatches immediately, before asynchronous native calls.
  pendingConsentUpdates += 1;
  consentUpdate = consentUpdate.catch(() => false).then(async () => {
    try {
      await firebaseAnalytics().setEnabled({ enabled: false });
      analyticsDiagnostics.collectionEnabled = false;
      const { values } = await window.Capacitor.Plugins.P4w4Plugin.getUmpConsentModeValues();
      const decision = analyticsConsentFromUmp(values);
      const granted = decision === true;
      if (decision === false) {
        consentDenied = true;
        discardPendingAnalytics();
      }
      analyticsDiagnostics.umpValues = typeof values === 'string' ? values : null;
      analyticsDiagnostics.consent = granted ? 'granted' : decision === false ? 'denied' : 'unavailable';
      await firebaseAnalytics().setConsent({
        type: 'ANALYTICS_STORAGE',
        status: granted ? CONSENT_VALUE.GRANTED : CONSENT_VALUE.DENIED
      });
      await firebaseAnalytics().setEnabled({ enabled: granted });
      analyticsDiagnostics.collectionEnabled = granted;
      if (granted) consentDenied = false;
      analyticsDiagnostics.consentUpdatedAt = Date.now();
      analyticsDiagnostics.nativeCallsSucceeded += 3;
      analyticsDiagnostics.lastError = null;
      setAnalyticsUserId(window.user || null);
      return granted;
    } catch (error) {
      discardPendingAnalytics();
      // A failed read must not leave a previously enabled SDK collecting.
      consentDenied = true;
      await firebaseAnalytics().setConsent({ type: 'ANALYTICS_STORAGE', status: CONSENT_VALUE.DENIED }).catch(() => {});
      let disabled = false;
      await firebaseAnalytics().setEnabled({ enabled: false }).then(() => { disabled = true; }).catch(() => {});
      analyticsDiagnostics.consent = 'error';
      analyticsDiagnostics.collectionEnabled = disabled ? false : null;
      analyticsDiagnostics.lastError = error?.message || String(error);
      console.warn('[analytics] Could not apply UMP consent:', error);
      return false;
    } finally {
      pendingConsentUpdates -= 1;
      flushPendingAnalytics();
      notifyDiagnosticsChange();
    }
  });
  return consentUpdate;
}

// Refresh UMP even for Premium users or when ads/onboarding disable interstitials.
// This requests consent information only: it does not initialize or load ads.
export function initializeAnalytics() {
  if (!isNativeAnalyticsAvailable()) return Promise.resolve(false);
  if (initialization) return initialization;
  initializing = true;
  initialization = (async () => {
    try {
      await firebaseAnalytics().setEnabled({ enabled: false });
      await window.Capacitor.Plugins.AdMob?.requestConsentInfo?.();
    } catch (error) {
      // Offline UMP updates can fail; the saved choice remains authoritative.
      console.warn('[analytics] Could not refresh UMP; reading saved consent:', error);
    }
    try {
      return await refreshAnalyticsConsent();
    } finally {
      initializing = false;
      flushPendingAnalytics();
    }
  })();
  return initialization;
}

window.refreshAnalyticsConsent = refreshAnalyticsConsent;

export function getAnalyticsDiagnostics() {
  const platform = window.Capacitor?.getPlatform?.() || 'unknown';
  return {
    platform,
    nativePluginAvailable: Boolean(isNativeAnalyticsAvailable()),
    ...analyticsDiagnostics,
    pendingEvents: pendingAnalytics.length,
    consentUpdatePending: initializing || pendingConsentUpdates > 0
  };
}

window.getAnalyticsDiagnostics = getAnalyticsDiagnostics;

export function trackAnalyticsScreen(screenName) {
  if (!isNativeAnalyticsAvailable() || typeof screenName !== 'string' || !screenName) return;
  if (consentDenied) {
    analyticsDiagnostics.droppedEvents += 1;
    return;
  }
  if (screenName === lastRequestedScreenName) {
    analyticsDiagnostics.duplicateScreenViewsSkipped += 1;
    notifyDiagnosticsChange();
    return;
  }
  lastRequestedScreenName = screenName;
  analyticsDiagnostics.screenEventsRequested += 1;
  analyticsDiagnostics.lastEvent = { type: 'screen', name: screenName, at: Date.now() };
  notifyDiagnosticsChange();
  enqueueAnalytics({ type: 'screen', name: screenName, at: Date.now() });
}

export function trackAnalyticsEvent(name, params = {}) {
  if (!isNativeAnalyticsAvailable() || typeof name !== 'string' || !name) return;
  analyticsDiagnostics.customEventsRequested += 1;
  analyticsDiagnostics.lastEvent = { type: 'event', name, at: Date.now() };
  notifyDiagnosticsChange();
  enqueueAnalytics({ type: 'event', name, params: { ...params }, at: Date.now() });
}

// Classic scripts (including the legacy push initialization file) use this
// bridge to report app events through the native Firebase Analytics plugin.
window.trackAnalyticsEvent = trackAnalyticsEvent;


// Start before draining notifications retained by the classic push bootstrap.
void initializeAnalytics();
const earlyPushEvents = window.__pendingPushAnalytics || [];
window.__pendingPushAnalytics = [];
for (const event of earlyPushEvents) {
  if (event?.name === 'push_notification_open' && Number.isFinite(event.at)) {
    analyticsDiagnostics.customEventsRequested += 1;
    analyticsDiagnostics.lastEvent = { type: 'event', name: event.name, at: event.at };
    enqueueAnalytics({ type: 'event', ...event });
  }
}
window.Capacitor?.Plugins?.App?.addListener('appStateChange', ({ isActive }) => {
  if (isActive) void refreshAnalyticsConsent();
});
