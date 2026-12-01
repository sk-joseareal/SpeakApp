import { onboardingDone } from './state.js';
import { initializeAnalytics, refreshAnalyticsConsent } from './analytics.js';

const FIRST_AD_DELAY_MS = 2 * 60 * 1000;
const BETWEEN_ADS_MS = 5 * 60 * 1000;
const TAB_CHANGES_PER_AD = 3;
const MAX_ADS_PER_HOUR = 4;
const AD_IDS = {
  ios: 'ca-app-pub-7994364056975402/1167775318',
  android: 'ca-app-pub-7994364056975402/4260842519'
};

const adPolicy = (override = null) => {
  const remote = override || window.interstitialAdsBackendConfig;
  const validInteger = (value, fallback, min, max) =>
    Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  return {
    enabled: remote?.enabled !== false,
    firstDelayMs: validInteger(remote?.firstDelayMs, FIRST_AD_DELAY_MS, 0, 3600000),
    minIntervalMs: validInteger(remote?.minIntervalMs, BETWEEN_ADS_MS, 0, 86400000),
    minBreaksBetweenAds: validInteger(remote?.minBreaksBetweenAds, TAB_CHANGES_PER_AD, 2, 100),
    maxAdsPerHour: validInteger(remote?.maxAdsPerHour, MAX_ADS_PER_HOUR, 1, 60)
  };
};

export function setupInterstitialAds() {
  const platform = window.Capacitor?.getPlatform?.() || 'web';
  const adMob = window.Capacitor?.Plugins?.AdMob;
  const adId = AD_IDS[platform] || '';
  const startedAt = Date.now();
  let override = null;
  let initialized = false;
  let initializing = null;
  let preparing = null;
  let ready = false;
  let showing = false;
  let consentBlocked = false;
  let privacyOptionsRequirementStatus = 'UNKNOWN';
  let status = adMob && adId ? 'idle' : 'plugin-unavailable';
  let showFallbackTimer = 0;
  let pendingShowResolve = null;
  let pendingShowWasShown = false;
  let pendingShowCounted = false;
  let lastShownAt = 0;
  let lastLoadAt = 0;
  let lastInitPhase = '';
  let lastInitError = null;
  let lastLoadError = null;
  let lastShowError = null;
  let lastPrivacyOptionsError = null;
  let lastDecision = '';
  let breaksSinceAd = 0;
  let loadAttempts = 0;
  let loadSuccesses = 0;
  let loadFailures = 0;
  let showAttempts = 0;
  let autoShown = 0;
  let manualShown = 0;
  let showFailures = 0;
  const autoShownTimes = [];

  const effectivePolicy = () => adPolicy(override);
  const emit = () => window.dispatchEvent(new CustomEvent('app:interstitial-state-change'));
  const describeError = (error) => ({
    code: error?.code ?? null,
    message: String(error?.message || error?.error || error || 'Error desconocido'),
    at: Date.now()
  });

  const isPremium = () => {
    const user = window.user;
    if (!user || typeof user !== 'object') return false;
    const expiry = user.expires_date || user.expiresDate;
    if (expiry && Number.isFinite(Date.parse(expiry))) return Date.parse(expiry) > Date.now();
    return user.premium === true;
  };

  const eligible = () => effectivePolicy().enabled && onboardingDone() && !isPremium();

  window.getInterstitialAdDiagnostics = () => ({
    platform, adId, backend: window.interstitialAdsBackendConfig || null,
    backendAt: window.interstitialAdsBackendAt || 0,
    override: override ? { ...override } : null,
    effective: effectivePolicy(),
    source: override ? 'manual' : window.interstitialAdsBackendConfig ? 'backendV4' : 'default',
    premium: isPremium(), consentBlocked, privacyOptionsRequirementStatus, initialized, status, ready, showing,
    loadAttempts, loadSuccesses, loadFailures, showAttempts, autoShown, manualShown,
    shownTotal: autoShown + manualShown, showFailures, breaksSinceAd,
    lastShownAt, lastLoadAt, lastInitPhase, lastInitError,
    lastLoadError, lastShowError, lastPrivacyOptionsError, lastDecision
  });
  window.setInterstitialAdTestOverride = (value) => {
    const limits = { firstDelayMs: [0, 3600000], minIntervalMs: [0, 86400000],
      minBreaksBetweenAds: [2, 100], maxAdsPerHour: [1, 60] };
    if (!value || typeof value.enabled !== 'boolean' ||
        Object.entries(limits).some(([key, [min, max]]) =>
          !Number.isInteger(value[key]) || value[key] < min || value[key] > max)) return false;
    override = { enabled: value.enabled };
    Object.keys(limits).forEach((key) => { override[key] = value[key]; });
    emit();
    if (adMob && adId && eligible()) { void initialize(); void prepare(); }
    return true;
  };
  window.clearInterstitialAdTestOverride = () => {
    override = null;
    emit();
    if (adMob && adId && eligible()) { void initialize(); void prepare(); }
  };
  if (adMob && adId) {
    window.maybeShowInterstitialAtBreak = (source) => onBreak(String(source || 'activity'));
  }
  if (!adMob || !adId) return;

  window.showAdPrivacyOptions = async () => {
    lastPrivacyOptionsError = null;
    try {
      // Refresh UMP state when tapped; the cached status may still be UNKNOWN
      // if the user opened this screen before consent initialization finished.
      const currentConsent = await adMob.requestConsentInfo();
      await refreshAnalyticsConsent();
      privacyOptionsRequirementStatus = currentConsent?.privacyOptionsRequirementStatus || 'UNKNOWN';
      consentBlocked = !currentConsent?.canRequestAds;
      emit();
      if (privacyOptionsRequirementStatus !== 'REQUIRED') return false;

      await adMob.showPrivacyOptionsForm();
      await refreshAnalyticsConsent();
      ready = false;
      const consent = await adMob.requestConsentInfo();
      privacyOptionsRequirementStatus = consent?.privacyOptionsRequirementStatus || 'UNKNOWN';
      consentBlocked = !consent?.canRequestAds;
      if (consentBlocked) status = 'consent-blocked';
      emit();
      if (!consentBlocked && eligible()) {
        if (initialized) await prepare();
        else await initialize();
      }
      return true;
    } catch (error) {
      lastPrivacyOptionsError = describeError(error);
      emit();
      throw error;
    }
  };

  const prepare = () => {
    if (!initialized || !eligible() || ready || preparing || showing) return preparing;
    status = 'loading';
    loadAttempts += 1;
    lastLoadAt = Date.now();
    emit();
    preparing = adMob.prepareInterstitial({ adId })
      .then(() => {
        ready = true;
        status = 'ready';
        loadSuccesses += 1;
        lastLoadError = null;
        emit();
      })
      .catch((error) => {
        ready = false;
        status = 'load-failed';
        loadFailures += 1;
        lastLoadError = describeError(error);
        emit();
      })
      .finally(() => { preparing = null; });
    return preparing;
  };

  const initialize = () => {
    if (!eligible() || consentBlocked || initialized || initializing) return initializing;
    status = 'initializing';
    lastInitPhase = 'initialize';
    emit();
    initializing = (async () => {
      await initializeAnalytics();
      await adMob.initialize({ requestTrackingAuthorization: true, initializeForTesting: false });
      lastInitPhase = 'requestConsentInfo';
      emit();
      let consent = await adMob.requestConsentInfo();
      await refreshAnalyticsConsent();
      privacyOptionsRequirementStatus = consent?.privacyOptionsRequirementStatus || 'UNKNOWN';
      emit();
      if (!consent?.canRequestAds && consent?.isConsentFormAvailable) {
        lastInitPhase = 'showConsentForm';
        emit();
        consent = await adMob.showConsentForm();
        await refreshAnalyticsConsent();
        privacyOptionsRequirementStatus = consent?.privacyOptionsRequirementStatus || 'UNKNOWN';
        emit();
      }
      if (!consent?.canRequestAds) {
        consentBlocked = true;
        status = 'consent-blocked';
        emit();
        return;
      }
      initialized = true;
      lastInitPhase = 'complete';
      lastInitError = null;
      status = 'idle';
      emit();
      await prepare();
    })()
      .catch((error) => {
        status = 'init-failed';
        lastInitError = describeError(error);
        emit();
      })
      .finally(() => { initializing = null; });
    return initializing;
  };

  const finishShowing = () => {
    if (!showing) return;
    clearTimeout(showFallbackTimer);
    showing = false;
    status = 'idle';
    emit();
    pendingShowResolve?.(pendingShowWasShown);
    pendingShowResolve = null;
    pendingShowWasShown = false;
    pendingShowCounted = false;
    void prepare();
  };
  const markAutomaticShown = () => {
    if (!showing || pendingShowCounted) return;
    pendingShowCounted = true;
    pendingShowWasShown = true;
    lastShownAt = Date.now();
    breaksSinceAd = 0;
    autoShown += 1;
    autoShownTimes.push(lastShownAt);
    while (autoShownTimes.length && lastShownAt - autoShownTimes[0] >= 3600000) autoShownTimes.shift();
    emit();
  };
  const listen = (name, callback) => {
    Promise.resolve(adMob.addListener(name, callback))
      .catch((error) => { console.warn(`[AdMob] Listener ${name}:`, error); });
  };
  listen('interstitialAdDismissed', () => {
    if (showing) finishShowing();
    else {
      status = 'idle';
      emit();
      void prepare();
    }
  });
  listen('interstitialAdFailedToShow', (error) => {
    if (showing) {
      showFailures += 1;
      lastShowError = describeError(error);
      emit();
    }
    finishShowing();
  });
  listen('interstitialAdLoaded', (data) => {
    if (data?.adUnitId && data.adUnitId !== adId) {
      ready = false;
      status = 'manual-test-ready';
      emit();
    }
  });
  listen('interstitialAdFailedToLoad', (error) => {
    ready = false;
    status = 'load-failed';
    lastLoadError = describeError(error);
    emit();
  });
  listen('interstitialAdShowed', () => {
    if (showing) markAutomaticShown();
    else {
      manualShown += 1;
      ready = false;
      status = 'manual-test-showing';
      emit();
    }
  });

  const onBreak = (source) => {
    if (!eligible()) {
      lastDecision = `${source}: ${!effectivePolicy().enabled ? 'desactivado' : isPremium() ? 'Premium' : 'onboarding'}`;
      emit();
      return Promise.resolve(false);
    }
    breaksSinceAd += 1;
    if (!initialized) {
      lastDecision = `${source}: inicializando`;
      void initialize(); emit(); return Promise.resolve(false);
    }
    if (!ready && !preparing && Date.now() - lastLoadAt >= 60000) void prepare();
    const policy = effectivePolicy();
    const now = Date.now();
    const recentShown = autoShownTimes.filter((at) => now - at < 3600000);
    const blockedBy = breaksSinceAd < policy.minBreaksBetweenAds ? 'faltan pausas'
      : now - startedAt < policy.firstDelayMs ? 'espera inicial'
        : lastShownAt && now - lastShownAt < policy.minIntervalMs ? 'intervalo mínimo'
          : recentShown.length >= policy.maxAdsPerHour ? 'máximo por hora'
            : showing ? 'anuncio en pantalla'
              : !ready ? 'anuncio no preparado' : '';
    if (blockedBy) {
      lastDecision = `${source}: ${blockedBy}`;
      emit();
      return Promise.resolve(false);
    }
    if (!eligible()) return Promise.resolve(false);
    lastDecision = `${source}: mostrando`;
    showing = true;
    pendingShowWasShown = false;
    pendingShowCounted = false;
    const completion = new Promise((resolve) => { pendingShowResolve = resolve; });
    ready = false;
    status = 'showing';
    showAttempts += 1;
    emit();
    Promise.resolve().then(() => adMob.showInterstitial())
      .then(markAutomaticShown)
      .catch((error) => {
        if (showing) {
          showFailures += 1;
          lastShowError = describeError(error);
          emit();
        }
        finishShowing();
      });
    showFallbackTimer = setTimeout(finishShowing, 2 * 60 * 1000);
    return completion;
  };

  window.addEventListener('app:interstitial-break', (event) => {
    onBreak(String(event?.detail?.source || 'activity'));
  });
  window.addEventListener('app:ui-ready', () => { void initialize(); });
  window.addEventListener('app:onboarding-finish', () => { void initialize(); });
  window.addEventListener('app:interstitial-config-change', () => {
    emit();
    if (eligible()) { void initialize(); void prepare(); }
  });
  window.addEventListener('app:user-change', () => {
    if (isPremium()) {
      ready = false;
      breaksSinceAd = 0;
      emit();
    } else {
      void initialize();
      void prepare();
    }
  });
  window.addEventListener('app:iap-premium-change', () => {
    if (isPremium()) {
      ready = false;
      breaksSinceAd = 0;
      emit();
    }
  });
}
