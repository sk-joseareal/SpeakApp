import { mascotEnabled, setMascotEnabled } from '../mascot-pilot.js?v=3';
import { ensureInitialHash } from '../nav.js';
import {
  addNotification,
  clearNotifications,
  generateDemoNotifications,
  getNotifications
} from '../notifications-store.js';
import { clearOnboardingDone, getActiveLocale, getAppLocale } from '../state.js';
import { translationWorkerClient } from '../translation-worker-client.js';
import {
  TRANSLATION_CAPABILITIES_EVENT,
  getTranslationCapabilities,
  loadOpusTranslationCapability,
  refreshTranslationCapabilities,
  resolveChromeTranslatorApi
} from '../translation-capabilities.js';
import {
  setAppNotificationsEnabled,
  setAppTitlebarEnabled,
  isAppNotificationsEnabled
} from '../components/app-header.js';
import {
  ensureTrainingData,
  getLocalizedContentField,
  getRoutes,
  getTrainingDataLoadInfo
} from '../data/training-data.js';
import { ensureReferenceData, getLocalizedMapField, getReferenceCourses } from '../data/reference-data.js';
import { quickMapEnabled, setQuickMapEnabled, quickMapArt, setQuickMapArt } from '../quick-map.js?v=4';
import { extraEnabled, setExtraEnabled } from '../quick-round.js';
import { isDailyChallengeEnabled, setDailyChallengeEnabled, resetDailyChallenge } from '../daily-challenge.js';
import { getAnalyticsDiagnostics, refreshAnalyticsConsent, trackAnalyticsEvent } from '../analytics.js';
import {
  getTrainingRoadmapMarkerSize,
  getTrainingRoadmapSpacing,
  isTrainingRoadmapEnabled,
  setTrainingRoadmapEnabled,
  setTrainingRoadmapMarkerSize,
  setTrainingRoadmapSpacing
} from '../training-roadmap.js';

class PageDiagnostics extends HTMLElement {
  connectedCallback() {
    if (this._diagUnlockTimer) {
      clearInterval(this._diagUnlockTimer);
      this._diagUnlockTimer = null;
    }
    this.classList.add('ion-page');

    const platform = window.r34lp0w3r?.platform || 'unknown';
    const uuid = window.uuid || localStorage.getItem('uuid') || 'n/a';
    const cacheKeys = Object.keys(localStorage || {}).length;
    const osMajor = String(document.body?.dataset?.osMajor || '').trim() || 'n/a';
    const isLegacyAndroidWebView = document.body?.classList?.contains('app-android-legacy-webview') === true;
    let plugins = [];
    try {
      plugins = collectPlugins();
    } catch (e) {
      console.error('[diag] error en collectPlugins()', e);
      plugins = [];
    }

    const FREE_RIDE_AUDIO_MODE_KEY = 'appv5:free-ride-audio-mode';
    const FREE_RIDE_AUDIO_MODE_GENERATED = 'generated';
    const FREE_RIDE_AUDIO_MODE_LOCAL = 'local';
    const FREE_RIDE_ADVANCED_ENABLED_KEY = 'appv5:free-ride-advanced-enabled';
    const FREE_RIDE_WORD_TAP_AUDIO_ENABLED_KEY = 'appv5:free-ride-word-tap-audio-enabled';
    const FREE_RIDE_CARD_PADDED_KEY = 'appv5:free-ride-card-padded';
    const FREE_RIDE_HEADER_COLOR_KEY = 'appv5:free-ride-header-color';
    const FREE_RIDE_HEADER_COLOR_VALUES = ['white', 'dark', 'blue'];
    const SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY = 'appv5:speak-session-percentages-visible';
    const APP_TITLEBAR_ENABLED_KEY = 'appv5:app-titlebar-enabled';
    const APP_STATUSBAR_PRESET_KEY = 'appv5:statusbar-preset';
    const APP_FONT_SF_PRO_ENABLED_KEY = 'appv5:font-sf-pro-enabled';
    const SYSTEM_BOTTOM_INSET_DEBUG_KEY = 'appv5:system-bottom-inset-debug';
    const DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR = 0.92;
    const SPEAK_PRONUNCIATION_AVATAR_MODE_KEY = 'appv5:speak-pronunciation-avatar-mode';
    const RECORDING_STOP_DELAY_KEY = 'appv5:recording-stop-delay-ms';
    const SPEAK_PRONUNCIATION_AVATAR_VIDEO = 'video';
    const DIAG_UNLOCK_STATE_KEY = 'appv5:diag-unlock-state';
    const RECORDING_STOP_DELAY_DEFAULT_MS = 1400;
    const SPEAK_PRONUNCIATION_AVATAR_OPTIONS = [
      {
        value: SPEAK_PRONUNCIATION_AVATAR_VIDEO,
        label: 'Video',
        description: 'Video: reproduce el vídeo de pronunciación de la sesión.'
      }
    ];
    const REFERENCE_TAB_ENABLED_KEY = 'appv5:reference-tab-enabled';
    const REFERENCE_TOOLS_ENABLED_KEY = 'appv5:reference-tools-enabled';
    const CHAT_CATBOT_ENABLED_KEY = 'appv5:chat-catbot-enabled';
    const CHAT_CHATBOT_ENABLED_KEY = 'appv5:chat-chatbot-enabled';
    const TAB_VISIBILITY_ORDER = ['home', 'freeride', 'reference', 'chat', 'tu'];
    const TAB_VISIBILITY_KEYS = {
      home: 'appv5:tab-training-enabled',
      freeride: 'appv5:tab-lab-enabled',
      reference: REFERENCE_TAB_ENABLED_KEY,
      chat: 'appv5:tab-chat-enabled',
      tu: 'appv5:tab-you-enabled'
    };
    const TAB_VISIBILITY_DEFAULTS = {
      home: true,
      freeride: true,
      reference: false,
      chat: false,
      tu: true
    };
    const TAB_VISIBILITY_META = {
      home: {
        title: 'Tab Training',
        enabledSub: 'Activado: muestra el tab Training en la navegación inferior.',
        disabledSub: 'Desactivado: oculta el tab Training en la navegación inferior.'
      },
      freeride: {
        title: 'Tab Lab',
        enabledSub: 'Activado: muestra el tab Lab en la navegación inferior.',
        disabledSub: 'Desactivado: oculta el tab Lab en la navegación inferior.'
      },
      reference: {
        title: 'Tab Referencia',
        enabledSub: 'Activado: muestra el tab Referencia en la navegación inferior.',
        disabledSub: 'Desactivado: oculta el tab Referencia en la navegación inferior.'
      },
      chat: {
        title: 'Tab Chat',
        enabledSub: 'Activado: muestra el tab Chat en la navegación inferior.',
        disabledSub: 'Desactivado: oculta el tab Chat en la navegación inferior.'
      },
      tu: {
        title: 'Tab You',
        enabledSub: 'Activado: muestra el tab You en la navegación inferior.',
        disabledSub: 'Desactivado: oculta el tab You en la navegación inferior.'
      }
    };
    const normalizeFreeRideAudioMode = (value) => {
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      return normalized === FREE_RIDE_AUDIO_MODE_LOCAL
        ? FREE_RIDE_AUDIO_MODE_LOCAL
        : FREE_RIDE_AUDIO_MODE_GENERATED;
    };
    const getStoredFreeRideAudioMode = () => {
      const globalValue =
        window.r34lp0w3r && typeof window.r34lp0w3r.freeRideAudioMode === 'string'
          ? window.r34lp0w3r.freeRideAudioMode
          : '';
      if (globalValue) return normalizeFreeRideAudioMode(globalValue);
      try {
        return normalizeFreeRideAudioMode(localStorage.getItem(FREE_RIDE_AUDIO_MODE_KEY));
      } catch (err) {
        return FREE_RIDE_AUDIO_MODE_GENERATED;
      }
    };
    const normalizeFreeRideAdvancedEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return true;
      return !['0', 'false', 'off'].includes(normalized);
    };
    const getStoredFreeRideAdvancedEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'freeRideAdvancedEnabled')
          ? window.r34lp0w3r.freeRideAdvancedEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeFreeRideAdvancedEnabled(globalValue);
      try {
        return normalizeFreeRideAdvancedEnabled(localStorage.getItem(FREE_RIDE_ADVANCED_ENABLED_KEY));
      } catch (err) {
        return true;
      }
    };
    const normalizeFreeRideWordTapAudioEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on'].includes(normalized);
    };
    const getStoredFreeRideWordTapAudioEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'freeRideWordTapAudioEnabled')
          ? window.r34lp0w3r.freeRideWordTapAudioEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeFreeRideWordTapAudioEnabled(globalValue);
      try {
        return normalizeFreeRideWordTapAudioEnabled(localStorage.getItem(FREE_RIDE_WORD_TAP_AUDIO_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const normalizeFreeRideCardPadded = (value) => {
      if (typeof value === 'boolean') return value;
      if (value === null || value === undefined || value === '') return true;
      const normalized = String(value).trim().toLowerCase();
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredFreeRideCardPadded = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'freeRideCardPadded')
          ? window.r34lp0w3r.freeRideCardPadded
          : undefined;
      if (typeof globalValue === 'boolean') return globalValue;
      try {
        const raw = localStorage.getItem(FREE_RIDE_CARD_PADDED_KEY);
        return normalizeFreeRideCardPadded(raw);
      } catch (err) {
        return true;
      }
    };
    const getStoredFreeRideHeaderColor = () => {
      try {
        const raw = String(localStorage.getItem(FREE_RIDE_HEADER_COLOR_KEY) || '').trim().toLowerCase();
        return FREE_RIDE_HEADER_COLOR_VALUES.includes(raw) ? raw : 'blue';
      } catch (_err) {
        return 'blue';
      }
    };
    const normalizeSpeakSessionPercentagesVisible = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return true;
      return !['0', 'false', 'off'].includes(normalized);
    };
    const getStoredSpeakSessionPercentagesVisible = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'speakSessionPercentagesVisible')
          ? window.r34lp0w3r.speakSessionPercentagesVisible
          : undefined;
      if (globalValue !== undefined) return normalizeSpeakSessionPercentagesVisible(globalValue);
      try {
        return normalizeSpeakSessionPercentagesVisible(localStorage.getItem(SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY));
      } catch (err) {
        return true;
      }
    };
    const normalizeRecordingStopDelayMs = (value) => {
      const n = Math.round(Number(value));
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.min(5000, Math.max(0, n));
    };
    const getStoredRecordingStopDelayMs = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'recordingStopDelayMs')
          ? window.r34lp0w3r.recordingStopDelayMs
          : undefined;
      if (globalValue !== undefined) return normalizeRecordingStopDelayMs(globalValue);
      try {
        return normalizeRecordingStopDelayMs(localStorage.getItem(RECORDING_STOP_DELAY_KEY));
      } catch (err) {
        return RECORDING_STOP_DELAY_DEFAULT_MS;
      }
    };
    window.getRecordingStopDelayMs = () => getStoredRecordingStopDelayMs();

    const normalizeAppTitlebarEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredAppTitlebarEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'appTitlebarEnabled')
          ? window.r34lp0w3r.appTitlebarEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeAppTitlebarEnabled(globalValue);
      try {
        return normalizeAppTitlebarEnabled(localStorage.getItem(APP_TITLEBAR_ENABLED_KEY));
      } catch (err) {
        return true;
      }
    };
    const getStoredAppNotificationsEnabled = () => isAppNotificationsEnabled();
    const normalizeAppFontSfProEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredAppFontSfProEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'appFontSfProEnabled')
          ? window.r34lp0w3r.appFontSfProEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeAppFontSfProEnabled(globalValue);
      try {
        const stored = localStorage.getItem(APP_FONT_SF_PRO_ENABLED_KEY);
        if (stored === null) return true;
        return normalizeAppFontSfProEnabled(stored);
      } catch (err) {
        return true;
      }
    };
    const normalizeSystemBottomInsetDebugEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredSystemBottomInsetDebugEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'systemBottomInsetDebug')
          ? window.r34lp0w3r.systemBottomInsetDebug
          : undefined;
      if (globalValue !== undefined) return normalizeSystemBottomInsetDebugEnabled(globalValue);
      try {
        return normalizeSystemBottomInsetDebugEnabled(localStorage.getItem(SYSTEM_BOTTOM_INSET_DEBUG_KEY));
      } catch (_err) {
        return false;
      }
    };
    const normalizeStatusbarPreset = (preset) =>
      String(preset || '').trim().toLowerCase() === 'clear' ? 'clear' : 'dark';
    const getStoredStatusbarPreset = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'appStatusbarPreset')
          ? window.r34lp0w3r.appStatusbarPreset
          : undefined;
      if (globalValue !== undefined) return normalizeStatusbarPreset(globalValue);
      try {
        return normalizeStatusbarPreset(localStorage.getItem(APP_STATUSBAR_PRESET_KEY));
      } catch (_err) {
        return 'dark';
      }
    };
    const normalizeSpeakPronunciationAvatarMode = (value) => {
      return SPEAK_PRONUNCIATION_AVATAR_VIDEO;
    };
    const buildSpeakPronunciationAvatarOptionsMarkup = (selectedValue) => {
      const selected = normalizeSpeakPronunciationAvatarMode(selectedValue);
      return SPEAK_PRONUNCIATION_AVATAR_OPTIONS.map(
        (option) =>
          `<option value="${option.value}" ${option.value === selected ? 'selected' : ''}>${option.label}</option>`
      ).join('');
    };
    const getStoredSpeakPronunciationAvatarMode = () => {
      const globalValue =
        window.r34lp0w3r &&
        typeof window.r34lp0w3r.speakPronunciationAvatarMode === 'string'
          ? window.r34lp0w3r.speakPronunciationAvatarMode
          : '';
      if (globalValue) return normalizeSpeakPronunciationAvatarMode(globalValue);
      try {
        return normalizeSpeakPronunciationAvatarMode(
          localStorage.getItem(SPEAK_PRONUNCIATION_AVATAR_MODE_KEY)
        );
      } catch (err) {
        return SPEAK_PRONUNCIATION_AVATAR_VIDEO;
      }
    };
    const normalizeTabVisibilityEnabled = (tab, value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return Boolean(TAB_VISIBILITY_DEFAULTS[tab]);
      return !['0', 'false', 'off', 'no'].includes(normalized);
    };
    const getStoredTabVisibility = (tab) => {
      const globalMap = window.r34lp0w3r && window.r34lp0w3r.tabVisibility;
      if (globalMap && Object.prototype.hasOwnProperty.call(globalMap, tab)) {
        return normalizeTabVisibilityEnabled(tab, globalMap[tab]);
      }
      if (
        tab === 'reference' &&
        window.r34lp0w3r &&
        Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'referenceTabEnabled')
      ) {
        return normalizeTabVisibilityEnabled(tab, window.r34lp0w3r.referenceTabEnabled);
      }
      try {
        return normalizeTabVisibilityEnabled(tab, localStorage.getItem(TAB_VISIBILITY_KEYS[tab]));
      } catch (err) {
        return Boolean(TAB_VISIBILITY_DEFAULTS[tab]);
      }
    };
    const buildTabVisibilityToggleMarkup = () =>
      TAB_VISIBILITY_ORDER.map(
        (tab) => `
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">${TAB_VISIBILITY_META[tab].title}</div>
                <div class="diag-debug-sub" id="diag-tab-${tab}-sub"></div>
              </div>
              <ion-toggle id="diag-tab-${tab}-toggle" aria-label="${TAB_VISIBILITY_META[tab].title}" ${getStoredTabVisibility(tab) ? 'checked' : ''}></ion-toggle>
            </div>`
      ).join('');
    const normalizeReferenceTabEnabled = (value) => {
      return normalizeTabVisibilityEnabled('reference', value);
    };
    const getStoredReferenceTabEnabled = () => {
      return getStoredTabVisibility('reference');
    };
    const normalizeReferenceToolsEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on'].includes(normalized);
    };
    const getStoredReferenceToolsEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'referenceToolsEnabled')
          ? window.r34lp0w3r.referenceToolsEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeReferenceToolsEnabled(globalValue);
      try {
        return normalizeReferenceToolsEnabled(localStorage.getItem(REFERENCE_TOOLS_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const normalizeChatCatbotEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredChatCatbotEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'chatCatbotEnabled')
          ? window.r34lp0w3r.chatCatbotEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeChatCatbotEnabled(globalValue);
      try {
        return normalizeChatCatbotEnabled(localStorage.getItem(CHAT_CATBOT_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const normalizeChatChatbotEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredChatChatbotEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'chatChatbotEnabled')
          ? window.r34lp0w3r.chatChatbotEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeChatChatbotEnabled(globalValue);
      try {
        return normalizeChatChatbotEnabled(localStorage.getItem(CHAT_CHATBOT_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const readDiagnosticsUnlockState = () => {
      try {
        const raw = localStorage.getItem(DIAG_UNLOCK_STATE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        const expiresAtMs = Number(
          parsed.expiresAtMs || parsed.expires_at_ms || parsed.expiresAt || parsed.expires_at || 0
        );
        const expiresAtIso = String(parsed.expiresAtIso || parsed.expires_at_iso || parsed.expires_at || '').trim();
        const code = String(parsed.code || '').trim();
        return {
          code,
          expiresAtMs: Number.isFinite(expiresAtMs) ? expiresAtMs : 0,
          expiresAtIso
        };
      } catch (_err) {
        return null;
      }
    };
    const formatDiagnosticsUnlockStatus = (state) => {
      const expiresAtMs = state && Number.isFinite(state.expiresAtMs) ? state.expiresAtMs : 0;
      if (!expiresAtMs) {
        return {
          text: 'Desbloqueo de diagnósticos no disponible.',
          tone: 'neutral'
        };
      }
      const remainingMs = expiresAtMs - Date.now();
      if (remainingMs <= 0) {
        return {
          text: 'Desbloqueo de diagnósticos caducado.',
          tone: 'bad'
        };
      }
      const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      const remainingText = minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, '0')}s` : `${seconds}s`;
      let expiryText = '';
      try {
        expiryText = new Date(expiresAtMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (_err) {
        expiryText = '';
      }
      return {
        text: expiryText
          ? `Desbloqueo activo. Quedan ${remainingText}. Caduca a las ${expiryText}.`
          : `Desbloqueo activo. Quedan ${remainingText}.`,
        tone: 'good'
      };
    };

    const premiumPreviewLocale = getActiveLocale() || getAppLocale() || 'en';
    const learnTabUnlockedForCurrentUser = Boolean(
      window.isLearnTabUnlockedForUser?.(window.user)
    );
    const premiumPreviewCopy = premiumPreviewLocale === 'es'
      ? {
          title: 'Premium',
          subtitle: 'Desbloquea todo tu entrenamiento y sigue avanzando.',

          routesTitle: 'Todas las rutas de sonidos',
          routesText: 'Practica y mejora tu pronunciación.',

          learnTitle: 'Aprender',
          learnText: 'Curso completo con lecciones y ejercicios.',

          chatTitle: 'Chat',
          chatText: 'Practica Inglés con otros estudiantes.',

          newTitle: 'Nuevos contenidos Premium',
          newText: 'Más ejercicios y herramientas para mejorar cada día.',

          adFreeTitle: 'Sin publicidad',
          adFreeText: 'Disfruta de la app sin anuncios.',

          selectPlan: 'Selecciona un plan',
          month: 'Mensual',
          monthPeriod: 'al mes',
          cancel: 'Cancela cuando quieras',
          annual: 'Anual',
          annualPeriod: 'al año',
          save: 'Ahorra un 58 %',
          secure: 'Pago seguro',
          bestOption: 'MEJOR OPCIÓN',
          notImplemented: 'Aún no implementado',
          restoreStarted: 'Recuperación de compras lanzada.',
          restoreUnavailable: 'Recuperar compras no está disponible.',
          restoreError: 'Error al recuperar compras',
          purchaseUnavailable: 'Las compras no están disponibles en web.',
          purchaseError: 'Error al iniciar la compra',
          pricesLoading: 'Cargando precios...',
          purchaseAlreadyOwned: 'Ya tienes esta compra. Pulsa «Restaurar compras» para asociarla a tu cuenta.',
          continue: 'Continuar con Premium',
          restore: 'Restaurar compras',
          terms: 'Términos',
          privacy: 'Privacidad',
          close: 'Cerrar'
        }
      : {
          title: 'Premium',
          subtitle: 'Unlock all your training and keep moving forward.',
          routesTitle: 'All sound journeys',
          routesText: 'Practice and improve your pronunciation.',
          learnTitle: 'Learn',
          learnText: 'Complete course with lessons and exercises.',
          chatTitle: 'Chat',
          chatText: 'Practice English with other learners.',
          newTitle: 'New Premium content',
          newText: 'More exercises and tools to improve every day.',
          adFreeTitle: 'No ads',
          adFreeText: 'Enjoy the app without ads.',
          selectPlan: 'Select a plan',
          month: 'Monthly',
          monthPeriod: 'per month',
          cancel: 'Cancel whenever you want',
          annual: 'Annual',
          annualPeriod: 'per year',
          save: 'Save 58%',
          secure: 'Secure payment',
          bestOption: 'BEST VALUE',
          notImplemented: 'Not implemented yet',
          restoreStarted: 'Restore purchases started.',
          restoreUnavailable: 'Restore purchases is not available.',
          restoreError: 'Error restoring purchases',
          purchaseUnavailable: 'Purchases are not available on the web.',
          purchaseError: 'Error starting purchase',
          pricesLoading: 'Loading prices...',
          purchaseAlreadyOwned: 'You already own this purchase. Tap “Restore purchases” to link it to your account.',
          continue: 'Continue with Premium',
          restore: 'Restore purchases',
          terms: 'Terms',
          privacy: 'Privacy',
          close: 'Close'
        };

    const premiumPreviewTermsUrl = premiumPreviewLocale === 'es'
      ? 'https://www.curso-ingles.com/var/datos-legales'
      : 'https://www.curso-ingles.com/en/support/legal-data';
    const premiumPreviewPrivacyUrl = premiumPreviewLocale === 'es'
      ? 'https://www.curso-ingles.com/var/politica-de-privacidad'
      : 'https://www.curso-ingles.com/en/support/privacy-policy';

    const getIapPlatform = () => {
      const capacitor = window.Capacitor;
      if (!capacitor) return 'web';
      try {
        return typeof capacitor.getPlatform === 'function'
          ? capacitor.getPlatform()
          : capacitor.platform || 'web';
      } catch (_err) {
        return 'web';
      }
    };
    const getPremiumProductIds = () => {
      const platform = getIapPlatform();
      if (platform === 'ios') return { month: 'com.sokinternet.cursoingles.subsmonth', annual: 'com.sokinternet.cursoingles.subsyear' };
      if (platform === 'android') return { month: 'premium_month', annual: 'premium_year' };
      return null;
    };
    const getPremiumProduct = (productId) => {
      const store = window.CdvPurchase && window.CdvPurchase.store;
      if (!store) return null;
      if (typeof store.get === 'function') return store.get(productId) || null;
      return Array.isArray(store.products) ? store.products.find((item) => item && item.id === productId) || null : null;
    };
    const getPremiumPriceData = (productId) => {
      const product = getPremiumProduct(productId);
      const offer = product && Array.isArray(product.offers) ? product.offers[0] : null;
      const phase = offer && Array.isArray(offer.pricingPhases) ? offer.pricingPhases[0] : null;
      const price = (phase && phase.price) || (product && product.pricing && product.pricing.price) || (window.subsStorePrice && window.subsStorePrice[productId]) || '';
      const numeric = Number(String(price).replace(/[^0-9.,-]/g, '').replace(/,(?=.*[,\.])/g, '').replace(',', '.'));
      return {
        price: String(price || ''),
        numeric: Number.isFinite(numeric) ? numeric : null,
        currency: (phase && phase.currency) || 'EUR'
      };
    };
    const hasPremiumPurchaseHistory = (productId, product, store) => {
      const transactionHasProduct = (transaction) =>
        Boolean(
          transaction &&
          ((transaction.productId === productId) ||
            (transaction.product && transaction.product.id === productId) ||
            (Array.isArray(transaction.products) &&
              transaction.products.some((item) => item && item.id === productId)))
        );
      if (product && Array.isArray(product.transactions) && product.transactions.some(transactionHasProduct)) {
        return true;
      }
      const receipts = [
        ...(store && Array.isArray(store.localReceipts) ? store.localReceipts : []),
        ...(store && Array.isArray(store.verifiedReceipts) ? store.verifiedReceipts : [])
      ];
      return receipts.some(
        (receipt) =>
          Array.isArray(receipt && receipt.transactions) &&
          receipt.transactions.some(transactionHasProduct)
      );
    };
    const formatPremiumAmount = (amount, currency) => {
      if (!Number.isFinite(amount)) return '';
      try {
        return new Intl.NumberFormat(premiumPreviewLocale === 'es' ? 'es-ES' : 'en-US', {
          style: 'currency',
          currency
        }).format(amount);
      } catch (_err) {
        return amount.toFixed(2);
      }
    };

    this.innerHTML = `
      <ion-header translucent="true">
        <ion-toolbar>
          <ion-title>Diagnósticos</ion-title>
          <ion-buttons slot="start">
            <ion-button fill="clear" id="diag-back">
              <ion-icon slot="icon-only" name="close"></ion-icon>
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
      </ion-header>
      <ion-content fullscreen>
        <div class="page-shell">
          <div class="card placeholder-card">
            <div class="diag-unlock-banner" id="diag-unlock-banner" aria-live="polite"></div>
            <div class="diag-debug-toggle">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Modo debug</div>
                <div class="diag-debug-sub">Muestra caja con esperado / transcrito / porcentaje y overrrides en Speak.</div>
                <div class="diag-debug-sub">Permite acceder a cualquier ruta.</div>
              </div>
              <ion-toggle id="diag-debug-toggle" aria-label="Modo debug"></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Barras del sistema</div>
                <div class="diag-debug-sub" id="diag-statusbar-preset-sub"></div>
              </div>
            </div>
            <div class="diag-audio-mode-wrap" style="margin-top: 4px;">
              <ion-segment id="diag-statusbar-preset" value="${getStoredStatusbarPreset()}">
                <ion-segment-button value="dark"><ion-label>Dark</ion-label></ion-segment-button>
                <ion-segment-button value="clear"><ion-label>Clear</ion-label></ion-segment-button>
              </ion-segment>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Zonas del sistema</div>
                <div class="diag-debug-sub" id="diag-system-bottom-inset-debug-sub"></div>
              </div>
              <ion-toggle id="diag-system-bottom-inset-debug-toggle" aria-label="Zonas del sistema" ${getStoredSystemBottomInsetDebugEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Nueva vista de Práctica rápida</div>
                <div class="diag-debug-sub">Despliega las rutas para elegir módulos y repasar los ya completados.</div>
              </div>
              <ion-toggle id="diag-quick-map" aria-label="Nueva vista de Práctica rápida" ${quickMapEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <label for="diag-map-art" class="diag-debug-title">Ilustraciones de los módulos</label>
                <div class="diag-debug-sub">Solo en la nueva vista de Práctica rápida.</div>
              </div>
              <select id="diag-map-art" class="diag-select" style="max-width: 46%">
                <option value="words" ${quickMapArt() === 'words' ? 'selected' : ''}>Palabras</option>
                <option value="objects" ${quickMapArt() === 'objects' ? 'selected' : ''}>A · Objetos</option>
                <option value="mascot" ${quickMapArt() === 'mascot' ? 'selected' : ''}>B · Mascota</option>
              </select>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Práctica rápida ampliada (piloto)</div>
                <div class="diag-debug-sub">Cuatro palabras al azar y rondas adicionales. El historial de palabras se guarda en este dispositivo. Se aplica al empezar la próxima partida.</div>
              </div>
              <ion-toggle id="diag-quick-extra" aria-label="Práctica rápida ampliada" ${extraEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Mascota animada A1 (piloto)</div>
                <div class="diag-debug-sub">Activa los gestos en las cabeceras y en Práctica rápida. Solo en este dispositivo.</div>
              </div>
              <ion-toggle id="diag-a1" aria-label="Mascota animada A1" ${mascotEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Reto de hoy (piloto)</div>
                <div class="diag-debug-sub">Muestra el reto de práctica rápida en Entrenar. Apagado por defecto para los usuarios.</div>
              </div>
              <ion-toggle id="diag-daily-challenge-toggle" aria-label="Reto de hoy (piloto)" ${isDailyChallengeEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Presentación de Práctica rápida</div>
                <div class="diag-debug-sub">Omitir la presentación inicial en este dispositivo.</div>
              </div>
              <ion-toggle id="diag-quick-practice-intro-toggle" aria-label="Omitir presentación de Práctica rápida" ${localStorage.getItem('appv5:quick-practice-intro-hidden') === '1' ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-actions" style="margin-top: 4px;">
              <ion-button size="small" fill="outline" id="diag-daily-challenge-reset">Reiniciar reto de hoy</ion-button>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Timeline de Training</div>
                <div class="diag-debug-sub">Muestra las rutas como una secuencia numerada conectada.</div>
              </div>
              <ion-toggle id="diag-training-roadmap-toggle" aria-label="Timeline de Training" ${isTrainingRoadmapEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-speak-block" style="margin-top: 8px;">
              <div class="diag-debug-title">Tamaño de los círculos</div>
              <ion-segment id="diag-training-roadmap-marker-size" value="${getTrainingRoadmapMarkerSize()}">
                <ion-segment-button value="large"><ion-label>Grande</ion-label></ion-segment-button>
                <ion-segment-button value="small"><ion-label>Pequeño</ion-label></ion-segment-button>
                <ion-segment-button value="tiny"><ion-label>Muy pequeño</ion-label></ion-segment-button>
              </ion-segment>
            </div>
            <div class="diag-speak-block" style="margin-top: 8px;">
              <div class="diag-debug-title">Separación lateral</div>
              <ion-segment id="diag-training-roadmap-spacing" value="${getTrainingRoadmapSpacing()}">
                <ion-segment-button value="wide"><ion-label>Amplia</ion-label></ion-segment-button>
                <ion-segment-button value="compact"><ion-label>Estrecha</ion-label></ion-segment-button>
                <ion-segment-button value="tight"><ion-label>Muy estrecha</ion-label></ion-segment-button>
              </ion-segment>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Compensación display zoom</div>
                <div class="diag-debug-sub" id="diag-display-zoom-compensation-sub"></div>
              </div>
              <ion-toggle id="diag-display-zoom-compensation-toggle" aria-label="Compensación display zoom"></ion-toggle>
            </div>
            <div class="diag-speak-block" style="margin-top:10px;">
              <div class="diag-debug-title">Factor compensación display zoom</div>
              <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
                <input type="range" id="diag-display-zoom-compensation-factor" min="0.85" max="1" step="0.01"
                  value="${DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR}" style="flex:1;">
                <span id="diag-display-zoom-compensation-factor-label" style="min-width:48px;text-align:right;font-variant-numeric:tabular-nums;">${DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR.toFixed(2)}</span>
              </div>
            </div>
            <div class="diag-speak-block" style="margin-top:10px;">
              <div class="diag-debug-title">Presets tamaño pantalla (A11y)</div>
              ${[
                { key: 'compact',  id: 'diag-a11y-factor-compact',  label: 'Compact',  defaultVal: 0.85 },
                { key: 'standard', id: 'diag-a11y-factor-standard', label: 'Standard', defaultVal: 1.0  },
                { key: 'large',    id: 'diag-a11y-factor-large',    label: 'Large',    defaultVal: 1.15 }
              ].map(p => {
                const stored = (() => { try { const raw = localStorage.getItem('appv5:a11y-factor-' + p.key); if (raw === null) return p.defaultVal; const v = Number(raw); return Number.isFinite(v) ? v : p.defaultVal; } catch { return p.defaultVal; } })();
                return `
                  <div style="margin-top:8px;">
                    <div style="font-size:0.82rem;font-weight:600;color:#4a6080;margin-bottom:4px;">${p.label}</div>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <input type="range" id="${p.id}" data-a11y-preset-key="${p.key}" min="0.5" max="1.5" step="0.01" value="${stored.toFixed(2)}" style="flex:1;">
                      <span id="${p.id}-label" style="min-width:48px;text-align:right;font-variant-numeric:tabular-nums;">${stored.toFixed(2)}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="diag-speak-block">
              <div class="pill">Display zoom / viewport</div>
              <pre class="diag-json" id="diag-display-zoom-compensation-output"></pre>
            </div>
            <div class="diag-speak-block">
              <div class="diag-debug-title">Tipografía global</div>
              <div class="diag-audio-mode-wrap">
                <select id="diag-font-family-select" class="diag-select">
                  <option value="sf" ${getStoredAppFontSfProEnabled() ? 'selected' : ''}>SF Pro</option>
                  <option value="space" ${getStoredAppFontSfProEnabled() ? '' : 'selected'}>Space Grotesk</option>
                </select>
                <div class="diag-debug-sub" id="diag-font-sf-pro-sub"></div>
              </div>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Titlebar</div>
                <div class="diag-debug-sub" id="diag-titlebar-sub"></div>
              </div>
              <ion-toggle id="diag-titlebar-toggle" aria-label="Titlebar" ${getStoredAppTitlebarEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Notificaciones</div>
                <div class="diag-debug-sub" id="diag-notifications-sub"></div>
              </div>
              <ion-toggle id="diag-notifications-toggle" aria-label="Notificaciones" ${getStoredAppNotificationsEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Titlebar items (Lab + Sessions)</div>
                <div class="diag-debug-sub" id="diag-free-ride-header-color-sub"></div>
              </div>
            </div>
            <div class="diag-audio-mode-wrap" style="margin-top: 4px;">
              <ion-segment id="diag-free-ride-header-color" value="${getStoredFreeRideHeaderColor()}">
                <ion-segment-button value="white"><ion-label>Blanco</ion-label></ion-segment-button>
                <ion-segment-button value="dark"><ion-label>Oscuro</ion-label></ion-segment-button>
                <ion-segment-button value="blue"><ion-label>Azul</ion-label></ion-segment-button>
              </ion-segment>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Content card con padding</div>
                <div class="diag-debug-sub" id="diag-free-ride-card-padded-sub"></div>
              </div>
              <ion-toggle id="diag-free-ride-card-padded-toggle" aria-label="Content card con padding" ${getStoredFreeRideCardPadded() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Porcentajes en sesión (Training)</div>
                <div class="diag-debug-sub" id="diag-speak-session-percentages-sub"></div>
              </div>
              <ion-toggle id="diag-speak-session-percentages-toggle" aria-label="Porcentajes en sesión (Training)" ${getStoredSpeakSessionPercentagesVisible() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-speak-block" style="margin-top:10px;">
              <div class="diag-debug-title">Delay stop grabación (ms)</div>
              <div style="display:flex;align-items:center;gap:10px;margin-top:6px;">
                <input type="range" id="diag-recording-stop-delay" min="0" max="5000" step="100"
                  value="${getStoredRecordingStopDelayMs()}" style="flex:1;">
                <span id="diag-recording-stop-delay-label" style="min-width:48px;text-align:right;font-variant-numeric:tabular-nums;">${getStoredRecordingStopDelayMs()}ms</span>
              </div>
              <div class="diag-debug-sub" id="diag-recording-stop-delay-sub">Tiempo extra de grabación tras pulsar stop. Por defecto: 1400ms.</div>
            </div>
            <div class="diag-speak-block">
              <div class="diag-debug-title">Avatar pronunciación</div>
              <div class="diag-audio-mode-wrap">
                <select
                  id="diag-speak-pronunciation-avatar-mode"
                  class="diag-select"
                >${buildSpeakPronunciationAvatarOptionsMarkup(getStoredSpeakPronunciationAvatarMode())}</select>
                <div class="diag-debug-sub" id="diag-speak-pronunciation-avatar-sub"></div>
              </div>
            </div>

            ${buildTabVisibilityToggleMarkup()}
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Reference tools</div>
                <div class="diag-debug-sub" id="diag-reference-tools-sub"></div>
              </div>
              <ion-toggle id="diag-reference-tools-toggle" aria-label="Reference tools" ${getStoredReferenceToolsEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Catbot</div>
                <div class="diag-debug-sub" id="diag-chat-community-sub"></div>
              </div>
              <ion-toggle id="diag-chat-community-toggle" aria-label="Catbot" ${getStoredChatCatbotEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            <div class="diag-debug-toggle" style="margin-top: 10px;">
              <div class="diag-debug-text">
                <div class="diag-debug-title">Chatbot</div>
                <div class="diag-debug-sub" id="diag-chat-chatbot-sub"></div>
              </div>
              <ion-toggle id="diag-chat-chatbot-toggle" aria-label="Chatbot" ${getStoredChatChatbotEnabled() ? 'checked' : ''}></ion-toggle>
            </div>
            
            <div id="diag-user" style="display:none; margin-bottom:12px;">
              <div class="pill">Usuario</div>
              <p>ID: <strong id="diag-user-id"></strong></p>
              <p>Nombre: <strong id="diag-user-name"></strong></p>
              <p>Avatar: <strong id="diag-user-avatar"></strong></p>
              <p>Premium hasta: <strong id="diag-user-chat-expiry"></strong></p>
              <div class="diag-avatar-wrap">
                <img id="diag-user-avatar-img" src="" alt="Avatar" class="diag-avatar">
              </div>
              <hr>
            </div>
            <div class="pill">Build V5</div>
            <hr>
            <h3>Estado</h3>
            <p>Plataforma: <strong>${platform}</strong></p>
            <p>Android osMajor detectado: <strong>${osMajor}</strong></p>
            <p>Legacy WebView mode (SDK ≤ 31): <strong>${isLegacyAndroidWebView ? 'sí' : 'no'}</strong></p>
            <p>UUID: <strong>${uuid}</strong></p>
            <p>Entradas en localStorage: <strong>${cacheKeys}</strong></p>

            <h4 style="margin-top:12px;">Onboarding</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-onboarding-repeat">Repetir onboarding</ion-button>
              <ion-button size="small" fill="outline" id="diag-handle-hint-reset">Resetear hint handle</ion-button>
              <ion-button size="small" fill="outline" id="diag-sheet-debug-toggle">Debug sheet: OFF</ion-button>
              <ion-button size="small" fill="outline" color="danger" id="diag-app-reset">Reset completo</ion-button>
            </div>
            <p class="diag-debug-sub">Reset completo borra todo el storage y reinicia la app como primera ejecución.</p>

            <h4 style="margin-top:16px;">Plugins activos</h4>
            <ul class="diag-list">
              ${plugins
                .map(
                  (p) =>
                    `<li data-diag-idx="${p.idx}"><span>${p.source}:${p.name}</span><span class="muted">${formatVersion(p.version)}</span></li>`
                )
                .join('')}
            </ul>
            <h4 style="margin-top:16px;">Notificaciones Push</h4>
            <p>Token fcm: <strong id="diag-push-fcm-token">${String(window.__fcmToken || '').trim() || 'n/a'}</strong></p>
            <p>Token APNs: <strong id="diag-push-apns-token">${String(window.__APNsToken || '').trim() || 'n/a' }</strong></p>
            <p class="diag-debug-sub" id="diag-push-state"></p>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="pn-bell">Probar campana</ion-button>
              <ion-button size="small" fill="outline" id="pn-10s">Recibir en 10 segundos</ion-button>
            </div>

            <h4 style="margin-top:16px;">In-App Purchases</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-iap-test-premium">Probar activar Premium</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-refresh">Refrescar store</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-restore">Restore purchases</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-copy">Copiar estado IAP</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-copy-store">Copiar dump store IAP</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-copy-support">Copiar soporte IAP</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-mail-support">Enviar mail soporte IAP</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-clear-timeline">Limpiar timeline</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-clear-local">Limpiar premium local</ion-button>
              <ion-button size="small" fill="outline" id="diag-iap-reread">Releer estado</ion-button>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Estado IAP</div>
              <div class="diag-usage-status" id="diag-iap-status">Cargando...</div>
              <div class="diag-iap-field">
                <div><strong>Última operación:</strong> <span id="diag-iap-last-action">n/a</span></div>
                <div class="diag-debug-sub">Resume la última acción manual lanzada desde diagnósticos o el último evento relevante de compra o restore.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Plataforma IAP:</strong> <span id="diag-iap-platform">n/a</span></div>
                <div class="diag-debug-sub">Plataforma reportada por el último evento IAP o por la tienda actual.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>User ID:</strong> <span id="diag-iap-user-id">n/a</span></div>
                <div class="diag-debug-sub">Usuario que se usaría ahora mismo para validar la compra en backend.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Plugin:</strong> <span id="diag-iap-plugin">n/a</span></div>
                <div class="diag-debug-sub">Indica si el plugin CdvPurchase está cargado en este dispositivo.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Store:</strong> <span id="diag-iap-store">n/a</span></div>
                <div class="diag-debug-sub">Resumen de la tienda: si está accesible y cuántos productos ha detectado.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Usuario premium:</strong> <span id="diag-iap-user-premium">n/a</span></div>
                <div class="diag-debug-sub">Estado premium que la app deduce ahora mismo del usuario cargado.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Expira:</strong> <span id="diag-iap-user-expiry">n/a</span></div>
                <div class="diag-debug-sub">Fecha de expiración del usuario actual en memoria, normalmente ya sincronizada con backend.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Compra local:</strong> <span id="diag-iap-local-expiry">n/a</span></div>
                <div class="diag-debug-sub">Última expiración guardada localmente en el dispositivo tras una compra, restore o verify válidos.</div>
              </div>
              <div class="diag-iap-field">
                <div><strong>Compra local ID:</strong> <span id="diag-iap-local-id">n/a</span></div>
                <div class="diag-debug-sub">Identificador de compra guardado en memoria por el bridge premium más reciente.</div>
              </div>
              <div class="pill" style="margin-top:12px;">Checklist</div>
              <div class="diag-debug-sub">Fases del flujo más reciente para detectar si el fallo es tienda, backend o estado local.</div>
              <div class="diag-usage-list" id="diag-iap-checklist"></div>
              <div class="pill" style="margin-top:12px;">Último evento IAP</div>
              <div class="diag-debug-sub">Último evento técnico recibido del store: ready, updated, approved, verified, error, etc.</div>
              <pre class="diag-json" id="diag-iap-last-event"></pre>
              <div class="pill" style="margin-top:12px;">Último resultado bridge</div>
              <div class="diag-debug-sub">Último entitlement que el puente entregó a la app. Es lo que acaba actualizando premium/expiración local.</div>
              <pre class="diag-json" id="diag-iap-last-result"></pre>
              <div class="pill" style="margin-top:12px;">Último resultado backend</div>
              <div class="diag-debug-sub">Resumen técnico de la respuesta más reciente de verificación para compra o restore.</div>
              <pre class="diag-json" id="diag-iap-last-backend"></pre>
              <div class="pill" style="margin-top:12px;">Datos para soporte</div>
              <div class="diag-debug-sub">Úsalo cuando una compra o restore quede vinculada a otra cuenta o haya una reclamación.</div>
              <pre class="diag-json" id="diag-iap-support-data"></pre>
              <div class="pill" style="margin-top:12px;">Timeline IAP</div>
              <div class="diag-debug-sub">Últimos eventos en orden temporal, con fuente y resultado resumidos.</div>
              <div class="diag-usage-list" id="diag-iap-timeline"></div>
              <div class="pill" style="margin-top:12px;">Productos detectados</div>
              <div class="diag-debug-sub">Productos registrados por el plugin en esta ejecución. Si hay botón Comprar, el store los considera comprables.</div>
              <div class="diag-usage-list" id="diag-iap-products"></div>
            </div>

            <h4 style="margin-top:16px;">Firebase Analytics</h4>
            <div class="diag-speak-block">
              <div class="pill">Estado de recopilación</div>
              <pre class="diag-json" id="diag-analytics-state"></pre>
              <div class="diag-debug-sub">Los contadores muestran llamadas aceptadas por el SDK nativo en esta ejecución. Firebase puede tardar en reflejarlas en DebugView o los informes.</div>
              <div class="diag-actions">
                <ion-button size="small" fill="outline" id="diag-analytics-refresh">Actualizar consentimiento</ion-button>
                <ion-button size="small" fill="outline" id="diag-analytics-test">Enviar evento de prueba</ion-button>
                <ion-button size="small" fill="outline" id="diag-analytics-copy">Copiar estado Analytics</ion-button>
              </div>
              <div class="diag-usage-limit-status" id="diag-analytics-action-status"></div>
            </div>

            <h4 style="margin-top:16px;">AdMob</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="admob-form">Formulario autorización</ion-button>
              <ion-button size="small" fill="outline" id="admob-init">Inicializar</ion-button>
              <ion-button size="small" fill="outline" id="admob-banner-show">Mostrar banner</ion-button>
              <ion-button size="small" fill="outline" id="admob-banner-hide">Ocultar banner</ion-button>
              <ion-button size="small" fill="outline" id="admob-interstitial-prepare">Preparar intersticial</ion-button>
              <ion-button size="small" fill="outline" id="admob-interstitial-show">Mostrar intersticial</ion-button>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Intersticial automático · backendV4</div>
              <pre class="diag-json" id="diag-admob-backend"></pre>
              <div class="diag-debug-sub" style="margin-top:8px;">Los cambios manuales solo afectan a esta ejecución de la app.</div>
              <div class="diag-admob-policy-grid">
                <label><span>Activado</span><input id="diag-admob-enabled" type="checkbox"></label>
                <label><span>Primer anuncio (segundos)</span><input id="diag-admob-first-delay" type="number" min="0" max="3600" step="1"></label>
                <label><span>Entre anuncios (segundos)</span><input id="diag-admob-interval" type="number" min="0" max="86400" step="1"></label>
                <label><span>Pausas entre anuncios</span><input id="diag-admob-breaks" type="number" min="2" max="100" step="1"></label>
                <label><span>Máximo por hora</span><input id="diag-admob-max-hour" type="number" min="1" max="60" step="1"></label>
              </div>
              <div class="diag-actions">
                <ion-button size="small" fill="outline" id="diag-admob-apply">Aplicar en este dispositivo</ion-button>
                <ion-button size="small" fill="outline" color="medium" id="diag-admob-reset">Usar backend</ion-button>
                <ion-button size="small" fill="outline" id="diag-admob-refresh">Consultar backend</ion-button>
              </div>
              <div class="diag-usage-limit-status" id="diag-admob-edit-status"></div>
              <div class="pill" style="margin-top:12px;">Estado y contadores de esta ejecución</div>
              <pre class="diag-json" id="diag-admob-state"></pre>
              <div class="diag-actions">
                <ion-button size="small" fill="outline" id="diag-admob-copy">Copiar estado de AdMob</ion-button>
              </div>
            </div>

            <h4 style="margin-top:16px;">Varios</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="var-sendmail">Contact</ion-button>
              <ion-button size="small" fill="outline" id="var-goweblegal">Legal web</ion-button>
            </div>


            <h4 style="margin-top:16px;">Training content</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-content-source-refresh">Refrescar</ion-button>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Training data source</div>
              <pre class="diag-json" id="diag-content-source"></pre>
            </div>
            <div class="diag-speak-block">
	              <div class="pill">Free ride / chatbot audio</div>
              <div class="diag-audio-mode-wrap">
                <ion-segment id="diag-free-ride-audio-mode" value="${getStoredFreeRideAudioMode()}">
                  <ion-segment-button value="generated">
                    <ion-label>Alineado</ion-label>
                  </ion-segment-button>
                  <ion-segment-button value="local">
                    <ion-label>Local</ion-label>
                  </ion-segment-button>
                </ion-segment>
	                <div class="diag-debug-sub" id="diag-free-ride-audio-sub"></div>
              </div>
              <div class="diag-debug-toggle" style="margin-top: 10px;">
                <div class="diag-debug-text">
                  <div class="diag-debug-title">Pronunciación avanzada (Free ride)</div>
                  <div class="diag-debug-sub" id="diag-free-ride-advanced-sub"></div>
                </div>
                <ion-toggle id="diag-free-ride-advanced-toggle" aria-label="Pronunciación avanzada (Free ride)" ${getStoredFreeRideAdvancedEnabled() ? 'checked' : ''}></ion-toggle>
              </div>
              <div class="diag-debug-toggle" style="margin-top: 10px;">
                <div class="diag-debug-text">
                  <div class="diag-debug-title">Audio por palabra (Free ride)</div>
                  <div class="diag-debug-sub" id="diag-free-ride-word-tap-audio-sub"></div>
                </div>
                <ion-toggle id="diag-free-ride-word-tap-audio-toggle" aria-label="Audio por palabra (Free ride)" ${getStoredFreeRideWordTapAudioEnabled() ? 'checked' : ''}></ion-toggle>
              </div>
            </div>

            <h4 style="margin-top:16px;">Speak stores</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-speak-refresh">Refrescar</ion-button>
              <ion-button size="small" fill="outline" id="diag-speak-seed">Init demo</ion-button>
              <ion-button size="small" fill="outline" id="diag-speak-reset">Limpiar</ion-button>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Words</div>
              <pre class="diag-json" id="diag-speak-words"></pre>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Phrase</div>
              <pre class="diag-json" id="diag-speak-phrase"></pre>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Rewards</div>
              <pre class="diag-json" id="diag-speak-rewards"></pre>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Badges (test)</div>
              <div class="diag-badges-picker" id="diag-badges-picker"></div>
              <div class="diag-debug-sub" id="diag-badges-sub"></div>
              <pre class="diag-json" id="diag-speak-badges"></pre>
            </div>

            <h4 style="margin-top:16px;">Talk timelines</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-talk-refresh">Refrescar</ion-button>
              <ion-button size="small" fill="outline" id="diag-talk-reset">Init</ion-button>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Catbot</div>
              <pre class="diag-json" id="diag-talk-catbot"></pre>
            </div>
            <div class="diag-speak-block">
              <div class="pill">Chatbot</div>
              <pre class="diag-json" id="diag-talk-chatbot"></pre>
            </div>

	            <h4 style="margin-top:16px;">Chatbot usage (usuario/dia)</h4>
	            <div class="diag-actions">
	              <ion-button size="small" fill="outline" id="diag-usage-refresh">Refrescar</ion-button>
	            </div>
	            <div class="diag-speak-block">
              <div class="pill">Tokens y coste</div>
              <div class="diag-usage-status" id="diag-usage-status">Cargando...</div>
              <div class="diag-actions diag-usage-limit-actions">
                <input
                  id="diag-usage-limit-input"
                  class="chat-text-input diag-usage-limit-input"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Limite tokens/dia"
                />
                <ion-button size="small" fill="outline" id="diag-usage-limit-save">Guardar limite</ion-button>
                <ion-button size="small" fill="outline" color="medium" id="diag-usage-limit-clear">Sin limite</ion-button>
              </div>
              <div class="diag-usage-limit-status" id="diag-usage-limit-status"></div>
              <div class="diag-usage-totals" id="diag-usage-totals" hidden></div>
	              <div class="diag-usage-list" id="diag-usage-list"></div>
	            </div>

		            <h4 style="margin-top:16px;">TTS aligned usage (usuario/dia)</h4>
		            <div class="diag-actions">
		              <ion-button size="small" fill="outline" id="diag-tts-usage-refresh">Refrescar</ion-button>
		            </div>
		            <div class="diag-speak-block">
              <div class="pill">Chars y coste</div>
              <div class="diag-usage-status" id="diag-tts-usage-status">Cargando...</div>
              <div class="diag-actions diag-usage-limit-actions">
                <input
                  id="diag-tts-usage-limit-input"
                  class="chat-text-input diag-usage-limit-input"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Limite chars/dia"
                />
                <ion-button size="small" fill="outline" id="diag-tts-usage-limit-save">Guardar limite</ion-button>
                <ion-button size="small" fill="outline" color="medium" id="diag-tts-usage-limit-clear">Sin limite</ion-button>
              </div>
              <div class="diag-usage-limit-status" id="diag-tts-usage-limit-status"></div>
              <div class="diag-usage-totals" id="diag-tts-usage-totals" hidden></div>
		              <div class="diag-usage-list" id="diag-tts-usage-list"></div>
		            </div>

			            <div id="diag-pron-advanced-usage-section" ${getStoredFreeRideAdvancedEnabled() ? '' : 'hidden'}>
			            <h4 style="margin-top:16px;">Pronunciation advanced usage (usuario/dia)</h4>
			            <div class="diag-actions">
			              <ion-button size="small" fill="outline" id="diag-pron-usage-refresh">Refrescar</ion-button>
			            </div>
			            <div class="diag-speak-block">
	              <div class="pill">Segundos y coste</div>
              <div class="diag-usage-status" id="diag-pron-usage-status">Cargando...</div>
              <div class="diag-actions diag-usage-limit-actions">
                <input
                  id="diag-pron-usage-limit-input"
                  class="chat-text-input diag-usage-limit-input"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Limite seg/dia"
                />
                <ion-button size="small" fill="outline" id="diag-pron-usage-limit-save">Guardar limite</ion-button>
                <ion-button size="small" fill="outline" color="medium" id="diag-pron-usage-limit-clear">Sin limite</ion-button>
			            </div>
                  </div>
              <div class="diag-usage-limit-status" id="diag-pron-usage-limit-status"></div>
              <div class="diag-usage-totals" id="diag-pron-usage-totals" hidden></div>
		              <div class="diag-usage-list" id="diag-pron-usage-list"></div>
		            </div>

		            <h4 style="margin-top:16px;">Prueba TTS navegador (aislada)</h4>
	            <div class="diag-speak-block">
	              <div class="pill">Web Speech API</div>
	              <textarea
	                id="diag-tts-input"
	                class="chat-text-input diag-tts-input"
	                rows="3"
	                placeholder="Texto para reproducir por TTS en el navegador"
	              >This is a browser TTS diagnostic test.</textarea>
	              <div class="diag-actions diag-tts-actions">
	                <ion-button size="small" fill="outline" id="diag-tts-play">Play TTS</ion-button>
	              </div>
	              <div class="diag-tts-status" id="diag-tts-status">Listo.</div>
	            </div>

              <h4 style="margin-top:16px;">Detección de idioma</h4>
              <div class="diag-speak-block">
                <div class="pill">NLLanguageRecognizer / ML Kit</div>
                <textarea
                  id="diag-language-input"
                  class="chat-text-input diag-tts-input"
                  rows="3"
                  placeholder="Texto para detectar idioma"
                >Hello, how are you today? I am practicing English.</textarea>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-language-detect">Detectar idioma</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-language-status">Listo.</div>
                <pre class="diag-json" id="diag-language-output"></pre>
              </div>

              <h4 style="margin-top:16px;">Flags de traducción</h4>
              <div class="diag-speak-block">
                <div class="pill">Translation capability flags</div>
                <div class="diag-debug-sub">
                  Estado precalculado al arrancar la app. Es lo que usa Lab para decidir si intenta native, Chrome AI u opus-mt antes de mostrar el botón de backend.
                </div>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-translation-capabilities-refresh">Refrescar flags</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-translation-capabilities-status">Pendiente.</div>
                <pre class="diag-json" id="diag-translation-capabilities-output"></pre>
              </div>

              <h4 style="margin-top:16px;">Traducción nativa</h4>
              <div class="diag-speak-block">
                <div class="pill">Translation framework / ML Kit Translate</div>
                <div class="diag-debug-sub">
                  Prueba directa del plugin nativo. No usa backend ni el fallback web.
                </div>
                <textarea
                  id="diag-native-translation-input"
                  class="chat-text-input diag-tts-input"
                  rows="3"
                  placeholder="Texto en español para traducir localmente"
                >hola, quiero pedir un café</textarea>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-native-translation-status">Comprobar disponibilidad</ion-button>
                  <ion-button size="small" fill="outline" id="diag-native-translation-run">Traducir</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-native-translation-status-text">Pendiente.</div>
                <pre class="diag-json" id="diag-native-translation-output"></pre>
              </div>

              <div class="diag-speak-block">
                <div class="pill">Chrome Translator API</div>
                <div class="diag-debug-sub">
                  Prueba de la API de traducción on-device de Chrome. Solo disponible en Chrome 131+ en navegador (no en nativo).
                </div>
                <textarea
                  id="diag-chrome-translation-input"
                  class="chat-text-input diag-tts-input"
                  rows="3"
                  placeholder="Texto en español para traducir con Chrome AI"
                >hola, quiero pedir un café</textarea>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-chrome-translation-status">Comprobar disponibilidad</ion-button>
                  <ion-button size="small" fill="outline" id="diag-chrome-translation-run">Traducir</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-chrome-translation-status-text">Pendiente.</div>
                <pre class="diag-json" id="diag-chrome-translation-output"></pre>
              </div>

              <div class="diag-speak-block">
                <div class="pill">opus-mt WASM (fallback local)</div>
                <div class="diag-debug-sub">
                  Traducción on-device con Transformers.js + caché local. Runtime y modelo se descargan solo desde esta pantalla y no forman parte del flujo normal de usuario.
                </div>
                <textarea
                  id="diag-opusmt-translation-input"
                  class="chat-text-input diag-tts-input"
                  rows="3"
                  placeholder="Texto en español para traducir con opus-mt"
                >hola, quiero pedir un café</textarea>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-opusmt-translation-status">Estado del modelo</ion-button>
                  <ion-button size="small" fill="outline" id="diag-opusmt-translation-load">Descargar modelo</ion-button>
                  <ion-button size="small" fill="outline" id="diag-opusmt-translation-run">Traducir</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-opusmt-translation-status-text">Pendiente.</div>
                <pre class="diag-json" id="diag-opusmt-translation-output"></pre>
              </div>

              <h4 style="margin-top:16px;">Moderación OpenAI</h4>
              <div class="diag-speak-block">
                <div class="pill">OpenAI Moderation</div>
                <textarea
                  id="diag-openai-moderation-input"
                  class="chat-text-input diag-tts-input"
                  rows="4"
                  placeholder="Texto para analizar con el endpoint de moderación"
                >Hello, can you help me practice this lesson in English?</textarea>
                <div class="diag-actions diag-tts-actions">
                  <ion-button size="small" fill="outline" id="diag-openai-moderation-run">Analizar moderación</ion-button>
                </div>
                <div class="diag-tts-status" id="diag-openai-moderation-status">Listo.</div>
                <div id="diag-openai-moderation-summary" hidden></div>
                <pre class="diag-json" id="diag-openai-moderation-output"></pre>
              </div>

              <h4 style="margin-top:16px;">Audio UI (SFX)</h4>
              <div class="diag-actions">
                <ion-button size="small" fill="outline" id="diag-sfx-green">Green</ion-button>
                <ion-button size="small" fill="outline" id="diag-sfx-yellow">Yellow</ion-button>
                <ion-button size="small" fill="outline" id="diag-sfx-red">Red</ion-button>
                <ion-button size="small" fill="outline" id="diag-sfx-notification">Notification</ion-button>
              </div>
              <div class="diag-tts-status" id="diag-sfx-status">Listo.</div>

	            <h4 style="margin-top:16px;">Notificaciones demo</h4>
	            <div class="diag-actions">
	              <ion-button size="small" fill="outline" id="diag-notify-generate">Generar</ion-button>
              <ion-button size="small" fill="outline" id="diag-notify-open">Abrir</ion-button>
              <ion-button size="small" fill="outline" id="diag-notify-clear">Limpiar</ion-button>
            </div>
            <div class="notify-list diag-notify-list" id="diag-notify-list"></div>
            <div class="notify-empty" id="diag-notify-empty" hidden>No hay notificaciones demo.</div>

            <h4 style="margin-top:16px;">Login</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-login">Abrir login</ion-button>
              <ion-button size="small" fill="outline" id="diag-logout" style="display:none;">Logout</ion-button>
            </div>

            <h4 style="margin-top:16px;">Premium</h4>
            <div class="diag-actions">
              <ion-button size="small" fill="outline" id="diag-open-premium-screen">Pantalla compra</ion-button>
            </div>

          </div>
        </div>
      </ion-content>
      <div class="premium-preview-overlay" id="diag-premium-preview" hidden>
        <div class="premium-preview-backdrop" data-premium-close="true"></div>
        <section class="premium-preview-card" role="dialog" aria-modal="true" aria-labelledby="premium-preview-title">
          <button class="premium-preview-close" type="button" aria-label="${premiumPreviewCopy.close}" data-premium-close="true">&times;</button>
          <div class="premium-preview-hero">
            <img src="assets/mascot/nena/nena-premium.png" alt="">
            <div>
              <div class="premium-preview-heading"><img class="premium-preview-crown premium-preview-crown--lilac" src="assets/icons/premium-crown-lilac.png" alt=""><h2 id="premium-preview-title">Premium</h2></div>
              <p>${premiumPreviewCopy.subtitle}</p>
            </div>
          </div>
          <div class="premium-preview-benefits">
            <div class="premium-preview-benefit--routes"><ion-icon name="headset-outline"></ion-icon><span><strong>${premiumPreviewCopy.routesTitle}</strong><small>${premiumPreviewCopy.routesText}</small></span></div>
            ${learnTabUnlockedForCurrentUser
              ? `<div class="premium-preview-benefit--new"><ion-icon name="sparkles-outline"></ion-icon><span><strong>${premiumPreviewCopy.newTitle}</strong><small>${premiumPreviewCopy.newText}</small></span></div>`
              : `<div class="premium-preview-benefit--learn"><ion-icon name="book-outline"></ion-icon><span><strong>${premiumPreviewCopy.learnTitle}</strong><small>${premiumPreviewCopy.learnText}</small></span></div>`}
            <div class="premium-preview-benefit--chat"><ion-icon name="chatbubble-ellipses-outline"></ion-icon><span><strong>${premiumPreviewCopy.chatTitle}</strong><small>${premiumPreviewCopy.chatText}</small></span></div>
            <div class="premium-preview-benefit--ad-free"><ion-icon name="remove-circle-outline"></ion-icon><span><strong>${premiumPreviewCopy.adFreeTitle}</strong><small>${premiumPreviewCopy.adFreeText}</small></span></div>
          </div>
          <div class="premium-preview-plans" role="radiogroup" aria-label="${premiumPreviewCopy.selectPlan}">
            <button class="premium-preview-plan" type="button" data-premium-plan="month" role="radio" aria-checked="false">
              <span class="premium-preview-radio"></span><span class="premium-preview-plan-copy"><strong>${premiumPreviewCopy.month}</strong><small data-premium-plan-period="month">3,99 € ${premiumPreviewCopy.monthPeriod}</small></span><b data-premium-price="month">3,99 €<small>${premiumPreviewCopy.monthPeriod}</small></b>
            </button>
            <button class="premium-preview-plan is-selected" type="button" data-premium-plan="annual" role="radio" aria-checked="true">
              <span class="premium-preview-plan-badge">${premiumPreviewCopy.bestOption}</span>
              <span class="premium-preview-radio"></span><span class="premium-preview-plan-copy"><strong data-premium-plan-label="annual">${premiumPreviewCopy.annual}</strong><small data-premium-plan-save="annual">${premiumPreviewCopy.save}</small></span><b data-premium-price="annual">19,99 €<small data-premium-plan-period="annual">${premiumPreviewCopy.annualPeriod}</small></b>
            </button>
          </div>
          <div class="premium-preview-secure"><ion-icon name="lock-closed-outline"></ion-icon> ${premiumPreviewCopy.secure} <span>•</span> ${premiumPreviewCopy.cancel}</div>
          <button class="premium-preview-cta" type="button" id="diag-premium-preview-cta"><img class="premium-preview-crown" src="assets/icons/premium-crown.png" alt=""> ${premiumPreviewCopy.continue}</button>
          <div class="premium-preview-links">
            <button type="button" id="diag-premium-restore-purchases">${premiumPreviewCopy.restore}</button>
            <span>•</span>
            <button type="button" data-premium-url="${premiumPreviewTermsUrl}">${premiumPreviewCopy.terms}</button>
            <span>•</span>
            <button type="button" data-premium-url="${premiumPreviewPrivacyUrl}">${premiumPreviewCopy.privacy}</button>
          </div>
        </section>
      </div>
    `;

    /*
    this.innerHTML = `
      <ion-header>
        <ion-toolbar>
          <ion-title>Diagnósticos</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content fullscreen>
        <div class="page-shell">
          <p>Diagnósticos en construcción.</p>
        </div>
      </ion-content>
    `;
    */

    resolveVersionsAsync(plugins, this);
    const debugToggle = this.querySelector('#diag-debug-toggle');
    if (debugToggle) {
      const applyDebug = (enabled) => {
        if (typeof window.setSpeakDebug === 'function') {
          window.setSpeakDebug(enabled);
          return;
        }
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.speakDebug = !!enabled;
        try {
          if (enabled) {
            localStorage.setItem('appv5:speak-debug', '1');
          } else {
            localStorage.removeItem('appv5:speak-debug');
          }
        } catch (err) {
          console.error('[diag] error guardando debug', err);
        }
        window.dispatchEvent(new CustomEvent('app:speak-debug', { detail: !!enabled }));
      };

      debugToggle.checked = !!(window.r34lp0w3r && window.r34lp0w3r.speakDebug);
      debugToggle.addEventListener('ionChange', (event) => {
        const checked = event && event.detail ? event.detail.checked : debugToggle.checked;
        applyDebug(checked);
      });
    }

    const titlebarToggle = this.querySelector('#diag-titlebar-toggle');
    const titlebarSub = this.querySelector('#diag-titlebar-sub');
    const notificationsToggle = this.querySelector('#diag-notifications-toggle');
    const notificationsSub = this.querySelector('#diag-notifications-sub');
    const fontFamilySelect = this.querySelector('#diag-font-family-select');
    const fontSfProSub = this.querySelector('#diag-font-sf-pro-sub');
    const unlockBannerEl = this.querySelector('#diag-unlock-banner');
    const pushFcmEl = this.querySelector('#diag-push-fcm-token');
    const pushApnsEl = this.querySelector('#diag-push-apns-token');
    const pushStateEl = this.querySelector('#diag-push-state');
    const readPushState = () => {
      const runtime =
        window.r34lp0w3r && window.r34lp0w3r.pushTokens && typeof window.r34lp0w3r.pushTokens === 'object'
          ? window.r34lp0w3r.pushTokens
          : {};
      return {
        fcm: String(runtime.fcm || window.__fcmToken || '').trim(),
        apns: String(runtime.apns || window.__APNsToken || '').trim(),
        lastSource: String(runtime.lastSource || '').trim(),
        lastPlatform: String(runtime.lastPlatform || '').trim(),
        lastType: String(runtime.lastType || '').trim(),
        updatedAt: String(runtime.updatedAt || '').trim()
      };
    };
    const syncPushState = () => {
      const state = readPushState();
      if (pushFcmEl) pushFcmEl.textContent = state.fcm || 'n/a';
      if (pushApnsEl) pushApnsEl.textContent = state.apns || 'n/a';
      if (pushStateEl) {
        const meta = [state.lastType, state.lastPlatform, state.lastSource].filter(Boolean).join(' · ');
        pushStateEl.textContent = meta
          ? `Último token: ${meta}${state.updatedAt ? ` · ${state.updatedAt}` : ''}`
          : 'Esperando token...';
      }
    };
    const syncUnlockBanner = () => {
      if (!unlockBannerEl) return;
      const state = readDiagnosticsUnlockState();
      const status = formatDiagnosticsUnlockStatus(state);
      unlockBannerEl.textContent = status.text;
      unlockBannerEl.dataset.tone = status.tone;
    };
    this._pushTokenHandler = () => syncPushState();
    window.addEventListener('app:push-token-change', this._pushTokenHandler);
    syncPushState();
    syncUnlockBanner();
    this._diagUnlockTimer = setInterval(syncUnlockBanner, 1000);
    if (titlebarToggle) {
      const applyTitlebar = (enabled) => {
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.appTitlebarEnabled = !!enabled;
        setAppTitlebarEnabled(enabled);
      };

      titlebarToggle.checked = getStoredAppTitlebarEnabled();
      if (titlebarSub) {
        titlebarSub.textContent = titlebarToggle.checked
          ? 'Activa la titlebar compartida en las vistas que la usen.'
          : 'Oculta la titlebar compartida en todas las vistas.';
      }
      titlebarToggle.addEventListener('ionChange', (event) => {
        const checked = event && event.detail ? event.detail.checked : titlebarToggle.checked;
        applyTitlebar(checked);
        if (titlebarSub) {
          titlebarSub.textContent = checked
            ? 'Activa la titlebar compartida en las vistas que la usen.'
            : 'Oculta la titlebar compartida en todas las vistas.';
        }
      });
    }

    if (notificationsToggle) {
      const applyNotifications = (enabled) => {
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.appNotificationsEnabled = !!enabled;
        setAppNotificationsEnabled(enabled);
      };

      notificationsToggle.checked = getStoredAppNotificationsEnabled();
      if (notificationsSub) {
        notificationsSub.textContent = notificationsToggle.checked
          ? 'Activas: muestra el icono de notificaciones donde corresponda.'
          : 'Desactivadas: oculta el icono de notificaciones.';
      }
      notificationsToggle.addEventListener('ionChange', (event) => {
        const checked =
          event && event.detail ? event.detail.checked : notificationsToggle.checked;
        applyNotifications(checked);
        if (notificationsSub) {
          notificationsSub.textContent = checked
            ? 'Activas: muestra el icono de notificaciones donde corresponda.'
            : 'Desactivadas: oculta el icono de notificaciones.';
        }
      });
    }

    if (fontFamilySelect) {
      const updateFontSfProUi = (enabled) => {
        const normalized = normalizeAppFontSfProEnabled(enabled);
        fontFamilySelect.value = normalized ? 'sf' : 'space';
        if (fontSfProSub) {
          fontSfProSub.textContent = normalized
            ? 'SF Pro: aplica la pila tipográfica del sistema a toda la app.'
            : 'Space Grotesk: vuelve a la tipografía base actual en toda la app.';
        }
        return normalized;
      };

      const applyFontSfPro = (enabled) => {
        const normalized = normalizeAppFontSfProEnabled(enabled);
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.appFontSfProEnabled = normalized;
        try {
          localStorage.setItem(APP_FONT_SF_PRO_ENABLED_KEY, normalized ? '1' : '0');
        } catch (_err) {
          // no-op
        }
        window.dispatchEvent(
          new CustomEvent('app:font-sf-pro-change', {
            detail: { enabled: normalized }
          })
        );
        return normalized;
      };

      updateFontSfProUi(getStoredAppFontSfProEnabled());
      fontFamilySelect.addEventListener('change', () => {
        const useSfPro = fontFamilySelect.value !== 'space';
        applyFontSfPro(useSfPro);
        updateFontSfProUi(useSfPro);
      });
    }

    const formatExpiry = (value) => {
      if (!value) return 'n/a';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      return date.toISOString();
    };

    const resolveAvatarSrc = (user) => {
      if (!user) return '';
      const local = user.image_local;
      if (local && typeof local === 'string') return local;
      return user.image || '';
    };

    const setAvatarImg = (imgEl, user) => {
      if (!imgEl) return;
      const initial = resolveAvatarSrc(user);
      const remote = user && user.image ? String(user.image) : '';
      imgEl.dataset.fallback = '';
      imgEl.onerror = null;
      imgEl.onload = null;
      if (!initial) {
        imgEl.src = '';
        return;
      }
      imgEl.onerror = () => {
        if (!remote || imgEl.dataset.fallback === '1' || imgEl.src === remote) return;
        imgEl.dataset.fallback = '1';
        imgEl.src = remote;
      };
      imgEl.src = initial;
    };

    const readStoredPurchaseExpiry = () => {
      try {
        const user = window.user && typeof window.user === 'object' ? window.user : null;
        const currentUserId =
          user && user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
        const storedUserId = String(localStorage.getItem('_purchase_user_id') || '').trim();
        if (currentUserId && (!storedUserId || storedUserId !== currentUserId)) {
          return { ts: '', human: '', user_id: storedUserId || '' };
        }
        return {
          ts: localStorage.getItem('_purchase_expires') || '',
          human: localStorage.getItem('_purchase_expires_human') || '',
          user_id: storedUserId || ''
        };
      } catch (_err) {
        return { ts: '', human: '', user_id: '' };
      }
    };

    const formatIapDate = (value) => {
      if (!value) return 'n/a';
      const numeric = Number(value);
      const date = Number.isFinite(numeric) && numeric > 0 ? new Date(numeric) : new Date(value);
      if (Number.isNaN(date.getTime())) return String(value);
      const local = new Intl.DateTimeFormat('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(date);
      return `${local} (${date.toISOString()} UTC)`;
    };

    const getLastIapStoreEvent = () => {
      if (window.__lastIapStoreEvent) return window.__lastIapStoreEvent;
      return null;
    };

    const ensureIapDiagnosticsState = () => {
      if (!window.__iapDiagnosticsState || typeof window.__iapDiagnosticsState !== 'object') {
        window.__iapDiagnosticsState = {
          history: [],
          lastAction: null,
          lastBackend: null
        };
      }
      if (!Array.isArray(window.__iapDiagnosticsState.history)) {
        window.__iapDiagnosticsState.history = [];
      }
      return window.__iapDiagnosticsState;
    };

    const pushIapHistory = (entry) => {
      const state = ensureIapDiagnosticsState();
      state.history.unshift({
        at: new Date().toISOString(),
        ...(entry && typeof entry === 'object' ? entry : { type: 'unknown' })
      });
      state.history = state.history.slice(0, 20);
    };

    const setIapLastAction = (action) => {
      const state = ensureIapDiagnosticsState();
      state.lastAction = {
        at: new Date().toISOString(),
        ...(action && typeof action === 'object' ? action : { label: String(action || 'unknown') })
      };
    };

    const summarizeIapBackend = (detail, premiumResult) => {
      const eventDetail = detail && typeof detail === 'object' ? detail : {};
      const extra = eventDetail.extra && typeof eventDetail.extra === 'object' ? eventDetail.extra : {};
      const result = premiumResult && typeof premiumResult === 'object' ? premiumResult : {};
      return {
        at: eventDetail.at || new Date().toISOString(),
        event: eventDetail.type || null,
        source: extra.source || null,
        platform: eventDetail.platform || null,
        productId: eventDetail.productId || null,
        transactionId: eventDetail.transactionId || null,
        success:
          typeof extra.success === 'boolean'
            ? extra.success
            : typeof result.register_ok === 'boolean'
            ? result.register_ok
            : null,
        purchase_id: extra.purchase_id || result.purchase_id || null,
        purchase_expires:
          extra.purchase_expires !== undefined
            ? extra.purchase_expires
            : result.purchase_expires !== undefined
            ? result.purchase_expires
            : null,
        error:
          extra.error !== undefined && extra.error !== null
            ? extra.error
            : result && result.error !== undefined
            ? result.error
            : null
      };
    };

    const isOwnershipConflict = (lastBackend, lastResult) => {
      if (typeof window.isIapOwnershipConflict !== 'function') return false;
      return Boolean(
        window.isIapOwnershipConflict(lastBackend && lastBackend.error) ||
        window.isIapOwnershipConflict(lastResult && lastResult.error)
      );
    };

    const buildIapSupportDataText = (lastBackend, lastResult) => {
      if (typeof window.buildIapSupportPayload !== 'function' || typeof window.formatIapSupportPayload !== 'function') {
        return 'n/a';
      }
      const payload = window.buildIapSupportPayload({
        issue: isOwnershipConflict(lastBackend, lastResult) ? 'iap_ownership_conflict' : 'iap_support_request',
        ownership_conflict: isOwnershipConflict(lastBackend, lastResult),
        source: lastBackend && lastBackend.source ? lastBackend.source : '',
        platform: lastBackend && lastBackend.platform ? lastBackend.platform : '',
        product_id: lastBackend && lastBackend.productId ? lastBackend.productId : '',
        transaction_id: lastBackend && lastBackend.transactionId ? lastBackend.transactionId : '',
        purchase_id:
          (lastBackend && lastBackend.purchase_id) ||
          (lastResult && lastResult.purchase_id) ||
          '',
        purchase_expires:
          (lastBackend && lastBackend.purchase_expires) ||
          (lastResult && lastResult.purchase_expires) ||
          '',
        error:
          (lastBackend && lastBackend.error) ||
          (lastResult && lastResult.error) ||
          ''
      });
      return window.formatIapSupportPayload(payload);
    };

    const describeIapOperationStatus = (action) => {
      if (!action || typeof action !== 'object') return 'n/a';
      const label = action.label || 'n/a';
      const status = action.status || 'idle';
      const at = action.at ? new Date(action.at).toISOString() : '';
      return at ? `${label} · ${status} · ${at}` : `${label} · ${status}`;
    };

    const detectIapPlatform = (store, lastEvent) => {
      if (lastEvent && lastEvent.platform) return lastEvent.platform;
      const products = store && Array.isArray(store.products) ? store.products : [];
      const firstWithPlatform = products.find((product) => product && product.platform);
      return firstWithPlatform ? firstWithPlatform.platform : 'n/a';
    };

    const getLocalPurchaseId = (lastResult, localPurchase, user) => {
      const currentUserId =
        user && user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
      const localUserId =
        localPurchase && localPurchase.user_id !== undefined && localPurchase.user_id !== null
          ? String(localPurchase.user_id).trim()
          : '';
      const hasLocalEntitlement = Boolean(
        localPurchase &&
          (localPurchase.ts || localPurchase.human) &&
          (!currentUserId || (localUserId && localUserId === currentUserId))
      );
      if (!hasLocalEntitlement) return 'n/a';

      const resultUserId =
        lastResult && lastResult.user_id !== undefined && lastResult.user_id !== null
          ? String(lastResult.user_id).trim()
          : '';
      if (
        lastResult &&
        lastResult.purchase_id &&
        (!currentUserId || !resultUserId || resultUserId === currentUserId)
      ) {
        return String(lastResult.purchase_id);
      }
      if (user && user.purchase_id) return String(user.purchase_id);
      return 'n/a';
    };

    const getIapChecklistLines = (store, lastEvent, lastResult, localPurchase, user) => {
      const type = lastEvent && lastEvent.type ? String(lastEvent.type) : '';
      const extra = lastEvent && lastEvent.extra && typeof lastEvent.extra === 'object' ? lastEvent.extra : {};
      const storeReady = Boolean(store);
      const approved = ['approved', 'verify-requested', 'verified', 'android-validated', 'ios-validated', 'approved-result', 'restore-result'].includes(type);
      const sentToBackend = ['verify-requested', 'android-validated', 'ios-validated', 'approved-result', 'restore-result'].includes(type);
      const backendValidated =
        ['android-validated', 'ios-validated', 'approved-result', 'restore-result', 'verified'].includes(type) &&
        extra.success !== false;
      const premiumPersisted = Boolean(lastResult && lastResult.register_ok && (lastResult.purchase_expires || localPurchase.ts));
      const finished = type === 'verified' || (type === 'android-validated' && extra.success !== false);
      const userPremium = Boolean(user && isPremiumUser(user));
      return [
        `store ready: ${storeReady ? 'ok' : 'pendiente'}`,
        `purchase approved by store: ${approved ? 'ok' : 'pendiente'}`,
        `sent to backend: ${sentToBackend ? 'ok' : 'pendiente'}`,
        `backend validated: ${backendValidated ? 'ok' : 'pendiente'}`,
        `premium persisted locally: ${premiumPersisted ? 'ok' : 'pendiente'}`,
        `transaction finished: ${finished ? 'ok' : 'pendiente'}`,
        `user premium in memory: ${userPremium ? 'ok' : 'pendiente'}`
      ];
    };

    const describeIapHistoryEntry = (entry) => {
      const at = entry && entry.at ? new Date(entry.at).toISOString().slice(11, 19) : '--:--:--';
      const type = entry && entry.type ? entry.type : 'unknown';
      const platform = entry && entry.platform ? entry.platform : 'n/a';
      const productId = entry && entry.productId ? entry.productId : 'n/a';
      const transactionId = entry && entry.transactionId ? ` ${entry.transactionId}` : '';
      const source = entry && entry.source ? ` source=${entry.source}` : '';
      const success =
        entry && entry.success !== undefined && entry.success !== null
          ? ` success=${entry.success ? 'true' : 'false'}`
          : '';
      const message = entry && entry.message ? ` ${entry.message}` : '';
      return `${at} ${type} ${platform} ${productId}${transactionId}${source}${success}${message}`;
    };

    const safeClone = (value, maxDepth = 4, seen = new WeakSet()) => {
      if (value === null || value === undefined) return value;
      if (typeof value === 'function') return '[function]';
      if (typeof value !== 'object') return value;
      if (value instanceof Date) return value.toISOString();
      if (maxDepth <= 0) return '[max-depth]';
      if (seen.has(value)) return '[circular]';
      seen.add(value);
      if (Array.isArray(value)) {
        return value.map((item) => safeClone(item, maxDepth - 1, seen));
      }
      const out = {};
      Object.keys(value).forEach((key) => {
        if (key === 'appStoreReceipt' && typeof value[key] === 'string') {
          out[key] = `[string length=${value[key].length}]`;
        } else {
          out[key] = safeClone(value[key], maxDepth - 1, seen);
        }
      });
      return out;
    };

    const summarizeIapTransaction = (tx) => {
      if (!tx || typeof tx !== 'object') return null;
      return {
        className: tx.className || null,
        platform: tx.platform || null,
        transactionId: tx.transactionId || tx.id || null,
        state: tx.state || null,
        purchaseDate: tx.purchaseDate || null,
        isPending: tx.isPending === true,
        isAcknowledged: tx.isAcknowledged === true,
        productIds: Array.isArray(tx.products) ? tx.products.map((p) => p && p.id).filter(Boolean) : [],
        nativePurchase: safeClone(tx.nativePurchase || null, 2),
        raw: safeClone(tx, 2)
      };
    };

    const summarizeIapReceipt = (receipt) => {
      if (!receipt || typeof receipt !== 'object') return null;
      return {
        className: receipt.className || null,
        platform: receipt.platform || null,
        orderId: receipt.orderId || null,
        purchaseToken: receipt.purchaseToken || null,
        transactionCount: Array.isArray(receipt.transactions) ? receipt.transactions.length : 0,
        transactions: Array.isArray(receipt.transactions)
          ? receipt.transactions.map((tx) => summarizeIapTransaction(tx))
          : [],
        raw: safeClone(receipt, 2)
      };
    };

    const summarizeIapProductForDump = (product) => {
      if (!product || typeof product !== 'object') return null;
      return {
        id: product.id || null,
        title: product.title || null,
        description: product.description || null,
        platform: product.platform || null,
        type: product.type || null,
        state: product.state || null,
        owned: product.owned === true,
        canPurchase: product.canPurchase === true,
        valid: product.valid === true,
        pricing: safeClone(product.pricing || null, 2),
        offers: safeClone(product.offers || [], 3),
        transactions: Array.isArray(product.transactions)
          ? product.transactions.map((tx) => summarizeIapTransaction(tx))
          : [],
        raw: safeClone(product, 2)
      };
    };

    const buildIapStoreDump = () => {
      const store = window.CdvPurchase && window.CdvPurchase.store ? window.CdvPurchase.store : null;
      const products = store && Array.isArray(store.products) ? store.products : [];
      const localReceipts = store && Array.isArray(store.localReceipts) ? store.localReceipts : [];
      const verifiedReceipts = store && Array.isArray(store.verifiedReceipts) ? store.verifiedReceipts : [];
      return {
        exportedAt: new Date().toISOString(),
        userId:
          window.user && window.user.id !== undefined && window.user.id !== null
            ? String(window.user.id)
            : window.user_id || null,
        pluginAvailable: Boolean(window.CdvPurchase),
        storeAvailable: Boolean(store),
        storeKeys: store ? Object.keys(store).sort() : [],
        products: products.map((product) => summarizeIapProductForDump(product)),
        localReceipts: localReceipts.map((receipt) => summarizeIapReceipt(receipt)),
        verifiedReceipts: verifiedReceipts.map((receipt) => summarizeIapReceipt(receipt)),
        lastEvent: getLastIapStoreEvent(),
        lastResult:
          typeof window.getLastIapPremiumResult === 'function'
            ? window.getLastIapPremiumResult()
            : window.__lastGotPremiumResult || null
      };
    };

    const buildIapExportPayload = () => {
      const state = ensureIapDiagnosticsState();
      const user = window.user && typeof window.user === 'object' ? window.user : null;
      const lastResult =
        typeof window.getLastIapPremiumResult === 'function'
          ? window.getLastIapPremiumResult()
          : window.__lastGotPremiumResult || null;
      return {
        exportedAt: new Date().toISOString(),
        userId: user && user.id ? user.id : null,
        userPremium: Boolean(user && isPremiumUser(user)),
        userExpires: user ? user.expires_date || user.expiresDate || null : null,
        localPurchase: readStoredPurchaseExpiry(),
        lastEvent: getLastIapStoreEvent(),
        lastResult: lastResult,
        lastAction: state.lastAction || null,
        lastBackend: state.lastBackend || null,
        timeline: state.history || [],
        storeDump: buildIapStoreDump()
      };
    };

    const isPremiumUser = (user) => {
      if (!user || typeof user !== 'object') return false;
      const expiresRaw = user.expires_date || user.expiresDate || '';
      if (!expiresRaw) return false;
      const expires = new Date(expiresRaw);
      if (Number.isNaN(expires.getTime())) return false;
      return expires.getTime() > Date.now();
    };

    const getIapStoreProducts = () => {
      const products =
        window.CdvPurchase && window.CdvPurchase.store ? window.CdvPurchase.store.products : [];
      return Array.isArray(products) ? products : [];
    };

    const describeIapProduct = (product) => {
      if (!product || typeof product !== 'object') return 'Producto inválido';
      const offer = Array.isArray(product.offers) && product.offers.length ? product.offers[0] : null;
      const pricing =
        offer && Array.isArray(offer.pricingPhases) && offer.pricingPhases.length
          ? offer.pricingPhases[0]
          : null;
      const bits = [
        product.platform || 'platform?',
        product.type || 'type?',
        product.owned ? 'owned' : 'not owned',
        product.canPurchase ? 'can buy' : 'no buy'
      ];
      if (pricing && pricing.price) {
        bits.push(String(pricing.price));
      } else if (product.pricing && product.pricing.price) {
        bits.push(String(product.pricing.price));
      }
      return bits.join(' · ');
    };

    const renderIapProducts = () => {
      if (!iapProductsEl) return;
      const products = getIapStoreProducts();
      iapProductsEl.innerHTML = '';
      if (!products.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'diag-usage-empty';
        emptyEl.textContent = 'No hay productos registrados o el store todavía no está listo.';
        iapProductsEl.appendChild(emptyEl);
        return;
      }

      products.forEach((product) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'diag-usage-row';
        itemEl.classList.add('diag-iap-product-row');

        const titleEl = document.createElement('div');
        titleEl.className = 'diag-usage-day';
        titleEl.classList.add('diag-iap-product-title');
        titleEl.textContent = product.title || product.id || 'Producto';

        const metaEl = document.createElement('div');
        metaEl.className = 'diag-usage-meta';
        metaEl.classList.add('diag-iap-product-meta');
        metaEl.textContent = `${product.id || 'sin-id'} · ${describeIapProduct(product)}`;

        itemEl.appendChild(titleEl);
        itemEl.appendChild(metaEl);

        if (product.canPurchase && typeof window.IAPbuyProduct === 'function') {
          const actionsEl = document.createElement('div');
          actionsEl.className = 'diag-actions';
          actionsEl.classList.add('diag-iap-product-actions');
          const buyBtn = document.createElement('ion-button');
          buyBtn.setAttribute('size', 'small');
          buyBtn.setAttribute('fill', 'outline');
          buyBtn.textContent = 'Comprar';
          buyBtn.addEventListener('click', () => {
            try {
              setIapLastAction({
                label: `buy ${product.id}`,
                status: 'running',
                type: 'manual-buy'
              });
              window.IAPbuyProduct(product.id);
              if (iapStatusEl) iapStatusEl.textContent = `Compra iniciada para ${product.id}`;
            } catch (err) {
              setIapLastAction({
                label: `buy ${product.id}`,
                status: 'failed',
                type: 'manual-buy'
              });
              if (iapStatusEl) {
                iapStatusEl.textContent = `Error comprando ${product.id}: ${err.message || String(err)}`;
              }
            }
            setTimeout(() => {
              renderIapState();
            }, 1200);
          });
          actionsEl.appendChild(buyBtn);
          itemEl.appendChild(actionsEl);
        }

        iapProductsEl.appendChild(itemEl);
      });
    };

    const renderIapState = () => {
      const pluginOk = Boolean(window.CdvPurchase);
      const store = pluginOk ? window.CdvPurchase.store : null;
      const user = window.user && typeof window.user === 'object' ? window.user : null;
      const localPurchase = readStoredPurchaseExpiry();
      const lastEvent = getLastIapStoreEvent();
      const iapDiagState = ensureIapDiagnosticsState();
      const lastResult =
        typeof window.getLastIapPremiumResult === 'function'
          ? window.getLastIapPremiumResult()
          : window.__lastGotPremiumResult || null;
      const ownershipConflict = isOwnershipConflict(iapDiagState.lastBackend, lastResult);
      const supportDataText = buildIapSupportDataText(iapDiagState.lastBackend, lastResult);

      if (iapLastActionEl) {
        iapLastActionEl.textContent = describeIapOperationStatus(iapDiagState.lastAction);
      }
      if (iapPlatformEl) {
        iapPlatformEl.textContent = detectIapPlatform(store, lastEvent);
      }
      if (iapUserIdEl) {
        iapUserIdEl.textContent = user && user.id ? String(user.id) : (window.user_id ? String(window.user_id) : 'n/a');
      }
      if (iapPluginEl) {
        iapPluginEl.textContent = pluginOk ? 'CdvPurchase cargado' : 'CdvPurchase no disponible';
      }
      if (iapStoreEl) {
        const productCount = store && Array.isArray(store.products) ? store.products.length : 0;
        iapStoreEl.textContent = store ? `${productCount} productos detectados` : 'store no disponible';
      }
      if (iapUserPremiumEl) {
        iapUserPremiumEl.textContent = user ? (isPremiumUser(user) ? 'sí' : 'no') : 'sin usuario';
      }
      if (iapUserExpiryEl) {
        iapUserExpiryEl.textContent = user ? formatIapDate(user.expires_date || user.expiresDate || '') : 'n/a';
      }
      if (iapLocalExpiryEl) {
        iapLocalExpiryEl.textContent = formatIapDate(localPurchase.human || localPurchase.ts);
      }
      if (iapLocalIdEl) {
        iapLocalIdEl.textContent = getLocalPurchaseId(lastResult, localPurchase, user);
      }
      if (iapLastEventEl) {
        iapLastEventEl.textContent = formatJson(lastEvent || {});
      }
      if (iapLastResultEl) {
        iapLastResultEl.textContent = formatJson(lastResult || {});
      }
      if (iapLastBackendEl) {
        iapLastBackendEl.textContent = formatJson(iapDiagState.lastBackend || {});
      }
      if (iapSupportDataEl) {
        iapSupportDataEl.textContent = supportDataText || 'n/a';
      }
      if (iapStatusEl) {
        if (!pluginOk) {
          iapStatusEl.textContent = 'Plugin IAP no disponible en este entorno.';
        } else if (!store) {
          iapStatusEl.textContent = 'CdvPurchase existe pero no expone store.';
        } else if (ownershipConflict) {
          iapStatusEl.textContent = 'Conflicto detectado: la compra parece vinculada a otra cuenta. Copia los datos de soporte o envía el mail.';
        } else {
          iapStatusEl.textContent = 'Store IAP accesible.';
        }
      }

      if (iapChecklistEl) {
        iapChecklistEl.innerHTML = '';
        getIapChecklistLines(store, lastEvent, lastResult, localPurchase, user).forEach((line) => {
          const row = document.createElement('div');
          row.className = 'diag-usage-row';
          const title = document.createElement('div');
          title.className = 'diag-usage-day';
          title.textContent = line;
          row.appendChild(title);
          iapChecklistEl.appendChild(row);
        });
      }
      if (iapTimelineEl) {
        iapTimelineEl.innerHTML = '';
        if (!iapDiagState.history.length) {
          const emptyEl = document.createElement('div');
          emptyEl.className = 'diag-usage-empty';
          emptyEl.textContent = 'Todavía no hay eventos IAP en esta sesión.';
          iapTimelineEl.appendChild(emptyEl);
        } else {
          iapDiagState.history.forEach((entry) => {
            const row = document.createElement('div');
            row.className = 'diag-usage-row';
            const title = document.createElement('div');
            title.className = 'diag-usage-day';
            title.textContent = describeIapHistoryEntry(entry);
            row.appendChild(title);
            iapTimelineEl.appendChild(row);
          });
        }
      }

      renderIapProducts();
    };

    const updateUserPanel = (user) => {
      const panel = this.querySelector('#diag-user');
      if (!panel) return;
      const loginBtn = this.querySelector('#diag-login');
      const logoutBtn = this.querySelector('#diag-logout');
      if (user) {
        const idEl = this.querySelector('#diag-user-id');
        const nameEl = this.querySelector('#diag-user-name');
        const avatarEl = this.querySelector('#diag-user-avatar');
        const avatarImgEl = this.querySelector('#diag-user-avatar-img');
        const chatExpiryEl = this.querySelector('#diag-user-chat-expiry');
        if (avatarEl) avatarEl.textContent = user.avatar || 'n/a';
        if (idEl) idEl.textContent = user.id || 'n/a';
        if (nameEl) nameEl.textContent = user.name || 'n/a';
        const avatarSrc = resolveAvatarSrc(user);
        if (avatarEl) avatarEl.textContent = avatarSrc || 'n/a';
        setAvatarImg(avatarImgEl, user);
        if (chatExpiryEl) {
          chatExpiryEl.textContent = formatExpiry(user.expires_date);
        }
        panel.style.display = 'block';
        if (loginBtn) loginBtn.disabled = true;
        if (logoutBtn) logoutBtn.style.display = '';
      } else {
        panel.style.display = 'none';
        if (loginBtn) loginBtn.disabled = false;
        if (logoutBtn) logoutBtn.style.display = 'none';
      }
    };

    updateUserPanel(window.user);
    this._userHandler = (event) => {
      updateUserPanel(event.detail);
      renderIapState();
      updateTalkPanels();
      refreshUserUsage();
      refreshTtsUserUsage();
      refreshPronUserUsage();
      TAB_VISIBILITY_ORDER.forEach((tab) => {
        updateTabVisibilityUi(tab, getStoredTabVisibility(tab));
      });
    };
    window.addEventListener('app:user-change', this._userHandler);
    this._iapHandler = () => {
      renderIapState();
    };
    window.addEventListener('app:iap-premium-change', this._iapHandler);
    this._iapStoreEventHandler = (event) => {
      const detail = event && event.detail && typeof event.detail === 'object' ? event.detail : {};
      const extra = detail.extra && typeof detail.extra === 'object' ? detail.extra : {};
      pushIapHistory({
        at: detail.at,
        type: detail.type,
        platform: detail.platform,
        productId: detail.productId,
        transactionId: detail.transactionId,
        message: detail.message || null,
        source: extra.source || null,
        success: extra.success
      });
      if (['approved', 'verify-requested', 'verified', 'approved-result', 'restore-requested', 'restore-call-result', 'restore-result', 'refresh-requested', 'refresh-call-result', 'android-validated', 'ios-validated', 'error'].includes(detail.type)) {
        setIapLastAction({
          label:
            detail.type === 'restore-result'
              || detail.type === 'restore-requested'
              || detail.type === 'restore-call-result'
              ? 'restore purchases'
              : detail.type === 'refresh-requested' || detail.type === 'refresh-call-result'
              ? 'refresh store'
              : detail.type === 'approved' || detail.type === 'approved-result'
              ? `buy ${detail.productId || ''}`.trim()
              : detail.type,
          status:
            detail.type === 'error' || extra.success === false
              ? 'failed'
              : ['approved', 'verify-requested', 'restore-requested', 'refresh-requested'].includes(detail.type)
              ? 'running'
              : ['verified', 'approved-result', 'restore-call-result', 'restore-result', 'refresh-call-result', 'android-validated', 'ios-validated'].includes(detail.type)
              ? 'success'
              : 'idle',
          type: detail.type
        });
      }
      if (['approved-result', 'restore-result', 'android-validated', 'ios-validated'].includes(detail.type)) {
        const lastResult =
          typeof window.getLastIapPremiumResult === 'function'
            ? window.getLastIapPremiumResult()
            : window.__lastGotPremiumResult || null;
        ensureIapDiagnosticsState().lastBackend = summarizeIapBackend(detail, lastResult);
      }
      renderIapState();
    };
    window.addEventListener('app:iap-store-event', this._iapStoreEventHandler);

    const wordsEl = this.querySelector('#diag-speak-words');
    const phraseEl = this.querySelector('#diag-speak-phrase');
    const rewardsEl = this.querySelector('#diag-speak-rewards');
    const badgesEl = this.querySelector('#diag-speak-badges');
    const badgesPickerEl = this.querySelector('#diag-badges-picker');
    const badgesSubEl = this.querySelector('#diag-badges-sub');
    const talkCatEl = this.querySelector('#diag-talk-catbot');
    const talkBotEl = this.querySelector('#diag-talk-chatbot');
    const usageStatusEl = this.querySelector('#diag-usage-status');
    const usageLimitInputEl = this.querySelector('#diag-usage-limit-input');
    const usageLimitStatusEl = this.querySelector('#diag-usage-limit-status');
    const usageLimitSaveBtn = this.querySelector('#diag-usage-limit-save');
    const usageLimitClearBtn = this.querySelector('#diag-usage-limit-clear');
    const usageTotalsEl = this.querySelector('#diag-usage-totals');
    const usageListEl = this.querySelector('#diag-usage-list');
    const ttsUsageStatusEl = this.querySelector('#diag-tts-usage-status');
    const ttsUsageLimitInputEl = this.querySelector('#diag-tts-usage-limit-input');
    const ttsUsageLimitStatusEl = this.querySelector('#diag-tts-usage-limit-status');
    const ttsUsageLimitSaveBtn = this.querySelector('#diag-tts-usage-limit-save');
    const ttsUsageLimitClearBtn = this.querySelector('#diag-tts-usage-limit-clear');
    const ttsUsageTotalsEl = this.querySelector('#diag-tts-usage-totals');
    const ttsUsageListEl = this.querySelector('#diag-tts-usage-list');
    const pronUsageStatusEl = this.querySelector('#diag-pron-usage-status');
    const pronUsageLimitInputEl = this.querySelector('#diag-pron-usage-limit-input');
    const pronUsageLimitStatusEl = this.querySelector('#diag-pron-usage-limit-status');
    const pronUsageLimitSaveBtn = this.querySelector('#diag-pron-usage-limit-save');
    const pronUsageLimitClearBtn = this.querySelector('#diag-pron-usage-limit-clear');
    const pronUsageTotalsEl = this.querySelector('#diag-pron-usage-totals');
    const pronUsageListEl = this.querySelector('#diag-pron-usage-list');
    const iapStatusEl = this.querySelector('#diag-iap-status');
    const iapLastActionEl = this.querySelector('#diag-iap-last-action');
    const iapPlatformEl = this.querySelector('#diag-iap-platform');
    const iapUserIdEl = this.querySelector('#diag-iap-user-id');
    const iapPluginEl = this.querySelector('#diag-iap-plugin');
    const iapStoreEl = this.querySelector('#diag-iap-store');
    const iapUserPremiumEl = this.querySelector('#diag-iap-user-premium');
    const iapUserExpiryEl = this.querySelector('#diag-iap-user-expiry');
    const iapLocalExpiryEl = this.querySelector('#diag-iap-local-expiry');
    const iapLocalIdEl = this.querySelector('#diag-iap-local-id');
    const iapChecklistEl = this.querySelector('#diag-iap-checklist');
    const iapLastEventEl = this.querySelector('#diag-iap-last-event');
    const iapLastResultEl = this.querySelector('#diag-iap-last-result');
    const iapLastBackendEl = this.querySelector('#diag-iap-last-backend');
    const iapSupportDataEl = this.querySelector('#diag-iap-support-data');
    const iapTimelineEl = this.querySelector('#diag-iap-timeline');
    const iapProductsEl = this.querySelector('#diag-iap-products');
    const ttsInputEl = this.querySelector('#diag-tts-input');
    const ttsPlayBtn = this.querySelector('#diag-tts-play');
    const ttsStatusEl = this.querySelector('#diag-tts-status');
    const languageInputEl = this.querySelector('#diag-language-input');
    const languageDetectBtn = this.querySelector('#diag-language-detect');
    const languageStatusEl = this.querySelector('#diag-language-status');
    const languageOutputEl = this.querySelector('#diag-language-output');
    const translationCapabilitiesRefreshBtn = this.querySelector('#diag-translation-capabilities-refresh');
    const translationCapabilitiesStatusEl = this.querySelector('#diag-translation-capabilities-status');
    const translationCapabilitiesOutputEl = this.querySelector('#diag-translation-capabilities-output');
    const nativeTranslationInputEl = this.querySelector('#diag-native-translation-input');
    const nativeTranslationStatusBtn = this.querySelector('#diag-native-translation-status');
    const nativeTranslationRunBtn = this.querySelector('#diag-native-translation-run');
    const nativeTranslationStatusEl = this.querySelector('#diag-native-translation-status-text');
    const nativeTranslationOutputEl = this.querySelector('#diag-native-translation-output');
    const chromeTranslationInputEl = this.querySelector('#diag-chrome-translation-input');
    const chromeTranslationStatusBtn = this.querySelector('#diag-chrome-translation-status');
    const chromeTranslationRunBtn = this.querySelector('#diag-chrome-translation-run');
    const chromeTranslationStatusEl = this.querySelector('#diag-chrome-translation-status-text');
    const chromeTranslationOutputEl = this.querySelector('#diag-chrome-translation-output');
    const moderationInputEl = this.querySelector('#diag-openai-moderation-input');
    const moderationRunBtn = this.querySelector('#diag-openai-moderation-run');
    const moderationStatusEl = this.querySelector('#diag-openai-moderation-status');
    const moderationSummaryEl = this.querySelector('#diag-openai-moderation-summary');
    const moderationOutputEl = this.querySelector('#diag-openai-moderation-output');
    const sfxGreenBtn = this.querySelector('#diag-sfx-green');
    const sfxYellowBtn = this.querySelector('#diag-sfx-yellow');
    const sfxRedBtn = this.querySelector('#diag-sfx-red');
    const sfxNotificationBtn = this.querySelector('#diag-sfx-notification');
    const sfxStatusEl = this.querySelector('#diag-sfx-status');
    const statusbarPresetEl = this.querySelector('#diag-statusbar-preset');
    const statusbarPresetSubEl = this.querySelector('#diag-statusbar-preset-sub');
    const systemBottomInsetDebugToggleEl = this.querySelector('#diag-system-bottom-inset-debug-toggle');
    const systemBottomInsetDebugSubEl = this.querySelector('#diag-system-bottom-inset-debug-sub');
    const displayZoomCompensationToggleEl = this.querySelector('#diag-display-zoom-compensation-toggle');
    const displayZoomCompensationSubEl = this.querySelector('#diag-display-zoom-compensation-sub');
    const displayZoomCompensationOutputEl = this.querySelector('#diag-display-zoom-compensation-output');
    const displayZoomCompensationFactorEl = this.querySelector('#diag-display-zoom-compensation-factor');
    const displayZoomCompensationFactorLabelEl = this.querySelector('#diag-display-zoom-compensation-factor-label');
    const freeRideAudioModeEl = this.querySelector('#diag-free-ride-audio-mode');
    const freeRideAudioSubEl = this.querySelector('#diag-free-ride-audio-sub');
    const freeRideAdvancedToggleEl = this.querySelector('#diag-free-ride-advanced-toggle');
    const freeRideAdvancedSubEl = this.querySelector('#diag-free-ride-advanced-sub');
    const freeRideWordTapAudioToggleEl = this.querySelector('#diag-free-ride-word-tap-audio-toggle');
    const freeRideWordTapAudioSubEl = this.querySelector('#diag-free-ride-word-tap-audio-sub');
    const freeRideCardPaddedToggleEl = this.querySelector('#diag-free-ride-card-padded-toggle');
    const freeRideCardPaddedSubEl = this.querySelector('#diag-free-ride-card-padded-sub');
    const freeRideHeaderColorEl = this.querySelector('#diag-free-ride-header-color');
    const freeRideHeaderColorSubEl = this.querySelector('#diag-free-ride-header-color-sub');
    const referenceToolsToggleEl = this.querySelector('#diag-reference-tools-toggle');
    const referenceToolsSubEl = this.querySelector('#diag-reference-tools-sub');
    const speakSessionPercentagesToggleEl = this.querySelector('#diag-speak-session-percentages-toggle');
    const speakSessionPercentagesSubEl = this.querySelector('#diag-speak-session-percentages-sub');
    const speakPronunciationAvatarModeEl = this.querySelector('#diag-speak-pronunciation-avatar-mode');
    const speakPronunciationAvatarSubEl = this.querySelector('#diag-speak-pronunciation-avatar-sub');
    const recordingStopDelayEl = this.querySelector('#diag-recording-stop-delay');
    const recordingStopDelayLabelEl = this.querySelector('#diag-recording-stop-delay-label');
    const tabVisibilityToggleEls = Object.fromEntries(
      TAB_VISIBILITY_ORDER.map((tab) => [tab, this.querySelector(`#diag-tab-${tab}-toggle`)])
    );
    const tabVisibilitySubEls = Object.fromEntries(
      TAB_VISIBILITY_ORDER.map((tab) => [tab, this.querySelector(`#diag-tab-${tab}-sub`)])
    );
    const chatCommunityToggleEl = this.querySelector('#diag-chat-community-toggle');
    const chatCommunitySubEl = this.querySelector('#diag-chat-community-sub');
    const chatChatbotToggleEl = this.querySelector('#diag-chat-chatbot-toggle');
    const chatChatbotSubEl = this.querySelector('#diag-chat-chatbot-sub');
    const trainingRoadmapToggleEl = this.querySelector('#diag-training-roadmap-toggle');
    const trainingRoadmapMarkerSizeEl = this.querySelector('#diag-training-roadmap-marker-size');
    const trainingRoadmapSpacingEl = this.querySelector('#diag-training-roadmap-spacing');
    const pronAdvancedUsageSectionEl = this.querySelector('#diag-pron-advanced-usage-section');
    const notifyListEl = this.querySelector('#diag-notify-list');
    const notifyEmptyEl = this.querySelector('#diag-notify-empty');
    const contentSourceEl = this.querySelector('#diag-content-source');
    const TALK_STORAGE_PREFIX = 'appv5:talk-timelines:';
    let usageRequestSeq = 0;
    let ttsUsageRequestSeq = 0;
    let pronUsageRequestSeq = 0;
    let ttsUtter = null;
    let ttsPlaying = false;
    let lastDisplayZoomCompensationInfo = null;
    let displayZoomCompensationApplySeq = 0;

    const getStatusBarPlugin = () => window.Capacitor?.Plugins?.StatusBar || null;

    const updateStatusbarPresetUi = (preset, message = '') => {
      const normalized = normalizeStatusbarPreset(preset);
      if (statusbarPresetEl) {
        statusbarPresetEl.value = normalized;
        statusbarPresetEl.disabled = false;
      }
      if (statusbarPresetSubEl) {
        statusbarPresetSubEl.textContent =
          message ||
          (getStatusBarPlugin()
            ? normalized === 'dark'
              ? 'Dark: elementos oscuros en statusbar y navbar Android. No cambia el fondo.'
              : 'Clear: elementos claros en statusbar y navbar Android. No cambia el fondo.'
            : 'StatusBar plugin no disponible en este entorno.');
      }
      return normalized;
    };

    const applyStatusbarPreset = async (preset) => {
      const normalized = normalizeStatusbarPreset(preset);
      try {
        localStorage.setItem(APP_STATUSBAR_PRESET_KEY, normalized);
      } catch (_err) {
        // no-op
      }
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.appStatusbarPreset = normalized;
      window.dispatchEvent(
        new CustomEvent('app:statusbar-preset-change', {
          detail: { preset: normalized }
        })
      );
      updateStatusbarPresetUi(normalized);
      return normalized;
    };

    const measureCssHeight = (heightExpression) => {
      if (typeof document === 'undefined' || !document.body) return 0;
      const probe = document.createElement('div');
      probe.style.position = 'fixed';
      probe.style.left = '0';
      probe.style.bottom = '0';
      probe.style.width = '1px';
      probe.style.height = heightExpression;
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      document.body.appendChild(probe);
      const height = probe.getBoundingClientRect().height;
      probe.remove();
      return Number.isFinite(height) ? Math.max(0, height) : 0;
    };

    const formatInsetMetric = (value) => {
      const numeric = Number(value);
      return Number.isFinite(numeric) ? `${Math.round(numeric * 100) / 100}px` : 'n/a';
    };

    const readSystemBottomInsetMetrics = () => {
      const nativeInfo =
        window.r34lp0w3r && window.r34lp0w3r.nativeSystemInsets && typeof window.r34lp0w3r.nativeSystemInsets === 'object'
          ? window.r34lp0w3r.nativeSystemInsets
          : {};
      return {
        nativeTop: measureCssHeight('var(--app-native-top-inset, 0px)'),
        statusbarTop: measureCssHeight('var(--app-native-statusbar-height, 0px)'),
        systemTop: measureCssHeight('var(--app-system-top-inset, 0px)'),
        nativeBottom: measureCssHeight('var(--app-native-bottom-inset, 0px)'),
        envTop: measureCssHeight('env(safe-area-inset-top, 0px)'),
        envBottom: measureCssHeight('env(safe-area-inset-bottom, 0px)'),
        systemBottom: measureCssHeight('var(--app-system-bottom-inset, 0px)'),
        platform: String(nativeInfo.platform || window.Capacitor?.getPlatform?.() || 'web').trim() || 'web',
        legacy: document.body?.classList?.contains('app-android-legacy-webview') === true,
        dpr: Number(window.devicePixelRatio) || 1,
        viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`
      };
    };

    const setSystemBottomInsetDebugEnabled = (enabled) => {
      const normalized = normalizeSystemBottomInsetDebugEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.systemBottomInsetDebug = normalized;
      try {
        localStorage.setItem(SYSTEM_BOTTOM_INSET_DEBUG_KEY, normalized ? '1' : '0');
      } catch (_err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:system-bottom-inset-debug-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateSystemBottomInsetDebugUi = (enabled = getStoredSystemBottomInsetDebugEnabled()) => {
      const normalized = normalizeSystemBottomInsetDebugEnabled(enabled);
      if (systemBottomInsetDebugToggleEl) {
        systemBottomInsetDebugToggleEl.checked = normalized;
      }
      if (systemBottomInsetDebugSubEl) {
        const metrics = readSystemBottomInsetMetrics();
        systemBottomInsetDebugSubEl.textContent = `${
          normalized ? 'Activado' : 'Desactivado'
        }: rojo en reservas HTML superior/inferior${
          metrics.legacy ? '; legacy nativo amarillo/naranja' : ''
        }. Top ${formatInsetMetric(metrics.systemTop)} (status ${
          formatInsetMetric(metrics.statusbarTop)
        }, native ${formatInsetMetric(metrics.nativeTop)}, env ${
          formatInsetMetric(metrics.envTop)
        }); bottom ${formatInsetMetric(metrics.systemBottom)} (native ${
          formatInsetMetric(metrics.nativeBottom)
        }, env ${formatInsetMetric(metrics.envBottom)}); ${metrics.platform}; DPR ${Math.round(
          metrics.dpr * 100
        ) / 100}; viewport ${metrics.viewport}.`;
      }
      return normalized;
    };

    const getDisplayZoomCompensationPlugin = () => window.Capacitor?.Plugins?.P4w4Plugin || null;
    const canSetDisplayZoomCompensation = () => {
      const nativePlugin = getDisplayZoomCompensationPlugin();
      return Boolean(nativePlugin && typeof nativePlugin.setDisplayZoomCompensation === 'function');
    };

    const readDisplayZoomViewportMetrics = () => {
      const viewport = window.visualViewport || null;
      return {
        innerWidth: Number(window.innerWidth) || 0,
        innerHeight: Number(window.innerHeight) || 0,
        outerWidth: Number(window.outerWidth) || 0,
        outerHeight: Number(window.outerHeight) || 0,
        devicePixelRatio: Number(window.devicePixelRatio) || 1,
        visualViewportWidth: viewport ? Number(viewport.width) || 0 : 0,
        visualViewportHeight: viewport ? Number(viewport.height) || 0 : 0,
        visualViewportScale: viewport ? Number(viewport.scale) || 0 : 0
      };
    };

    const normalizeDisplayZoomCompensationFactor = (value) => {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) return DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR;
      return Math.min(1, Math.max(0.85, Math.round(numeric * 100) / 100));
    };

    const updateDisplayZoomCompensationFactorUi = (value) => {
      const factor = normalizeDisplayZoomCompensationFactor(value);
      if (displayZoomCompensationFactorEl) {
        displayZoomCompensationFactorEl.value = factor.toFixed(2);
      }
      if (displayZoomCompensationFactorLabelEl) {
        displayZoomCompensationFactorLabelEl.textContent = factor.toFixed(2);
      }
      return factor;
    };

    const roundDisplayZoomMetric = (value, digits = 2) => {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) return null;
      const factor = 10 ** digits;
      return Math.round(numeric * factor) / factor;
    };

    const evaluateDisplayZoomEnvironment = (info = {}, viewportMetrics = readDisplayZoomViewportMetrics()) => {
      const platform = String(info.platform || window.Capacitor?.getPlatform?.() || 'web')
        .trim()
        .toLowerCase();
      const reasons = [];
      const signals = {
        platform,
        screenWidthPoints: roundDisplayZoomMetric(info.screenWidthPoints),
        screenHeightPoints: roundDisplayZoomMetric(info.screenHeightPoints),
        innerWidth: roundDisplayZoomMetric(viewportMetrics.innerWidth),
        innerHeight: roundDisplayZoomMetric(viewportMetrics.innerHeight),
        devicePixelRatio: roundDisplayZoomMetric(viewportMetrics.devicePixelRatio),
        visualViewportScale: roundDisplayZoomMetric(viewportMetrics.visualViewportScale),
        screenScale: roundDisplayZoomMetric(info.screenScale),
        screenNativeScale: roundDisplayZoomMetric(info.screenNativeScale),
        fontScale: roundDisplayZoomMetric(info.fontScale),
        density: roundDisplayZoomMetric(info.density),
        scaledDensity: roundDisplayZoomMetric(info.scaledDensity)
      };
      let compressedVisualEnvironment = 'unknown';
      let confidence = 'low';

      const innerWidth = Number(viewportMetrics.innerWidth) || 0;
      const visualViewportScale = Number(viewportMetrics.visualViewportScale) || 0;
      const screenWidthPoints = Number(info.screenWidthPoints) || 0;

      if (visualViewportScale > 1.01) {
        compressedVisualEnvironment = 'yes';
        confidence = 'high';
        reasons.push(`visualViewport.scale=${roundDisplayZoomMetric(visualViewportScale)} (>1)`);
      }

      if (platform === 'ios' && compressedVisualEnvironment === 'unknown') {
        const screenScale = Number(info.screenScale) || 0;
        const screenNativeScale = Number(info.screenNativeScale) || 0;
        const nativeScreenWidthPx = Number(info.nativeScreenWidthPx) || 0;
        const nativePixelsPerPoint =
          screenWidthPoints > 0 && nativeScreenWidthPx > 0 ? nativeScreenWidthPx / screenWidthPoints : 0;
        const scaleDelta = screenNativeScale > 0 && screenScale > 0 ? screenNativeScale - screenScale : 0;
        const nativePerPointDelta =
          nativePixelsPerPoint > 0 && screenScale > 0 ? nativePixelsPerPoint - screenScale : 0;
        signals.nativePixelsPerPoint = roundDisplayZoomMetric(nativePixelsPerPoint);
        signals.scaleDelta = roundDisplayZoomMetric(scaleDelta);
        signals.nativePerPointDelta = roundDisplayZoomMetric(nativePerPointDelta);

        if ((scaleDelta >= 0.2 || nativePerPointDelta >= 0.2) && (screenWidthPoints <= 380 || innerWidth <= 380)) {
          compressedVisualEnvironment = 'yes';
          confidence = 'medium';
          reasons.push(
            `iOS con ancho lógico reducido (${roundDisplayZoomMetric(screenWidthPoints || innerWidth)}pt) y delta de escala ${roundDisplayZoomMetric(
              Math.max(scaleDelta, nativePerPointDelta)
            )}`
          );
        } else if (screenScale > 0 && screenNativeScale > 0 && Math.abs(scaleDelta) < 0.08 && screenWidthPoints >= 390) {
          compressedVisualEnvironment = 'no';
          confidence = 'medium';
          reasons.push(
            `iOS sin desajuste apreciable de escala (scale ${roundDisplayZoomMetric(screenScale)}, nativeScale ${roundDisplayZoomMetric(
              screenNativeScale
            )})`
          );
        }
      }

      if (platform === 'android' && compressedVisualEnvironment === 'unknown') {
        const fontScale = Number(info.fontScale) || 0;
        const density = Number(info.density) || 0;
        const scaledDensity = Number(info.scaledDensity) || 0;
        const densityRatio = density > 0 && scaledDensity > 0 ? scaledDensity / density : 0;
        signals.densityRatio = roundDisplayZoomMetric(densityRatio);

        if (fontScale >= 1.08 || densityRatio >= 1.08) {
          compressedVisualEnvironment = 'yes';
          confidence = 'high';
          reasons.push(
            `Android con escalado tipográfico ampliado (fontScale ${roundDisplayZoomMetric(fontScale)}, ratio ${roundDisplayZoomMetric(
              densityRatio
            )})`
          );
        } else if (fontScale > 0 && fontScale <= 1.02 && screenWidthPoints >= 400) {
          compressedVisualEnvironment = 'no';
          confidence = 'medium';
          reasons.push(
            `Android con fontScale normal (${roundDisplayZoomMetric(fontScale)}) y ancho lógico amplio (${roundDisplayZoomMetric(
              screenWidthPoints
            )}dp)`
          );
        }
      }

      const compensationSuggested = compressedVisualEnvironment === 'yes';
      const compensationAlreadyEnabled = Boolean(info.enabled) && Boolean(info.applied);
      const recommendation =
        compressedVisualEnvironment === 'yes'
          ? compensationAlreadyEnabled
            ? 'already-enabled'
            : 'yes'
          : compressedVisualEnvironment === 'no'
            ? 'no'
            : 'unknown';

      if (compressedVisualEnvironment === 'unknown' && reasons.length === 0) {
        reasons.push('No hay señales suficientemente fiables para afirmar que el entorno esté comprimido.');
      }

      return {
        compressedVisualEnvironment,
        confidence,
        recommendation,
        compensationSuggested,
        compensationAlreadyEnabled,
        reasons,
        signals
      };
    };

    const updateDisplayZoomCompensationUi = (info = lastDisplayZoomCompensationInfo, message = '') => {
      const nextInfo =
        info && typeof info === 'object'
          ? info
          : {
              supported: false,
              enabled: false,
              applied: false,
              factor: DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR,
              mode: 'unsupported',
              platform: window.Capacitor?.getPlatform?.() || 'web'
            };
      const viewportMetrics = readDisplayZoomViewportMetrics();
      const heuristic = evaluateDisplayZoomEnvironment(nextInfo, viewportMetrics);
      lastDisplayZoomCompensationInfo = nextInfo;
      updateDisplayZoomCompensationFactorUi(nextInfo.factor);
      const controlsAvailable = nextInfo.supported !== false && canSetDisplayZoomCompensation();
      if (displayZoomCompensationToggleEl) {
        displayZoomCompensationToggleEl.checked = Boolean(nextInfo.enabled);
        displayZoomCompensationToggleEl.disabled = !controlsAvailable;
      }
      if (displayZoomCompensationFactorEl) {
        displayZoomCompensationFactorEl.disabled = !controlsAvailable || !Boolean(nextInfo.enabled);
      }
      if (displayZoomCompensationSubEl) {
        const platform = String(nextInfo.platform || '').trim().toLowerCase();
        const mode =
          nextInfo.mode === 'pageZoom'
            ? 'iOS pageZoom'
            : nextInfo.mode === 'webScale'
              ? platform === 'android'
                ? 'Android webScale'
                : 'iOS webScale'
            : nextInfo.mode === 'textZoom'
              ? 'Android textZoom'
              : 'No soportado';
        const heuristicSummary =
          heuristic.compressedVisualEnvironment === 'yes'
            ? `Entorno comprimido: sí (${heuristic.confidence})`
            : heuristic.compressedVisualEnvironment === 'no'
              ? `Entorno comprimido: no (${heuristic.confidence})`
              : 'Entorno comprimido: desconocido';
        const recommendationSummary =
          heuristic.recommendation === 'yes'
            ? 'compensación sugerida'
            : heuristic.recommendation === 'already-enabled'
              ? 'compensación ya activa'
              : heuristic.recommendation === 'no'
                ? 'compensación no sugerida'
                : 'compensación no inferible';
        displayZoomCompensationSubEl.textContent =
          message ||
          (nextInfo.supported === false
            ? 'No disponible en este entorno.'
            : `${nextInfo.enabled ? 'Activado' : 'Desactivado'}: ${mode}; factor ${Number(
                nextInfo.factor || DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR
              ).toFixed(2)}; aplicado ${nextInfo.applied ? 'sí' : 'no'}. ${heuristicSummary}; ${recommendationSummary}.`);
      }
      if (displayZoomCompensationOutputEl) {
        displayZoomCompensationOutputEl.textContent = JSON.stringify(
          {
            ...(nextInfo || {}),
            viewport: viewportMetrics,
            heuristic
          },
          null,
          2
        );
      }
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.displayZoomCompensationHeuristic = heuristic;
      window.dispatchEvent(
        new CustomEvent('app:display-zoom-compensation-change', {
          detail: {
            ...nextInfo,
            heuristic
          }
        })
      );
      return nextInfo;
    };

    const refreshDisplayZoomCompensationInfo = async (message = '') => {
      const nativePlugin = getDisplayZoomCompensationPlugin();
      if (!nativePlugin || typeof nativePlugin.getDisplayZoomCompensationInfo !== 'function') {
        return updateDisplayZoomCompensationUi(
          {
            supported: false,
            enabled: false,
            applied: false,
            factor: DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR,
            mode: 'unsupported',
            platform: window.Capacitor?.getPlatform?.() || 'web'
          },
          message || 'Plugin nativo no disponible en este entorno.'
        );
      }
      try {
        const info = await nativePlugin.getDisplayZoomCompensationInfo();
        return updateDisplayZoomCompensationUi(info || null, message);
      } catch (err) {
        return updateDisplayZoomCompensationUi(
          {
            supported: false,
            enabled: false,
            applied: false,
            factor: DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR,
            mode: 'error',
            platform: window.Capacitor?.getPlatform?.() || 'web',
            error: err && err.message ? err.message : String(err || '')
          },
          message || 'Error leyendo el estado nativo.'
        );
      }
    };

    const applyDisplayZoomCompensationSettings = async (enabled, factor, pendingMessage = '') => {
      const nativePlugin = getDisplayZoomCompensationPlugin();
      if (!nativePlugin || typeof nativePlugin.setDisplayZoomCompensation !== 'function') {
        updateDisplayZoomCompensationUi(
          {
            supported: false,
            enabled: false,
            applied: false,
            factor: DISPLAY_ZOOM_COMPENSATION_DEFAULT_FACTOR,
            mode: 'unsupported',
            platform: window.Capacitor?.getPlatform?.() || 'web'
          },
          'Plugin nativo no disponible en este entorno.'
        );
        return;
      }
      const nextFactor = normalizeDisplayZoomCompensationFactor(factor);
      const requestId = ++displayZoomCompensationApplySeq;
      if (displayZoomCompensationToggleEl) displayZoomCompensationToggleEl.disabled = true;
      if (displayZoomCompensationFactorEl) displayZoomCompensationFactorEl.disabled = true;
      updateDisplayZoomCompensationFactorUi(nextFactor);
      if (pendingMessage) {
        updateDisplayZoomCompensationUi(
          {
            ...(lastDisplayZoomCompensationInfo || {}),
            supported: true,
            enabled: Boolean(enabled),
            factor: nextFactor,
            applied: Boolean(lastDisplayZoomCompensationInfo?.applied),
            mode: lastDisplayZoomCompensationInfo?.mode || 'webScale',
            platform: lastDisplayZoomCompensationInfo?.platform || window.Capacitor?.getPlatform?.() || 'web'
          },
          pendingMessage
        );
      }
      try {
        const info = await nativePlugin.setDisplayZoomCompensation({
          enabled: Boolean(enabled),
          factor: nextFactor
        });
        if (requestId !== displayZoomCompensationApplySeq) return;
        updateDisplayZoomCompensationUi(info || null);
      } catch (err) {
        if (requestId !== displayZoomCompensationApplySeq) return;
        updateDisplayZoomCompensationUi(
          lastDisplayZoomCompensationInfo,
          `Error aplicando compensación: ${err && err.message ? err.message : err}`
        );
      } finally {
        if (requestId === displayZoomCompensationApplySeq) {
          const controlsAvailable =
            lastDisplayZoomCompensationInfo?.supported !== false && canSetDisplayZoomCompensation();
          if (displayZoomCompensationToggleEl) displayZoomCompensationToggleEl.disabled = !controlsAvailable;
          if (displayZoomCompensationFactorEl) {
            displayZoomCompensationFactorEl.disabled =
              !controlsAvailable || !Boolean(lastDisplayZoomCompensationInfo?.enabled);
          }
          setTimeout(() => {
            refreshDisplayZoomCompensationInfo().catch(() => {});
          }, 250);
        }
      }
    };

    const setFreeRideAudioMode = (mode) => {
      const normalized = normalizeFreeRideAudioMode(mode);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.freeRideAudioMode = normalized;
      try {
        localStorage.setItem(FREE_RIDE_AUDIO_MODE_KEY, normalized);
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:free-ride-audio-mode-change', {
          detail: { mode: normalized }
        })
      );
      return normalized;
    };

    const updateFreeRideAudioModeUi = (mode) => {
      const normalized = normalizeFreeRideAudioMode(mode);
      if (freeRideAudioModeEl) {
        freeRideAudioModeEl.value = normalized;
      }
	      if (freeRideAudioSubEl) {
	        freeRideAudioSubEl.textContent =
	          normalized === FREE_RIDE_AUDIO_MODE_LOCAL
	            ? 'Local (Free ride / chatbot audio): usa TTS nativo/web; en Free ride aplica realce global mientras suena.'
	            : 'Alineado (Free ride / chatbot audio): usa backend alineado (audio + timings; en Free ride con highlighting progresivo por palabra).';
	      }
	      return normalized;
	    };

    const setFreeRideAdvancedEnabled = (enabled) => {
      const normalized = normalizeFreeRideAdvancedEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.freeRideAdvancedEnabled = normalized;
      try {
        localStorage.setItem(FREE_RIDE_ADVANCED_ENABLED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:free-ride-advanced-enabled-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateFreeRideAdvancedUi = (enabled) => {
      const normalized = normalizeFreeRideAdvancedEnabled(enabled);
      if (freeRideAdvancedToggleEl) {
        freeRideAdvancedToggleEl.checked = normalized;
      }
      if (freeRideAdvancedSubEl) {
        freeRideAdvancedSubEl.textContent = normalized
          ? 'Activado: permite usar la evaluación Advanced (Azure Speech) en Free ride y mostrar su feedback.'
          : 'Desactivado: Free ride fuerza evaluación Standard y oculta el feedback Advanced.';
      }
      if (pronAdvancedUsageSectionEl) {
        pronAdvancedUsageSectionEl.hidden = !normalized;
      }
      return normalized;
    };

    const setFreeRideWordTapAudioEnabled = (enabled) => {
      const normalized = normalizeFreeRideWordTapAudioEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.freeRideWordTapAudioEnabled = normalized;
      try {
        localStorage.setItem(FREE_RIDE_WORD_TAP_AUDIO_ENABLED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:free-ride-word-tap-audio-enabled-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateFreeRideWordTapAudioUi = (enabled) => {
      const normalized = normalizeFreeRideWordTapAudioEnabled(enabled);
      if (freeRideWordTapAudioToggleEl) {
        freeRideWordTapAudioToggleEl.checked = normalized;
      }
      if (freeRideWordTapAudioSubEl) {
        freeRideWordTapAudioSubEl.textContent = normalized
          ? 'Activado: al tocar palabras en Free ride (frase y popup) reproduce el fragmento correspondiente del audio grabado.'
          : 'Desactivado: tocar palabras solo selecciona/inspecciona, sin reproducir fragmentos.';
      }
      return normalized;
    };

    const setFreeRideCardPadded = (enabled) => {
      const normalized = normalizeFreeRideCardPadded(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.freeRideCardPadded = normalized;
      try {
        localStorage.setItem(FREE_RIDE_CARD_PADDED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:free-ride-card-padded-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateFreeRideCardPaddedUi = (enabled) => {
      const normalized = normalizeFreeRideCardPadded(enabled);
      if (freeRideCardPaddedToggleEl) {
        freeRideCardPaddedToggleEl.checked = normalized;
      }
      if (freeRideCardPaddedSubEl) {
        freeRideCardPaddedSubEl.textContent = normalized
          ? 'Activado: los content cards usan padding lateral e inferior simétrico.'
          : 'Desactivado: los content cards van a sangre, pegados a los bordes inferiores y laterales.';
      }
      return normalized;
    };

    const setFreeRideHeaderColor = (color) => {
      const normalized = FREE_RIDE_HEADER_COLOR_VALUES.includes(color) ? color : 'white';
      try {
        localStorage.setItem(FREE_RIDE_HEADER_COLOR_KEY, normalized);
      } catch (_err) {
        // no-op
      }
      window.dispatchEvent(new CustomEvent('app:free-ride-header-color-change', { detail: { color: normalized } }));
      return normalized;
    };

    const updateFreeRideHeaderColorUi = (color) => {
      const normalized = FREE_RIDE_HEADER_COLOR_VALUES.includes(color) ? color : 'white';
      if (freeRideHeaderColorEl) freeRideHeaderColorEl.value = normalized;
      if (freeRideHeaderColorSubEl) {
        freeRideHeaderColorSubEl.textContent =
          normalized === 'white' ? 'Blanco: título e iconos del header en blanco (Lab + Sessions).' :
          normalized === 'dark'  ? 'Oscuro: título e iconos del header en azul oscuro (#1a2b47) (Lab + Sessions).' :
                                   'Azul: título e iconos del header en azul (#4d7df4, igual que el bubble) (Lab + Sessions).';
      }
      return normalized;
    };

    const setReferenceToolsEnabled = (enabled) => {
      const normalized = normalizeReferenceToolsEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.referenceToolsEnabled = normalized;
      try {
        localStorage.setItem(REFERENCE_TOOLS_ENABLED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:reference-tools-enabled-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateReferenceToolsUi = (enabled) => {
      const normalized = normalizeReferenceToolsEnabled(enabled);
      if (referenceToolsToggleEl) {
        referenceToolsToggleEl.checked = normalized;
      }
      if (referenceToolsSubEl) {
        referenceToolsSubEl.textContent = normalized
          ? 'Activado: muestra el selector Cursos / Herramientas en el tab Referencia.'
          : 'Desactivado: el tab Referencia solo muestra los cursos.';
      }
      return normalized;
    };

    const setSpeakSessionPercentagesVisible = (visible) => {
      const normalized = normalizeSpeakSessionPercentagesVisible(visible);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.speakSessionPercentagesVisible = normalized;
      try {
        localStorage.setItem(SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:speak-session-percentages-visible-change', {
          detail: { visible: normalized }
        })
      );
      return normalized;
    };

    const updateSpeakSessionPercentagesUi = (visible) => {
      const normalized = normalizeSpeakSessionPercentagesVisible(visible);
      if (speakSessionPercentagesToggleEl) {
        speakSessionPercentagesToggleEl.checked = normalized;
      }
      if (speakSessionPercentagesSubEl) {
        speakSessionPercentagesSubEl.textContent = normalized
          ? 'Activado: muestra los porcentajes (%) en las pantallas de la sesión.'
          : 'Desactivado: oculta los porcentajes en la sesión; el color sigue indicando el resultado.';
      }
      return normalized;
    };

    const setRecordingStopDelayMs = (value) => {
      const normalized = normalizeRecordingStopDelayMs(value);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.recordingStopDelayMs = normalized;
      try {
        localStorage.setItem(RECORDING_STOP_DELAY_KEY, String(normalized));
      } catch (err) {
        // no-op
      }
      if (recordingStopDelayEl) recordingStopDelayEl.value = String(normalized);
      if (recordingStopDelayLabelEl) recordingStopDelayLabelEl.textContent = `${normalized}ms`;
      return normalized;
    };

    if (recordingStopDelayEl) {
      recordingStopDelayEl.addEventListener('input', () => {
        setRecordingStopDelayMs(recordingStopDelayEl.value);
      });
    }

    const setSpeakPronunciationAvatarMode = (mode) => {
      const normalized = normalizeSpeakPronunciationAvatarMode(mode);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.speakPronunciationAvatarMode = normalized;
      try {
        localStorage.setItem(SPEAK_PRONUNCIATION_AVATAR_MODE_KEY, normalized);
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:speak-pronunciation-avatar-mode-change', {
          detail: { mode: normalized }
        })
      );
      return normalized;
    };

    const updateSpeakPronunciationAvatarUi = (mode) => {
      const normalized = normalizeSpeakPronunciationAvatarMode(mode);
      if (speakPronunciationAvatarModeEl) {
        speakPronunciationAvatarModeEl.value = normalized;
      }
      if (speakPronunciationAvatarSubEl) {
        const modeInfo = SPEAK_PRONUNCIATION_AVATAR_OPTIONS.find(
          (option) => option.value === normalized
        );
        speakPronunciationAvatarSubEl.textContent = modeInfo ? modeInfo.description : '';
      }
      return normalized;
    };

    const getEnabledTabsCount = () =>
      TAB_VISIBILITY_ORDER.reduce((count, tab) => count + (getStoredTabVisibility(tab) ? 1 : 0), 0);

    const setTabVisibility = (tab, enabled) => {
      if (!TAB_VISIBILITY_KEYS[tab]) return false;
      const normalized = normalizeTabVisibilityEnabled(tab, enabled);
      const currentValue = getStoredTabVisibility(tab);
      if (!normalized && currentValue && getEnabledTabsCount() <= 1) {
        return currentValue;
      }
      window.r34lp0w3r = window.r34lp0w3r || {};
      const nextMap =
        window.r34lp0w3r.tabVisibility && typeof window.r34lp0w3r.tabVisibility === 'object'
          ? { ...window.r34lp0w3r.tabVisibility }
          : {};
      nextMap[tab] = normalized;
      window.r34lp0w3r.tabVisibility = nextMap;
      if (tab === 'reference') {
        window.r34lp0w3r.referenceTabEnabled = normalized;
      }
      try {
        localStorage.setItem(TAB_VISIBILITY_KEYS[tab], normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:tab-visibility-change', {
          detail: { tab, enabled: normalized }
        })
      );
      if (tab === 'reference') {
        window.dispatchEvent(
          new CustomEvent('app:reference-tab-enabled-change', {
            detail: { enabled: normalized }
          })
        );
      }
      return normalized;
    };

    const updateTabVisibilityUi = (tab, enabled) => {
      if (!TAB_VISIBILITY_META[tab]) return false;
      const normalized = normalizeTabVisibilityEnabled(tab, enabled);
      const toggleEl = tabVisibilityToggleEls[tab];
      const subEl = tabVisibilitySubEls[tab];
      if (toggleEl) {
        toggleEl.checked = normalized;
      }
      if (subEl) {
        subEl.textContent = normalized
          ? TAB_VISIBILITY_META[tab].enabledSub
          : TAB_VISIBILITY_META[tab].disabledSub;
      }
      return normalized;
    };

    const setChatCatbotEnabled = (enabled) => {
      const normalized = normalizeChatCatbotEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.chatCatbotEnabled = normalized;
      try {
        localStorage.setItem(CHAT_CATBOT_ENABLED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:chat-catbot-enabled-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateChatCommunityUi = (enabled) => {
      const normalized = normalizeChatCatbotEnabled(enabled);
      if (chatCommunityToggleEl) {
        chatCommunityToggleEl.checked = normalized;
      }
      if (chatCommunitySubEl) {
        chatCommunitySubEl.textContent = normalized
          ? 'Activado: muestra Catbot en el selector superior del tab Chat.'
          : 'Desactivado: oculta Catbot del selector superior del tab Chat.';
      }
      return normalized;
    };

    const setChatChatbotEnabled = (enabled) => {
      const normalized = normalizeChatChatbotEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.chatChatbotEnabled = normalized;
      try {
        localStorage.setItem(CHAT_CHATBOT_ENABLED_KEY, normalized ? '1' : '0');
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:chat-chatbot-enabled-change', {
          detail: { enabled: normalized }
        })
      );
      return normalized;
    };

    const updateChatChatbotUi = (enabled) => {
      const normalized = normalizeChatChatbotEnabled(enabled);
      if (chatChatbotToggleEl) {
        chatChatbotToggleEl.checked = normalized;
      }
      if (chatChatbotSubEl) {
        chatChatbotSubEl.textContent = normalized
          ? 'Activado: muestra Coach en el selector superior del tab Chat.'
          : 'Desactivado: oculta Coach del selector superior del tab Chat.';
      }
      return normalized;
    };

    const getTalkStorageKey = () => {
      const user = window.user;
      const userId = user && user.id !== undefined && user.id !== null ? String(user.id) : 'anon';
      return `${TALK_STORAGE_PREFIX}${userId}`;
    };

    const setSfxStatus = (text) => {
      if (!sfxStatusEl) return;
      sfxStatusEl.textContent = text || '';
    };

    const setLanguageStatus = (text) => {
      if (!languageStatusEl) return;
      languageStatusEl.textContent = text || '';
    };

    const setLanguageOutput = (value) => {
      if (!languageOutputEl) return;
      languageOutputEl.textContent = value || '';
    };

    const renderTranslationCapabilities = () => {
      const capabilities = getTranslationCapabilities();
      if (translationCapabilitiesStatusEl) {
        if (capabilities.loading) {
          translationCapabilitiesStatusEl.textContent = 'Comprobando disponibilidad real de native / Chrome AI / opus-mt...';
        } else if (capabilities.checkedAt > 0) {
          const enabled = [
            capabilities.nativeTranslateEnabled ? 'native' : '',
            capabilities.chromeTranslatorEnabled ? 'chrome' : '',
            capabilities.opusTranslatorEnabled ? 'opus' : ''
          ].filter(Boolean);
          translationCapabilitiesStatusEl.textContent = enabled.length
            ? `Lab usará: ${enabled.join(' -> ')} -> backend manual.`
            : 'No hay traducción local marcada como disponible. Lab mostraría el botón de backend.';
        } else {
          translationCapabilitiesStatusEl.textContent = 'Pendiente de comprobación.';
        }
      }
      if (translationCapabilitiesOutputEl) {
        translationCapabilitiesOutputEl.textContent = JSON.stringify(capabilities, null, 2);
      }
    };

    const setNativeTranslationStatus = (text) => {
      if (!nativeTranslationStatusEl) return;
      nativeTranslationStatusEl.textContent = text || '';
    };

    const setNativeTranslationOutput = (value) => {
      if (!nativeTranslationOutputEl) return;
      nativeTranslationOutputEl.textContent = value || '';
    };

    const setModerationStatus = (text) => {
      if (!moderationStatusEl) return;
      moderationStatusEl.textContent = text || '';
    };

    const setModerationOutput = (value) => {
      if (!moderationOutputEl) return;
      moderationOutputEl.textContent = value || '';
    };

    const setModerationSummary = (html, hidden = false) => {
      if (!moderationSummaryEl) return;
      moderationSummaryEl.hidden = Boolean(hidden);
      moderationSummaryEl.innerHTML = hidden ? '' : html || '';
    };

    const formatLanguageConfidence = (value) => {
      const confidence = Number(value);
      if (!Number.isFinite(confidence) || confidence <= 0) return '0%';
      const normalized = Math.max(0, Math.min(1, confidence));
      return `${Math.round(normalized * 100)}%`;
    };

    const formatLanguageDetectionResult = (result) => {
      const formattedResult = {
        ...(result || {}),
        confidence: formatLanguageConfidence(result && result.confidence),
        alternatives: Array.isArray(result && result.alternatives)
          ? result.alternatives.map((item) => ({
              ...(item || {}),
              confidence: formatLanguageConfidence(item && item.confidence)
            }))
          : []
      };
      try {
        return JSON.stringify(formattedResult, null, 2);
      } catch (err) {
        return String(formattedResult || '');
      }
    };

    const formatNativeTranslationResult = (result) => {
      const formattedResult = {
        ...(result || {}),
        available: result && result.available === true,
        supportedPair: result && result.supportedPair === true,
        sourceLanguage: result && (result.sourceLanguage || result.source_language || ''),
        targetLanguage: result && (result.targetLanguage || result.target_language || ''),
        sourceText: result && (result.sourceText || result.source_text || ''),
        translatedText: result && (result.translatedText || result.translated_text || ''),
        engine: result && result.engine ? result.engine : '',
        modelDownloaded: result && result.modelDownloaded === true,
        languageStatus: result && result.languageStatus ? String(result.languageStatus) : '',
        reason: result && result.reason ? String(result.reason) : ''
      };
      try {
        return JSON.stringify(formattedResult, null, 2);
      } catch (err) {
        return String(formattedResult || '');
      }
    };

    const formatDurationMs = (value) => {
      const ms = Number(value);
      if (!Number.isFinite(ms) || ms < 0) return 'n/a';
      return `${Math.round(ms)} ms`;
    };

    const formatModerationResult = (result) => {
      const moderation = result && typeof result.moderation === 'object' ? result.moderation : {};
      const formatted = {
        ...(result || {}),
        timings: {
          ...(result && result.timings ? result.timings : {}),
          total_ms: formatDurationMs(result && result.timings ? result.timings.total_ms : NaN),
          openai_ms: formatDurationMs(result && result.timings ? result.timings.openai_ms : NaN),
          client_ms: formatDurationMs(result && result.timings ? result.timings.client_ms : NaN)
        },
        moderation: {
          ...moderation,
          category_scores:
            moderation && moderation.category_scores && typeof moderation.category_scores === 'object'
              ? Object.fromEntries(
                  Object.entries(moderation.category_scores).map(([key, value]) => [
                    key,
                    formatLanguageConfidence(value)
                  ])
                )
              : {}
        }
      };
      try {
        return JSON.stringify(formatted, null, 2);
      } catch (err) {
        return String(formatted || '');
      }
    };

    const moderationCategoryLabels = {
      sexual: 'Sexual',
      'sexual/minors': 'Sexual menores',
      harassment: 'Acoso',
      'harassment/threatening': 'Acoso amenazante',
      hate: 'Odio',
      'hate/threatening': 'Odio amenazante',
      illicit: 'Ilícito',
      'illicit/violent': 'Ilícito violento',
      'self-harm': 'Autolesión',
      'self-harm/intent': 'Autolesión intención',
      'self-harm/instructions': 'Autolesión instrucciones',
      violence: 'Violencia',
      'violence/graphic': 'Violencia gráfica'
    };

    const escapeInlineHtml = (value) =>
      String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const buildModerationSummary = (result) => {
      const moderation = result && typeof result.moderation === 'object' ? result.moderation : {};
      const scores =
        moderation && moderation.category_scores && typeof moderation.category_scores === 'object'
          ? moderation.category_scores
          : {};
      const sortedScores = Object.entries(scores)
        .map(([key, value]) => ({
          key,
          label: moderationCategoryLabels[key] || key,
          score: Number(value) || 0
        }))
        .sort((a, b) => b.score - a.score);
      const topCategories = sortedScores.slice(0, 3);
      const maxScore = topCategories.length ? topCategories[0].score : 0;
      const flagged = Boolean(moderation && moderation.flagged);
      const tone = flagged ? 'bad' : maxScore >= 0.1 ? 'warn' : 'ok';
      const title = flagged ? 'Bloqueado' : maxScore >= 0.1 ? 'Revisar' : 'Limpio';
      const subtitle = flagged
        ? 'OpenAI ha marcado este contenido como potencialmente problemático.'
        : maxScore >= 0.1
          ? 'No está marcado, pero conviene revisarlo.'
          : 'No se detectan señales relevantes.';
      const badges = [
        `<span class="diag-moderation-chip free-ride-detail-badge is-${tone}">${escapeInlineHtml(title)}</span>`,
        `<span class="diag-moderation-chip">Cliente ${escapeInlineHtml(formatDurationMs(result && result.timings ? result.timings.client_ms : NaN))}</span>`,
        `<span class="diag-moderation-chip">OpenAI ${escapeInlineHtml(formatDurationMs(result && result.timings ? result.timings.openai_ms : NaN))}</span>`
      ];
      const topMarkup = topCategories.length
        ? topCategories
            .map(
              (item) => `
                <div class="diag-moderation-top-item">
                  <span class="diag-moderation-top-label">${escapeInlineHtml(item.label)}</span>
                  <span class="diag-moderation-top-score">${escapeInlineHtml(formatLanguageConfidence(item.score))}</span>
                </div>`
            )
            .join('')
        : `<div class="diag-moderation-top-empty">Sin categorías relevantes.</div>`;

      return `
        <div class="diag-moderation-summary diag-moderation-summary-${tone}">
          <div class="diag-moderation-header">
            <div>
              <div class="diag-moderation-title">${escapeInlineHtml(title)}</div>
              <div class="diag-moderation-subtitle">${escapeInlineHtml(subtitle)}</div>
            </div>
            <div class="diag-moderation-badges">${badges.join('')}</div>
          </div>
          <div class="diag-moderation-top">
            ${topMarkup}
          </div>
        </div>`;
    };

    const playSfx = async (key, label) => {
      if (typeof window.playSpeakUiSound !== 'function') {
        setSfxStatus('playSpeakUiSound no disponible en este entorno.');
        return;
      }
      setSfxStatus(`Reproduciendo ${label}...`);
      try {
        const ok = await window.playSpeakUiSound(key, {
          forceRestart: true,
          minGapMs: 0
        });
        setSfxStatus(ok ? `OK: ${label}` : `No se pudo reproducir: ${label}`);
      } catch (err) {
        setSfxStatus(`Error ${label}: ${err && err.message ? err.message : String(err)}`);
      }
    };

    const formatJson = (value) => {
      try {
        return JSON.stringify(value || {}, null, 2);
      } catch (err) {
        return '{}';
      }
    };

    const updateContentSourcePanel = () => {
      if (!contentSourceEl) return;
      const info = getTrainingDataLoadInfo && typeof getTrainingDataLoadInfo === 'function'
        ? getTrainingDataLoadInfo()
        : {};
      const routes = Array.isArray(getRoutes()) ? getRoutes() : [];
      let modulesCount = 0;
      let sessionsCount = 0;
      routes.forEach((route) => {
        const modules = route && Array.isArray(route.modules) ? route.modules : [];
        modulesCount += modules.length;
        modules.forEach((module) => {
          const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
          sessionsCount += sessions.length;
        });
      });

      const payload = {
        status: info.status || 'n/a',
        source: info.source || 'n/a',
        transport: info.transport || 'n/a',
        version: info.version || 'n/a',
        bundle_version: info.bundleVersion || 'n/a',
        cache_hit: Boolean(info.cacheHit),
        request_url: info.requestUrl || 'n/a',
        manifest_url: info.manifestUrl || 'n/a',
        loaded_at: info.loadedAt || null,
        release: info.release || null,
        counts: {
          routes: routes.length,
          modules: modulesCount,
          sessions: sessionsCount
        },
        tried_urls: Array.isArray(info.triedUrls) ? info.triedUrls : [],
        errors: Array.isArray(info.errors) ? info.errors : []
      };
      contentSourceEl.textContent = formatJson(payload);
    };

    const updateSpeakPanels = () => {
      const words = window.r34lp0w3r && window.r34lp0w3r.speakWordScores ? window.r34lp0w3r.speakWordScores : {};
      const phrase = window.r34lp0w3r && window.r34lp0w3r.speakPhraseScores ? window.r34lp0w3r.speakPhraseScores : {};
      const rewards = window.r34lp0w3r && window.r34lp0w3r.speakSessionRewards ? window.r34lp0w3r.speakSessionRewards : {};
      const badges = window.r34lp0w3r && window.r34lp0w3r.speakBadges ? window.r34lp0w3r.speakBadges : {};
      if (wordsEl) wordsEl.textContent = formatJson(words);
      if (phraseEl) phraseEl.textContent = formatJson(phrase);
      if (rewardsEl) rewardsEl.textContent = formatJson(rewards);
      if (badgesEl) badgesEl.textContent = formatJson(badges);
    };

    const getBadgeStore = () => {
      window.r34lp0w3r = window.r34lp0w3r || {};
      if (!window.r34lp0w3r.speakBadges || typeof window.r34lp0w3r.speakBadges !== 'object') {
        window.r34lp0w3r.speakBadges = {};
      }
      return window.r34lp0w3r.speakBadges;
    };

    const buildBadgeCatalog = () => {
      const routes = Array.isArray(getRoutes()) ? getRoutes() : [];
      const localeRaw = String(getAppLocale() || '').trim().toLowerCase();
      const locale = localeRaw.startsWith('es') ? 'es' : 'en';
      const trainingBadges = !routes.length
        ? Array.from({ length: 5 }, (_, idx) => ({
          id: `route:badge-${idx + 1}`,
          routeId: `badge-${idx + 1}`,
          routeTitle: `Ruta ${idx + 1}`,
          badgeIndex: idx + 1,
          image: `assets/badges/badge${idx + 1}.png`,
          title: `Badge ${idx + 1}`
        }))
        : routes.slice(0, 5).map((route, idx) => ({
        id: `route:${route.id}`,
        routeId: route.id,
        routeTitle: getLocalizedContentField(route, 'title', locale) || '',
        badgeIndex: idx + 1,
        image: `assets/badges/badge${idx + 1}.png`,
        title: `Badge ${idx + 1}`
        }));

      const referenceTitles =
        locale === 'es'
          ? {
              '4': 'Nivel básico',
              '5': 'Nivel intermedio',
              '6': 'Nivel avanzado',
              '10': 'Inglés de negocios',
              '10000': 'Vocabulario para viajar'
            }
          : {
              '4': 'Basic level',
              '5': 'Intermediate level',
              '6': 'Advanced level',
              '10': 'Business English',
              '10000': 'Travel Vocabulary'
            };
      const referenceBadgeMeta = {
        '4': { badgeIndex: 6, image: 'assets/badges/badge-basic.png', routeId: 'reference-course-basic' },
        '5': {
          badgeIndex: 7,
          image: 'assets/badges/badge-intermediate.png',
          routeId: 'reference-course-intermediate'
        },
        '6': { badgeIndex: 8, image: 'assets/badges/badge-advanced.png', routeId: 'reference-course-advanced' },
        '10': { badgeIndex: 9, image: 'assets/badges/badge-business.png', routeId: 'reference-course-business' },
        '10000': {
          badgeIndex: 10,
          image: 'assets/badges/badge-travel.png',
          routeId: 'reference-course-travel'
        }
      };
      const referenceCourses = Array.isArray(getReferenceCourses()) ? getReferenceCourses() : [];
      const referenceBadges = Object.entries(referenceBadgeMeta).map(([courseCode, meta]) => {
        const course = referenceCourses.find((item) => String(item && item.code ? item.code : '') === courseCode);
        const routeTitle =
          (course && getLocalizedMapField(course, 'display', locale)) || referenceTitles[courseCode] || '';
        return {
          id: `reference-course:${courseCode}`,
          routeId: meta.routeId,
          routeTitle,
          badgeIndex: meta.badgeIndex,
          image: meta.image,
          title: routeTitle || `Badge ${meta.badgeIndex}`
        };
      });

      return [...trainingBadges, ...referenceBadges];
    };

    let badgeCatalog = buildBadgeCatalog();

    const notifyBadgeUnlocked = (badgeId, badgeEntry) => {
      if (!badgeId || !badgeEntry) return;
      try {
        addNotification({
          type: 'reward',
          tone: 'good',
          icon: 'ribbon-outline',
          image: badgeEntry.image || '',
          title: 'Nuevo badge desbloqueado',
          text: badgeEntry.routeTitle || 'Ruta completada',
          action: {
            label: 'Ver badge',
            tab: 'tu',
            profileTab: 'prefs',
            callback: 'openSpeakBadgeFromNotification',
            badgeId,
            complete: true
          }
        });
      } catch (err) {
        // no-op
      }
    };

    const renderBadgePicker = () => {
      if (!badgesPickerEl) return;
      const badges = getBadgeStore();
      if (badgesSubEl) {
        badgesSubEl.textContent = 'Pulsa para activar/desactivar badges del usuario en esta sesión.';
      }
      badgesPickerEl.innerHTML = badgeCatalog
        .map((badge) => {
          const active = Boolean(badges[badge.id]);
          return `
            <button
              class="diag-badge-btn ${active ? 'is-active' : ''}"
              type="button"
              data-badge-id="${escapeHtml(badge.id)}"
            >
              <img src="${escapeHtml(badge.image)}" alt="${escapeHtml(badge.title)}">
              <span>${escapeHtml(badge.title)}</span>
            </button>
          `;
        })
        .join('');
    };

    const readTalkTimelines = () => {
      try {
        const raw = localStorage.getItem(getTalkStorageKey());
        if (!raw) return { catbot: [], chatbot: [] };
        const parsed = JSON.parse(raw);
        return {
          catbot: Array.isArray(parsed.catbot) ? parsed.catbot : [],
          chatbot: Array.isArray(parsed.chatbot) ? parsed.chatbot : []
        };
      } catch (err) {
        return { catbot: [], chatbot: [] };
      }
    };

    const updateTalkPanels = () => {
      const data = readTalkTimelines();
      if (talkCatEl) talkCatEl.textContent = formatJson(data.catbot);
      if (talkBotEl) talkBotEl.textContent = formatJson(data.chatbot);
    };

    const getUsageUserId = () => {
      const user = window.user;
      if (!user || user.id === undefined || user.id === null) return '';
      const value = String(user.id).trim();
      return value || '';
    };

    const toUsageNumber = (value, fallback = 0) => {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return fallback;
      if (parsed < 0) return fallback;
      return parsed;
    };

    const usageIntFmt = new Intl.NumberFormat('es-ES');
    const usageMoneyFmt = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 6,
      maximumFractionDigits: 6
    });
    const getApiBase = () => {
      const cfg = window.realtimeConfig || {};
      const direct = window.env === 'PRO' ? window.apiPRO : window.apiDEV;
      const fallback =
        typeof direct === 'string' && direct.trim()
          ? direct.trim()
          : typeof cfg.apiBase === 'string' && cfg.apiBase.trim()
            ? cfg.apiBase.trim()
            : 'https://api.curso-ingles.com';
      return fallback.replace(/\/+$/, '');
    };

    const formatUsageDate = (value) => {
      if (!value) return '';
      const date = new Date(`${value}T00:00:00Z`);
      if (Number.isNaN(date.getTime())) return String(value);
      return date.toLocaleDateString('es-ES');
    };

    const resolveUsageEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.chatbotUsageDailyEndpoint || cfg.chatbotUsageEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const emitEndpoint = cfg.emitEndpoint;
      if (typeof emitEndpoint === 'string' && emitEndpoint.trim()) {
        const trimmed = emitEndpoint.trim().replace(/\/+$/, '');
        if (trimmed.endsWith('/emit')) {
          return `${trimmed.slice(0, -5)}/chatbot/usage/daily`;
        }
      }
      return '';
    };

    const resolveUsageLimitEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.chatbotUsageLimitEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const dailyEndpoint = resolveUsageEndpoint();
      if (dailyEndpoint) {
        return dailyEndpoint.replace(/\/daily$/, '/limit');
      }
      return '';
    };

    const resolveOpenAIModerationEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.openaiModerationEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const emitEndpoint = cfg.emitEndpoint;
      if (typeof emitEndpoint === 'string' && emitEndpoint.trim()) {
        const trimmed = emitEndpoint.trim().replace(/\/+$/, '');
        if (trimmed.endsWith('/emit')) {
          return `${trimmed.slice(0, -5)}/openai/moderation`;
        }
      }
      return '';
    };

    const buildUsageHeaders = () => {
      const headers = {};
      const cfg = window.realtimeConfig || {};
      const monitor = cfg.monitorToken || '';
      const state = cfg.authToken || '';
      if (monitor) headers['x-monitor-token'] = monitor;
      if (state) headers['x-rt-token'] = state;
      return headers;
    };

    const updateUsageLimitStatus = (text) => {
      if (!usageLimitStatusEl) return;
      usageLimitStatusEl.textContent = text || '';
    };

    const renderUsageLimit = (status) => {
      if (!usageLimitInputEl) return;
      const limit = Math.max(0, Math.round(toUsageNumber(status && status.token_limit_day, 0)));
      usageLimitInputEl.value = limit > 0 ? String(limit) : '';
      const used = Math.max(0, Math.round(toUsageNumber(status && status.used_tokens_day, 0)));
      if (!limit) {
        updateUsageLimitStatus(`Sin limite diario. Usados hoy: ${usageIntFmt.format(used)} tokens.`);
        return;
      }
      const reached = Boolean(status && status.limit_reached_today);
      const remaining = Math.max(0, Math.round(toUsageNumber(status && status.remaining_tokens_day, limit - used)));
      updateUsageLimitStatus(
        reached
          ? `Limite activo: ${usageIntFmt.format(limit)} tk/dia. Alcanzado hoy (${usageIntFmt.format(used)}).`
          : `Limite activo: ${usageIntFmt.format(limit)} tk/dia. Restantes hoy: ${usageIntFmt.format(remaining)}.`
      );
    };

    const fetchUsageLimitStatus = async (userId) => {
      const endpoint = resolveUsageLimitEndpoint();
      if (!endpoint) {
        updateUsageLimitStatus('Endpoint de limite no configurado.');
        return null;
      }
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('user_id', userId);
      const response = await fetch(url.toString(), {
        headers: buildUsageHeaders()
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const saveUsageLimit = async (userId, limitTokens) => {
      const endpoint = resolveUsageLimitEndpoint();
      if (!endpoint) {
        updateUsageLimitStatus('Endpoint de limite no configurado.');
        return null;
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildUsageHeaders()
        },
        body: JSON.stringify({
          user_id: userId,
          token_limit_day: limitTokens
        })
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const renderUsageRows = (rows) => {
      if (!usageListEl) return;
      usageListEl.innerHTML = '';
      if (!Array.isArray(rows) || !rows.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'diag-usage-empty';
        emptyEl.textContent = 'Sin consumo registrado.';
        usageListEl.appendChild(emptyEl);
        return;
      }
      rows.forEach((row) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'diag-usage-row';

        const dayEl = document.createElement('div');
        dayEl.className = 'diag-usage-day';
        dayEl.textContent = formatUsageDate(row.day) || '-';

        const metaEl = document.createElement('div');
        metaEl.className = 'diag-usage-meta';
        const req = usageIntFmt.format(Math.round(toUsageNumber(row.requests, 0)));
        const tokens = usageIntFmt.format(Math.round(toUsageNumber(row.total_tokens, 0)));
        const cost = usageMoneyFmt.format(toUsageNumber(row.estimated_cost_usd, 0));
        metaEl.textContent = `${req} req · ${tokens} tk · ${cost}`;

        itemEl.appendChild(dayEl);
        itemEl.appendChild(metaEl);
        usageListEl.appendChild(itemEl);
      });
    };

    const renderUsageTotals = (totals, days) => {
      if (!usageTotalsEl) return;
      const requests = usageIntFmt.format(Math.round(toUsageNumber(totals.requests, 0)));
      const tokens = usageIntFmt.format(Math.round(toUsageNumber(totals.total_tokens, 0)));
      const cost = usageMoneyFmt.format(toUsageNumber(totals.estimated_cost_usd, 0));
      const dayLabel = `${days} día${days === 1 ? '' : 's'}`;
      usageTotalsEl.hidden = false;
      usageTotalsEl.textContent = `Total (${dayLabel}): ${requests} req · ${tokens} tk · ${cost}`;
    };

    const updateUsageStatus = (text) => {
      if (!usageStatusEl) return;
      usageStatusEl.textContent = text;
    };

    const refreshUserUsage = async () => {
      if (!usageStatusEl || !usageTotalsEl || !usageListEl) return;
      const userId = getUsageUserId();
      if (!userId) {
        usageTotalsEl.hidden = true;
        usageListEl.innerHTML = '';
        updateUsageStatus('Inicia sesión para ver consumo por usuario.');
        if (usageLimitInputEl) usageLimitInputEl.value = '';
        updateUsageLimitStatus('Inicia sesión para configurar limite diario.');
        if (usageLimitSaveBtn) usageLimitSaveBtn.disabled = true;
        if (usageLimitClearBtn) usageLimitClearBtn.disabled = true;
        return;
      }
      if (usageLimitSaveBtn) usageLimitSaveBtn.disabled = false;
      if (usageLimitClearBtn) usageLimitClearBtn.disabled = false;

      const endpoint = resolveUsageEndpoint();
      if (!endpoint) {
        usageTotalsEl.hidden = true;
        usageListEl.innerHTML = '';
        updateUsageStatus('Endpoint de usage no configurado.');
        updateUsageLimitStatus('Endpoint de usage no configurado.');
        return;
      }

      let url;
      try {
        url = new URL(endpoint, window.location.origin);
      } catch (err) {
        usageTotalsEl.hidden = true;
        usageListEl.innerHTML = '';
        updateUsageStatus('Endpoint de usage inválido.');
        return;
      }
      url.searchParams.set('user_id', userId);
      url.searchParams.set('limit', '30');

      const requestId = usageRequestSeq + 1;
      usageRequestSeq = requestId;
      updateUsageStatus('Cargando consumo...');
      updateUsageLimitStatus('Cargando limite...');

      try {
        const [response, limitPayload] = await Promise.all([
          fetch(url.toString(), {
            headers: buildUsageHeaders()
          }),
          fetchUsageLimitStatus(userId).catch((err) => ({ _error: err }))
        ]);
        if (requestId !== usageRequestSeq) return;
        if (limitPayload && !limitPayload._error) {
          renderUsageLimit(limitPayload);
        } else if (limitPayload && limitPayload._error) {
          updateUsageLimitStatus(
            `No se pudo leer limite: ${limitPayload._error.message || String(limitPayload._error)}`
          );
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = await response.json();
        if (requestId !== usageRequestSeq) return;
        if (!payload || payload.enabled === false) {
          usageTotalsEl.hidden = true;
          usageListEl.innerHTML = '';
          updateUsageStatus('Tracking de usage desactivado en servidor.');
          return;
        }
        const rows = Array.isArray(payload.rows) ? payload.rows : [];
        const totals = payload && typeof payload.totals === 'object' ? payload.totals : {};
        renderUsageTotals(totals, rows.length);
        renderUsageRows(rows);
        if (payload && payload.limit_status && typeof payload.limit_status === 'object') {
          renderUsageLimit(payload.limit_status);
        }
        if (rows.length) {
          const now = new Date().toLocaleTimeString('es-ES');
          updateUsageStatus(`Actualizado: ${now}`);
        } else {
          updateUsageStatus('Sin consumo registrado para este usuario.');
        }
      } catch (err) {
        if (requestId !== usageRequestSeq) return;
        usageTotalsEl.hidden = true;
        usageListEl.innerHTML = '';
        updateUsageStatus(`Error cargando usage: ${err.message || String(err)}`);
      }
    };

    const getUsageLimitInputValue = () => {
      if (!usageLimitInputEl) return NaN;
      const raw = String(usageLimitInputEl.value || '').trim();
      if (!raw) return 0;
      return Number(raw);
    };

    const submitUsageLimit = async (limitTokens) => {
      const userId = getUsageUserId();
      if (!userId) {
        updateUsageLimitStatus('Inicia sesión para configurar limite.');
        return;
      }
      const normalized = Number.isFinite(limitTokens) ? Math.max(0, Math.floor(limitTokens)) : NaN;
      if (!Number.isFinite(normalized)) {
        updateUsageLimitStatus('Introduce un numero valido.');
        return;
      }
      if (usageLimitSaveBtn) usageLimitSaveBtn.disabled = true;
      if (usageLimitClearBtn) usageLimitClearBtn.disabled = true;
      updateUsageLimitStatus('Guardando limite...');
      try {
        const payload = await saveUsageLimit(userId, normalized);
        if (payload && typeof payload === 'object') {
          renderUsageLimit(payload);
        }
        await refreshUserUsage();
      } catch (err) {
        updateUsageLimitStatus(`Error guardando limite: ${err.message || String(err)}`);
      } finally {
        if (usageLimitSaveBtn) usageLimitSaveBtn.disabled = false;
        if (usageLimitClearBtn) usageLimitClearBtn.disabled = false;
      }
    };

    const resolveTtsUsageEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.ttsUsageDailyEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const ttsAligned = cfg.ttsAlignedEndpoint || window.REALTIME_TTS_ALIGNED_ENDPOINT;
      if (typeof ttsAligned === 'string' && ttsAligned.trim()) {
        const trimmed = ttsAligned.trim().replace(/\/+$/, '');
        if (trimmed.endsWith('/tts/aligned')) {
          return `${getApiBase()}/realtime/tts/usage/daily`;
        }
      }
      return `${getApiBase()}/realtime/tts/usage/daily`;
    };

    const resolveTtsUsageLimitEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.ttsUsageLimitEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const dailyEndpoint = resolveTtsUsageEndpoint();
      if (dailyEndpoint) {
        return dailyEndpoint.replace(/\/daily$/, '/limit');
      }
      return `${getApiBase()}/realtime/tts/usage/limit`;
    };

    const updateTtsUsageLimitStatus = (text) => {
      if (!ttsUsageLimitStatusEl) return;
      ttsUsageLimitStatusEl.textContent = text || '';
    };

    const renderTtsUsageLimit = (status) => {
      if (!ttsUsageLimitInputEl) return;
      const limit = Math.max(0, Math.round(toUsageNumber(status && status.char_limit_day, 0)));
      ttsUsageLimitInputEl.value = limit > 0 ? String(limit) : '';
      const used = Math.max(0, Math.round(toUsageNumber(status && status.used_chars_day, 0)));
      if (!limit) {
        updateTtsUsageLimitStatus(`Sin limite diario. Usados hoy: ${usageIntFmt.format(used)} chars.`);
        return;
      }
      const reached = Boolean(status && status.limit_reached_today);
      const remaining = Math.max(0, Math.round(toUsageNumber(status && status.remaining_chars_day, limit - used)));
      updateTtsUsageLimitStatus(
        reached
          ? `Limite activo: ${usageIntFmt.format(limit)} chars/dia. Alcanzado hoy (${usageIntFmt.format(used)}).`
          : `Limite activo: ${usageIntFmt.format(limit)} chars/dia. Restantes hoy: ${usageIntFmt.format(remaining)}.`
      );
    };

    const fetchTtsUsageLimitStatus = async (userId) => {
      const endpoint = resolveTtsUsageLimitEndpoint();
      if (!endpoint) {
        updateTtsUsageLimitStatus('Endpoint de limite TTS no configurado.');
        return null;
      }
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('user_id', userId);
      const response = await fetch(url.toString(), {
        headers: buildUsageHeaders()
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const saveTtsUsageLimit = async (userId, limitChars) => {
      const endpoint = resolveTtsUsageLimitEndpoint();
      if (!endpoint) {
        updateTtsUsageLimitStatus('Endpoint de limite TTS no configurado.');
        return null;
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildUsageHeaders()
        },
        body: JSON.stringify({
          user_id: userId,
          char_limit_day: limitChars
        })
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const renderTtsUsageRows = (rows) => {
      if (!ttsUsageListEl) return;
      ttsUsageListEl.innerHTML = '';
      if (!Array.isArray(rows) || !rows.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'diag-usage-empty';
        emptyEl.textContent = 'Sin consumo TTS registrado.';
        ttsUsageListEl.appendChild(emptyEl);
        return;
      }
      rows.forEach((row) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'diag-usage-row';

        const dayEl = document.createElement('div');
        dayEl.className = 'diag-usage-day';
        dayEl.textContent = formatUsageDate(row.day) || '-';

        const metaEl = document.createElement('div');
        metaEl.className = 'diag-usage-meta';
        const req = usageIntFmt.format(Math.round(toUsageNumber(row.requests, 0)));
        const chars = usageIntFmt.format(Math.round(toUsageNumber(row.billed_characters, 0)));
        const hit = usageIntFmt.format(Math.round(toUsageNumber(row.cache_hits, 0)));
        const miss = usageIntFmt.format(Math.round(toUsageNumber(row.cache_misses, 0)));
        const cost = usageMoneyFmt.format(toUsageNumber(row.estimated_cost_usd, 0));
        metaEl.textContent = `${req} req · ${chars} chars · H${hit}/M${miss} · ${cost}`;

        itemEl.appendChild(dayEl);
        itemEl.appendChild(metaEl);
        ttsUsageListEl.appendChild(itemEl);
      });
    };

    const renderTtsUsageTotals = (totals, days) => {
      if (!ttsUsageTotalsEl) return;
      const requests = usageIntFmt.format(Math.round(toUsageNumber(totals.requests, 0)));
      const chars = usageIntFmt.format(Math.round(toUsageNumber(totals.billed_characters, 0)));
      const hits = usageIntFmt.format(Math.round(toUsageNumber(totals.cache_hits, 0)));
      const misses = usageIntFmt.format(Math.round(toUsageNumber(totals.cache_misses, 0)));
      const cost = usageMoneyFmt.format(toUsageNumber(totals.estimated_cost_usd, 0));
      const dayLabel = `${days} día${days === 1 ? '' : 's'}`;
      ttsUsageTotalsEl.hidden = false;
      ttsUsageTotalsEl.textContent = `Total (${dayLabel}): ${requests} req · ${chars} chars · H${hits}/M${misses} · ${cost}`;
    };

    const updateTtsUsageStatus = (text) => {
      if (!ttsUsageStatusEl) return;
      ttsUsageStatusEl.textContent = text;
    };

    const refreshTtsUserUsage = async () => {
      if (!ttsUsageStatusEl || !ttsUsageTotalsEl || !ttsUsageListEl) return;
      const userId = getUsageUserId();
      if (!userId) {
        ttsUsageTotalsEl.hidden = true;
        ttsUsageListEl.innerHTML = '';
        updateTtsUsageStatus('Inicia sesión para ver consumo TTS por usuario.');
        if (ttsUsageLimitInputEl) ttsUsageLimitInputEl.value = '';
        updateTtsUsageLimitStatus('Inicia sesión para configurar limite diario TTS.');
        if (ttsUsageLimitSaveBtn) ttsUsageLimitSaveBtn.disabled = true;
        if (ttsUsageLimitClearBtn) ttsUsageLimitClearBtn.disabled = true;
        return;
      }
      if (ttsUsageLimitSaveBtn) ttsUsageLimitSaveBtn.disabled = false;
      if (ttsUsageLimitClearBtn) ttsUsageLimitClearBtn.disabled = false;

      const endpoint = resolveTtsUsageEndpoint();
      if (!endpoint) {
        ttsUsageTotalsEl.hidden = true;
        ttsUsageListEl.innerHTML = '';
        updateTtsUsageStatus('Endpoint de usage TTS no configurado.');
        updateTtsUsageLimitStatus('Endpoint de usage TTS no configurado.');
        return;
      }

      let url;
      try {
        url = new URL(endpoint, window.location.origin);
      } catch (err) {
        ttsUsageTotalsEl.hidden = true;
        ttsUsageListEl.innerHTML = '';
        updateTtsUsageStatus('Endpoint de usage TTS inválido.');
        return;
      }
      url.searchParams.set('user_id', userId);
      url.searchParams.set('limit', '30');

      const requestId = ttsUsageRequestSeq + 1;
      ttsUsageRequestSeq = requestId;
      updateTtsUsageStatus('Cargando consumo TTS...');
      updateTtsUsageLimitStatus('Cargando limite TTS...');

      try {
        const [response, limitPayload] = await Promise.all([
          fetch(url.toString(), {
            headers: buildUsageHeaders()
          }),
          fetchTtsUsageLimitStatus(userId).catch((err) => ({ _error: err }))
        ]);
        if (requestId !== ttsUsageRequestSeq) return;
        if (limitPayload && !limitPayload._error) {
          renderTtsUsageLimit(limitPayload);
        } else if (limitPayload && limitPayload._error) {
          updateTtsUsageLimitStatus(
            `No se pudo leer limite TTS: ${limitPayload._error.message || String(limitPayload._error)}`
          );
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = await response.json();
        if (requestId !== ttsUsageRequestSeq) return;
        if (!payload || payload.enabled === false) {
          ttsUsageTotalsEl.hidden = true;
          ttsUsageListEl.innerHTML = '';
          updateTtsUsageStatus('Tracking TTS desactivado en servidor.');
          return;
        }
        const rows = Array.isArray(payload.rows) ? payload.rows : [];
        const totals = payload && typeof payload.totals === 'object' ? payload.totals : {};
        renderTtsUsageTotals(totals, rows.length);
        renderTtsUsageRows(rows);
        if (payload && payload.limit_status && typeof payload.limit_status === 'object') {
          renderTtsUsageLimit(payload.limit_status);
        }
        if (rows.length) {
          const now = new Date().toLocaleTimeString('es-ES');
          updateTtsUsageStatus(`Actualizado: ${now}`);
        } else {
          updateTtsUsageStatus('Sin consumo TTS registrado para este usuario.');
        }
      } catch (err) {
        if (requestId !== ttsUsageRequestSeq) return;
        ttsUsageTotalsEl.hidden = true;
        ttsUsageListEl.innerHTML = '';
        updateTtsUsageStatus(`Error cargando usage TTS: ${err.message || String(err)}`);
      }
    };

    const getTtsUsageLimitInputValue = () => {
      if (!ttsUsageLimitInputEl) return NaN;
      const raw = String(ttsUsageLimitInputEl.value || '').trim();
      if (!raw) return 0;
      return Number(raw);
    };

    const submitTtsUsageLimit = async (limitChars) => {
      const userId = getUsageUserId();
      if (!userId) {
        updateTtsUsageLimitStatus('Inicia sesión para configurar limite TTS.');
        return;
      }
      const normalized = Number.isFinite(limitChars) ? Math.max(0, Math.floor(limitChars)) : NaN;
      if (!Number.isFinite(normalized)) {
        updateTtsUsageLimitStatus('Introduce un numero valido.');
        return;
      }
      if (ttsUsageLimitSaveBtn) ttsUsageLimitSaveBtn.disabled = true;
      if (ttsUsageLimitClearBtn) ttsUsageLimitClearBtn.disabled = true;
      updateTtsUsageLimitStatus('Guardando limite TTS...');
      try {
        const payload = await saveTtsUsageLimit(userId, normalized);
        if (payload && typeof payload === 'object') {
          renderTtsUsageLimit(payload);
        }
        await refreshTtsUserUsage();
      } catch (err) {
        updateTtsUsageLimitStatus(`Error guardando limite TTS: ${err.message || String(err)}`);
      } finally {
        if (ttsUsageLimitSaveBtn) ttsUsageLimitSaveBtn.disabled = false;
        if (ttsUsageLimitClearBtn) ttsUsageLimitClearBtn.disabled = false;
      }
    };

    const resolvePronUsageEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.pronunciationUsageDailyEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const emitEndpoint = cfg.emitEndpoint;
      if (typeof emitEndpoint === 'string' && emitEndpoint.trim()) {
        const trimmed = emitEndpoint.trim().replace(/\/+$/, '');
        if (trimmed.endsWith('/emit')) {
          return `${trimmed.slice(0, -5)}/pronunciation/usage/daily`;
        }
      }
      return '';
    };

    const resolvePronUsageLimitEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const direct = cfg.pronunciationUsageLimitEndpoint;
      if (typeof direct === 'string' && direct.trim()) return direct.trim();
      const dailyEndpoint = resolvePronUsageEndpoint();
      if (dailyEndpoint) {
        return dailyEndpoint.replace(/\/daily$/, '/limit');
      }
      return '';
    };

    const updatePronUsageLimitStatus = (text) => {
      if (!pronUsageLimitStatusEl) return;
      pronUsageLimitStatusEl.textContent = text || '';
    };

    const renderPronUsageLimit = (status) => {
      if (!pronUsageLimitInputEl) return;
      const limit = Math.max(0, Math.round(toUsageNumber(status && status.seconds_limit_day, 0)));
      pronUsageLimitInputEl.value = limit > 0 ? String(limit) : '';
      const used = Math.max(0, Number(toUsageNumber(status && status.used_seconds_day, 0).toFixed(3)));
      if (!limit) {
        updatePronUsageLimitStatus(`Sin limite diario. Usados hoy: ${used.toFixed(1)} s.`);
        return;
      }
      const reached = Boolean(status && status.limit_reached_today);
      const remaining = Math.max(
        0,
        Number(toUsageNumber(status && status.remaining_seconds_day, limit - used).toFixed(3))
      );
      updatePronUsageLimitStatus(
        reached
          ? `Limite activo: ${usageIntFmt.format(limit)} s/dia. Alcanzado hoy (${used.toFixed(1)} s).`
          : `Limite activo: ${usageIntFmt.format(limit)} s/dia. Restantes hoy: ${remaining.toFixed(1)} s.`
      );
    };

    const fetchPronUsageLimitStatus = async (userId) => {
      const endpoint = resolvePronUsageLimitEndpoint();
      if (!endpoint) {
        updatePronUsageLimitStatus('Endpoint de limite Pron no configurado.');
        return null;
      }
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('user_id', userId);
      const response = await fetch(url.toString(), {
        headers: buildUsageHeaders()
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const savePronUsageLimit = async (userId, limitSeconds) => {
      const endpoint = resolvePronUsageLimitEndpoint();
      if (!endpoint) {
        updatePronUsageLimitStatus('Endpoint de limite Pron no configurado.');
        return null;
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildUsageHeaders()
        },
        body: JSON.stringify({
          user_id: userId,
          seconds_limit_day: limitSeconds
        })
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    };

    const renderPronUsageRows = (rows) => {
      if (!pronUsageListEl) return;
      pronUsageListEl.innerHTML = '';
      if (!Array.isArray(rows) || !rows.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'diag-usage-empty';
        emptyEl.textContent = 'Sin consumo de evaluación avanzada registrado.';
        pronUsageListEl.appendChild(emptyEl);
        return;
      }
      rows.forEach((row) => {
        const itemEl = document.createElement('div');
        itemEl.className = 'diag-usage-row';

        const dayEl = document.createElement('div');
        dayEl.className = 'diag-usage-day';
        dayEl.textContent = formatUsageDate(row.day) || '-';

        const metaEl = document.createElement('div');
        metaEl.className = 'diag-usage-meta';
        const req = usageIntFmt.format(Math.round(toUsageNumber(row.requests, 0)));
        const seconds = Number(toUsageNumber(row.audio_seconds, 0).toFixed(3));
        const cost = usageMoneyFmt.format(toUsageNumber(row.estimated_cost_usd, 0));
        metaEl.textContent = `${req} req · ${seconds.toFixed(1)} s · ${cost}`;

        itemEl.appendChild(dayEl);
        itemEl.appendChild(metaEl);
        pronUsageListEl.appendChild(itemEl);
      });
    };

    const renderPronUsageTotals = (totals, days) => {
      if (!pronUsageTotalsEl) return;
      const requests = usageIntFmt.format(Math.round(toUsageNumber(totals.requests, 0)));
      const seconds = Number(toUsageNumber(totals.audio_seconds, 0).toFixed(3));
      const cost = usageMoneyFmt.format(toUsageNumber(totals.estimated_cost_usd, 0));
      const dayLabel = `${days} día${days === 1 ? '' : 's'}`;
      pronUsageTotalsEl.hidden = false;
      pronUsageTotalsEl.textContent = `Total (${dayLabel}): ${requests} req · ${seconds.toFixed(1)} s · ${cost}`;
    };

    const updatePronUsageStatus = (text) => {
      if (!pronUsageStatusEl) return;
      pronUsageStatusEl.textContent = text;
    };

    const refreshPronUserUsage = async () => {
      if (!pronUsageStatusEl || !pronUsageTotalsEl || !pronUsageListEl) return;
      const userId = getUsageUserId();
      if (!userId) {
        pronUsageTotalsEl.hidden = true;
        pronUsageListEl.innerHTML = '';
        updatePronUsageStatus('Inicia sesión para ver consumo de evaluación avanzada por usuario.');
        if (pronUsageLimitInputEl) pronUsageLimitInputEl.value = '';
        updatePronUsageLimitStatus('Inicia sesión para configurar limite diario.');
        if (pronUsageLimitSaveBtn) pronUsageLimitSaveBtn.disabled = true;
        if (pronUsageLimitClearBtn) pronUsageLimitClearBtn.disabled = true;
        return;
      }
      if (pronUsageLimitSaveBtn) pronUsageLimitSaveBtn.disabled = false;
      if (pronUsageLimitClearBtn) pronUsageLimitClearBtn.disabled = false;

      const endpoint = resolvePronUsageEndpoint();
      if (!endpoint) {
        pronUsageTotalsEl.hidden = true;
        pronUsageListEl.innerHTML = '';
        updatePronUsageStatus('Endpoint de usage Pron no configurado.');
        updatePronUsageLimitStatus('Endpoint de usage Pron no configurado.');
        return;
      }

      let url;
      try {
        url = new URL(endpoint, window.location.origin);
      } catch (err) {
        pronUsageTotalsEl.hidden = true;
        pronUsageListEl.innerHTML = '';
        updatePronUsageStatus('Endpoint de usage Pron inválido.');
        return;
      }
      url.searchParams.set('user_id', userId);
      url.searchParams.set('limit', '30');

      const requestId = pronUsageRequestSeq + 1;
      pronUsageRequestSeq = requestId;
      updatePronUsageStatus('Cargando consumo de evaluación avanzada...');
      updatePronUsageLimitStatus('Cargando limite...');

      try {
        const [response, limitPayload] = await Promise.all([
          fetch(url.toString(), {
            headers: buildUsageHeaders()
          }),
          fetchPronUsageLimitStatus(userId).catch((err) => ({ _error: err }))
        ]);
        if (requestId !== pronUsageRequestSeq) return;
        if (limitPayload && !limitPayload._error) {
          renderPronUsageLimit(limitPayload);
        } else if (limitPayload && limitPayload._error) {
          updatePronUsageLimitStatus(
            `No se pudo leer limite: ${limitPayload._error.message || String(limitPayload._error)}`
          );
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = await response.json();
        if (requestId !== pronUsageRequestSeq) return;
        if (!payload || payload.enabled === false) {
          pronUsageTotalsEl.hidden = true;
          pronUsageListEl.innerHTML = '';
          updatePronUsageStatus('Evaluación avanzada no configurada en servidor.');
          return;
        }
        const rows = Array.isArray(payload.rows) ? payload.rows : [];
        const totals = payload && typeof payload.totals === 'object' ? payload.totals : {};
        renderPronUsageTotals(totals, rows.length);
        renderPronUsageRows(rows);
        if (payload && payload.limit_status && typeof payload.limit_status === 'object') {
          renderPronUsageLimit(payload.limit_status);
        }
        if (rows.length) {
          const now = new Date().toLocaleTimeString('es-ES');
          updatePronUsageStatus(`Actualizado: ${now}`);
        } else {
          updatePronUsageStatus('Sin consumo de evaluación avanzada registrado para este usuario.');
        }
      } catch (err) {
        if (requestId !== pronUsageRequestSeq) return;
        pronUsageTotalsEl.hidden = true;
        pronUsageListEl.innerHTML = '';
        updatePronUsageStatus(`Error cargando usage Pron: ${err.message || String(err)}`);
      }
    };

    const getPronUsageLimitInputValue = () => {
      if (!pronUsageLimitInputEl) return NaN;
      const raw = String(pronUsageLimitInputEl.value || '').trim();
      if (!raw) return 0;
      return Number(raw);
    };

    const submitPronUsageLimit = async (limitSeconds) => {
      const userId = getUsageUserId();
      if (!userId) {
        updatePronUsageLimitStatus('Inicia sesión para configurar limite.');
        return;
      }
      const normalized = Number.isFinite(limitSeconds) ? Math.max(0, Math.floor(limitSeconds)) : NaN;
      if (!Number.isFinite(normalized)) {
        updatePronUsageLimitStatus('Introduce un numero valido.');
        return;
      }
      if (pronUsageLimitSaveBtn) pronUsageLimitSaveBtn.disabled = true;
      if (pronUsageLimitClearBtn) pronUsageLimitClearBtn.disabled = true;
      updatePronUsageLimitStatus('Guardando limite...');
      try {
        const payload = await savePronUsageLimit(userId, normalized);
        if (payload && typeof payload === 'object') {
          renderPronUsageLimit(payload);
        }
        await refreshPronUserUsage();
      } catch (err) {
        updatePronUsageLimitStatus(`Error guardando limite: ${err.message || String(err)}`);
      } finally {
        if (pronUsageLimitSaveBtn) pronUsageLimitSaveBtn.disabled = false;
        if (pronUsageLimitClearBtn) pronUsageLimitClearBtn.disabled = false;
      }
    };

    const escapeHtml = (value) =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const formatElapsed = (ts) => {
      const value = Number(ts);
      if (!value) return 'Hace un momento';
      const diff = Math.max(0, Date.now() - value);
      const seconds = Math.floor(diff / 1000);
      if (seconds < 60) return 'Hace un momento';
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return `Hace ${minutes} min`;
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return `Hace ${hours} h`;
      const days = Math.floor(hours / 24);
      return `Hace ${days} d`;
    };

    const renderNotifyList = () => {
      if (!notifyListEl || !notifyEmptyEl) return;
      const items = getNotifications();
      if (!items.length) {
        notifyListEl.innerHTML = '';
        notifyEmptyEl.hidden = false;
        return;
      }
      notifyEmptyEl.hidden = true;
      notifyListEl.innerHTML = items
        .map((item) => {
          const meta = `${item.status === 'unread' ? 'Nueva' : 'Leida'} · ${formatElapsed(item.created_at)}`;
          const tone = item.tone === 'good' || item.tone === 'warn' ? item.tone : '';
          const icon = escapeHtml(item.icon || 'notifications-outline');
          const image = escapeHtml(item.image || '');
          const iconMarkup = image
            ? `<img class="notify-thumb" src="${image}" alt="">`
            : `<ion-icon name="${icon}"></ion-icon>`;
          return `
            <div class="notify-item">
              <div class="notify-icon ${tone}">
                ${iconMarkup}
              </div>
              <div class="notify-content">
                <div class="notify-text">${escapeHtml(item.title)}</div>
                ${item.text ? `<div class="notify-meta">${escapeHtml(item.text)}</div>` : ''}
                <div class="notify-meta">${escapeHtml(meta)}</div>
              </div>
            </div>
          `;
        })
        .join('');
    };

    const resetTalkTimelines = () => {
      try {
        localStorage.setItem(getTalkStorageKey(), JSON.stringify({ catbot: [], chatbot: [] }));
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(new CustomEvent('app:talk-timelines-reset'));
      updateTalkPanels();
    };

    const setTtsStatus = (text) => {
      if (!ttsStatusEl) return;
      ttsStatusEl.textContent = text || '';
    };

    const setTtsButtonPlaying = (playing) => {
      ttsPlaying = Boolean(playing);
      if (!ttsPlayBtn) return;
      ttsPlayBtn.textContent = ttsPlaying ? 'Stop TTS' : 'Play TTS';
      ttsPlayBtn.setAttribute('color', ttsPlaying ? 'danger' : 'primary');
    };

    const stopBrowserTts = () => {
      ttsUtter = null;
      setTtsButtonPlaying(false);
      try {
        if (typeof window.cancelWebSpeech === 'function') {
          window.cancelWebSpeech();
        } else if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
          window.speechSynthesis.cancel();
        }
      } catch (err) {
        // no-op
      }
    };

    const seedSpeakStores = () => {
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.speakWordScores = {
        'session-p': {
          PEN: { percent: 72, transcript: 'pen' },
          PAPER: { percent: 82, transcript: 'paper' }
        }
      };
      window.r34lp0w3r.speakPhraseScores = {
        'session-p': { percent: 68, transcript: 'The pink pen is on the paper.' }
      };
      window.r34lp0w3r.speakSessionRewards = {
        'session-p': { rewardQty: 1, rewardLabel: 'trophy', rewardIcon: 'trophy' }
      };
      window.r34lp0w3r.speakBadges = {
        'route:sound': {
          routeId: 'sound',
          routeTitle: 'Sound Journey',
          badgeIndex: 1,
          image: 'assets/badges/badge1.png',
          title: 'Badge 1',
          ts: Date.now()
        }
      };
      if (typeof window.persistSpeakStores === 'function') {
        window.persistSpeakStores();
      }
      if (typeof window.notifySpeakStoresChange === 'function') {
        window.notifySpeakStoresChange();
      }
      updateSpeakPanels();
    };

    const resetSpeakStores = () => {
      if (typeof window.resetSpeakStores === 'function') {
        window.resetSpeakStores();
      } else {
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.speakWordScores = {};
        window.r34lp0w3r.speakPhraseScores = {};
        window.r34lp0w3r.speakSessionRewards = {};
        window.r34lp0w3r.speakBadges = {};
        if (typeof window.persistSpeakStores === 'function') {
          window.persistSpeakStores();
        }
        window.dispatchEvent(new CustomEvent('app:speak-stores-change'));
      }
      updateSpeakPanels();
    };

    this._speakStoresHandler = () => {
      updateSpeakPanels();
      renderBadgePicker();
    };
    window.addEventListener('app:speak-stores-change', this._speakStoresHandler);
    this._notifyHandler = renderNotifyList;
    window.addEventListener('app:notifications-change', this._notifyHandler);
    updateSpeakPanels();
    updateContentSourcePanel();
    updateTalkPanels();
    refreshUserUsage();
    refreshTtsUserUsage();
    refreshPronUserUsage();
    renderNotifyList();
    renderBadgePicker();
    Promise.all([ensureTrainingData(), ensureReferenceData().catch(() => null)])
      .then(() => {
        badgeCatalog = buildBadgeCatalog();
        renderBadgePicker();
        updateContentSourcePanel();
      })
      .catch(() => {
        updateContentSourcePanel();
      });
    const initialFreeRideAudioMode = getStoredFreeRideAudioMode();
    updateFreeRideAudioModeUi(initialFreeRideAudioMode);
    const initialFreeRideAdvancedEnabled = getStoredFreeRideAdvancedEnabled();
    updateFreeRideAdvancedUi(initialFreeRideAdvancedEnabled);
    const initialFreeRideWordTapAudioEnabled = getStoredFreeRideWordTapAudioEnabled();
    updateFreeRideWordTapAudioUi(initialFreeRideWordTapAudioEnabled);
    const initialFreeRideCardPadded = getStoredFreeRideCardPadded();
    updateFreeRideCardPaddedUi(initialFreeRideCardPadded);
    const initialFreeRideHeaderColor = getStoredFreeRideHeaderColor();
    updateFreeRideHeaderColorUi(initialFreeRideHeaderColor);
    const initialReferenceToolsEnabled = getStoredReferenceToolsEnabled();
    updateReferenceToolsUi(initialReferenceToolsEnabled);
    const initialSpeakSessionPercentagesVisible = getStoredSpeakSessionPercentagesVisible();
    updateSpeakSessionPercentagesUi(initialSpeakSessionPercentagesVisible);
    const initialSpeakPronunciationAvatarMode = getStoredSpeakPronunciationAvatarMode();
    updateSpeakPronunciationAvatarUi(initialSpeakPronunciationAvatarMode);
    TAB_VISIBILITY_ORDER.forEach((tab) => {
      updateTabVisibilityUi(tab, getStoredTabVisibility(tab));
    });
    const initialChatCommunityEnabled = getStoredChatCatbotEnabled();
    updateChatCommunityUi(initialChatCommunityEnabled);
    const initialChatChatbotEnabled = getStoredChatChatbotEnabled();
    updateChatChatbotUi(initialChatChatbotEnabled);
    updateStatusbarPresetUi(getStoredStatusbarPreset());
    updateSystemBottomInsetDebugUi(getStoredSystemBottomInsetDebugEnabled());
    updateDisplayZoomCompensationUi();
    refreshDisplayZoomCompensationInfo().catch(() => {});

    this._systemBottomInsetDebugMetricsHandler = () => {
      updateSystemBottomInsetDebugUi(getStoredSystemBottomInsetDebugEnabled());
      updateDisplayZoomCompensationUi();
    };
    window.addEventListener('resize', this._systemBottomInsetDebugMetricsHandler);
    window.addEventListener('app:system-insets-change', this._systemBottomInsetDebugMetricsHandler);
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', this._systemBottomInsetDebugMetricsHandler);
      window.visualViewport.addEventListener('scroll', this._systemBottomInsetDebugMetricsHandler);
    }

    this.querySelector('#diag-back')?.addEventListener('click', () => {
      const modal = this.closest('ion-modal');
      if (modal && typeof modal.dismiss === 'function') {
        modal.dismiss().catch(() => {});
        return;
      }
      ensureInitialHash();
      window.location.hash = '#/tabs';
    });


    const bind = (id, fnName, hasPlugin) => {
      const btn = this.querySelector(id);
      const fn = window[fnName];
      if (!btn) return;
      if (!hasPlugin || typeof fn !== 'function') {
        btn.disabled = true;
        btn.innerHTML += ' (no plugin)';
        return;
      }
      btn.addEventListener('click', async () => {
        try {
          await fn();
        } catch (e) {
          console.error(`[diag] error ejecutando ${fnName}`, e);
          window.presentAppToast?.(`Error: ${e?.message || e}`);
        }
      });
    };    

    // Controles de Notificaciones Push
    const hasPushPlugin =
      !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications);
    bind('#pn-bell', 'playPushForegroundBell', true);
    bind('#pn-10s', 'enviarPushAuto10', hasPushPlugin);

    // Controles de AdMob
    const hasAdMobPlugin =
      !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob);
    bind('#admob-form', 'AdMobShowContentForm', hasAdMobPlugin);
    bind('#admob-init', 'AdMobInit', hasAdMobPlugin);
    bind('#admob-banner-show', 'AdMobShowBanner', hasAdMobPlugin);
    bind('#admob-banner-hide', 'AdMobHideBanner', hasAdMobPlugin);
    bind('#admob-interstitial-prepare', 'AdMobPrepareInterstitial', hasAdMobPlugin);
    bind('#admob-interstitial-show', 'AdMobShowInterstitial', hasAdMobPlugin);

    const analyticsStatusEl = this.querySelector('#diag-analytics-state');
    const analyticsActionStatusEl = this.querySelector('#diag-analytics-action-status');
    const renderAnalyticsStatus = () => {
      const state = getAnalyticsDiagnostics();
      const formatTime = (value) => value ? new Date(value).toLocaleString() : '—';
      analyticsStatusEl.textContent = [
        `Plataforma: ${state.platform} · plugin nativo: ${state.nativePluginAvailable ? 'disponible' : 'no disponible'}`,
        `Consentimiento analytics_storage: ${state.consent}`,
        `Recopilación habilitada: ${state.collectionEnabled === null ? 'desconocido' : state.collectionEnabled ? 'sí' : 'no'}`,
        `Valores UMP: ${state.umpValues || 'no leídos'}`,
        `Eventos pendientes: ${state.pendingEvents} · descartados: ${state.droppedEvents} · actualizando consentimiento: ${state.consentUpdatePending ? 'sí' : 'no'}`,
        `Última actualización del consentimiento: ${formatTime(state.consentUpdatedAt)}`,
        `Llamadas aceptadas por SDK nativo: ${state.nativeCallsSucceeded}`,
        `Cambios de pantalla enviados: ${state.screenEventsRequested} · duplicados consecutivos omitidos: ${state.duplicateScreenViewsSkipped} · eventos personalizados: ${state.customEventsRequested}`,
        `Último evento: ${state.lastEvent ? `${state.lastEvent.type} · ${state.lastEvent.name} · ${formatTime(state.lastEvent.at)}` : '—'}`,
        `Último error: ${state.lastError || '—'}`
      ].join('\n');
    };
    this._analyticsStateHandler = renderAnalyticsStatus;
    window.addEventListener('app:analytics-state-change', this._analyticsStateHandler);
    renderAnalyticsStatus();
    this.querySelector('#diag-analytics-refresh')?.addEventListener('click', async () => {
      analyticsActionStatusEl.textContent = 'Leyendo consentimiento UMP…';
      const allowed = await refreshAnalyticsConsent();
      analyticsActionStatusEl.textContent = allowed
        ? 'Consentimiento actualizado; recopilación permitida.'
        : 'Consentimiento denegado o no disponible; recopilación desactivada.';
      renderAnalyticsStatus();
    });
    this.querySelector('#diag-analytics-test')?.addEventListener('click', () => {
      const state = getAnalyticsDiagnostics();
      if (!state.nativePluginAvailable || state.collectionEnabled !== true) {
        analyticsActionStatusEl.textContent = 'No se envió: el plugin no está disponible o Analytics está desactivado por el consentimiento.';
        return;
      }
      trackAnalyticsEvent('diagnostics_test', { source: 'diagnostics_panel' });
      analyticsActionStatusEl.textContent = 'Evento de prueba entregado al SDK nativo; revisa DebugView de Firebase (puede tardar).';
      renderAnalyticsStatus();
    });
    this.querySelector('#diag-analytics-copy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify({ copiedAt: new Date().toISOString(), ...getAnalyticsDiagnostics() }, null, 2));
        analyticsActionStatusEl.textContent = 'Estado de Analytics copiado al portapapeles.';
      } catch (error) {
        analyticsActionStatusEl.textContent = `No se pudo copiar: ${error?.message || String(error)}`;
      }
    });

    const adStatusEl = this.querySelector('#diag-admob-state');
    const adBackendEl = this.querySelector('#diag-admob-backend');
    const adEditStatusEl = this.querySelector('#diag-admob-edit-status');
    const readAdState = () => window.getInterstitialAdDiagnostics?.() || null;
    const formatAdTime = (value) => value ? new Date(value).toLocaleString() : '—';
    const fillAdPolicyForm = () => {
      const policy = readAdState()?.effective;
      if (!policy) return;
      this.querySelector('#diag-admob-enabled').checked = policy.enabled;
      this.querySelector('#diag-admob-first-delay').value = String(policy.firstDelayMs / 1000);
      this.querySelector('#diag-admob-interval').value = String(policy.minIntervalMs / 1000);
      this.querySelector('#diag-admob-breaks').value = String(policy.minBreaksBetweenAds);
      this.querySelector('#diag-admob-max-hour').value = String(policy.maxAdsPerHour);
    };
    const renderAdStatus = () => {
      const state = readAdState();
      if (!state) {
        adBackendEl.textContent = 'Gestor de intersticiales no disponible.';
        adStatusEl.textContent = 'Sin datos.';
        return;
      }
      adBackendEl.textContent = state.backend
        ? `Recibido: ${formatAdTime(state.backendAt)}\n${JSON.stringify(state.backend, null, 2)}`
        : 'Sin respuesta de backendV4. Se usan los valores por defecto.';
      adStatusEl.textContent = [
        `Configuración activa: ${state.source}`,
        `Plataforma: ${state.platform} · unidad: ${state.adId || '—'}`,
        `Premium: ${state.premium ? 'sí' : 'no'} · consentimiento bloqueado: ${state.consentBlocked ? 'sí' : 'no'}`,
        `Estado: ${state.status} · inicializado: ${state.initialized ? 'sí' : 'no'} · anuncio preparado: ${state.ready ? 'sí' : 'no'} · mostrando: ${state.showing ? 'sí' : 'no'}`,
        `Mostrados: ${state.shownTotal} (automáticos ${state.autoShown}, manuales ${state.manualShown})`,
        `Carga: ${state.loadSuccesses} correctas / ${state.loadFailures} fallidas / ${state.loadAttempts} intentos`,
        `Mostrado automático: ${state.autoShown} correctos / ${state.showFailures} fallidos / ${state.showAttempts} intentos`,
        `Pausas desde el último anuncio: ${state.breaksSinceAd} · última oportunidad: ${state.lastDecision || '—'}`,
        `Último anuncio: ${formatAdTime(state.lastShownAt)} · última carga: ${formatAdTime(state.lastLoadAt)}`,
        `Fase de inicialización: ${state.lastInitPhase || '—'}`,
        `Último error de inicialización/consentimiento: ${state.lastInitError ? JSON.stringify(state.lastInitError) : '—'}`,
        `Último error de opciones de privacidad: ${state.lastPrivacyOptionsError ? JSON.stringify(state.lastPrivacyOptionsError) : '—'}`,
        `Último error de carga: ${state.lastLoadError ? JSON.stringify(state.lastLoadError) : '—'}`,
        `Último error al mostrar: ${state.lastShowError ? JSON.stringify(state.lastShowError) : '—'}`
      ].join('\n');
    };
    this._adMobStateHandler = renderAdStatus;
    this._adMobConfigHandler = () => { fillAdPolicyForm(); renderAdStatus(); };
    window.addEventListener('app:interstitial-state-change', this._adMobStateHandler);
    window.addEventListener('app:interstitial-config-change', this._adMobConfigHandler);
    fillAdPolicyForm();
    renderAdStatus();
    this.querySelector('#diag-admob-copy')?.addEventListener('click', async () => {
      const state = readAdState();
      const text = JSON.stringify({ copiedAt: new Date().toISOString(), ...(state || { status: 'unavailable' }) }, null, 2);
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          adEditStatusEl.textContent = 'Portapapeles no disponible en este entorno.';
          return;
        }
        await navigator.clipboard.writeText(text);
        adEditStatusEl.textContent = 'Estado de AdMob copiado al portapapeles.';
      } catch (error) {
        adEditStatusEl.textContent = `Error copiando estado de AdMob: ${error?.message || String(error)}`;
      }
    });
    this.querySelector('#diag-admob-apply')?.addEventListener('click', () => {
      const number = (id) => {
        const raw = this.querySelector(id)?.value?.trim();
        return raw ? Number(raw) : NaN;
      };
      const seconds = (id) => number(id) * 1000;
      const value = {
        enabled: this.querySelector('#diag-admob-enabled')?.checked === true,
        firstDelayMs: seconds('#diag-admob-first-delay'),
        minIntervalMs: seconds('#diag-admob-interval'),
        minBreaksBetweenAds: number('#diag-admob-breaks'),
        maxAdsPerHour: number('#diag-admob-max-hour')
      };
      const ok = window.setInterstitialAdTestOverride?.(value) === true;
      adEditStatusEl.textContent = ok
        ? 'Configuración de prueba aplicada hasta cerrar la app.'
        : 'Valores inválidos. Revisa los límites y los campos vacíos.';
      renderAdStatus();
    });
    this.querySelector('#diag-admob-reset')?.addEventListener('click', () => {
      window.clearInterstitialAdTestOverride?.();
      fillAdPolicyForm();
      adEditStatusEl.textContent = 'Se usa de nuevo la configuración del backend o el valor por defecto.';
      renderAdStatus();
    });
    this.querySelector('#diag-admob-refresh')?.addEventListener('click', async () => {
      if (typeof window.syncDeviceSeen !== 'function') return;
      adEditStatusEl.textContent = 'Consultando backendV4…';
      const result = await window.syncDeviceSeen('diagnostics-config', window.user || null);
      adEditStatusEl.textContent = result?.ok && result.data?.appConfig?.interstitialAds
        ? 'Configuración recibida.'
        : result?.ok ? 'El backend respondió sin configuración de anuncios.'
          : 'No se pudo consultar backendV4.';
      renderAdStatus();
    });

    // Varios
    bind('#var-sendmail', 'sendMail', true);
    bind('#var-goweblegal', 'goWebLegal', true);

    this.querySelector('#diag-onboarding-repeat')?.addEventListener('click', () => {
      clearOnboardingDone();
      const isLoggedIn = Boolean(window.user && window.user.id !== undefined && window.user.id !== null);
      if (isLoggedIn) {
        if (typeof window.setUser === 'function') {
          try { window.setUser(null); } catch (_) {}
        } else {
          window.user = null;
          window.dispatchEvent(new CustomEvent('app:user-change', { detail: null }));
        }
      }
      window.dispatchEvent(new CustomEvent('app:repeat-onboarding'));
      const modal = this.closest('ion-modal');
      if (modal) modal.dismiss();
    });
    this.querySelector('#diag-handle-hint-reset')?.addEventListener('click', () => {
      try { localStorage.removeItem('appv5:home-handle-hint-seen'); } catch (_) {}
      window.dispatchEvent(new CustomEvent('app:handle-hint-reset'));
      const btn = this.querySelector('#diag-handle-hint-reset');
      if (btn) btn.textContent = '✓ Listo';
      setTimeout(() => { if (btn) btn.textContent = 'Resetear hint handle'; }, 2000);
    });

    const sheetDebugToggleBtn = this.querySelector('#diag-sheet-debug-toggle');
    if (sheetDebugToggleBtn) {
      const setLabel = () => {
        const enabled = Boolean(window.r34lp0w3r && window.r34lp0w3r.debugSheetState === true);
        sheetDebugToggleBtn.textContent = enabled ? 'Debug sheet: ON' : 'Debug sheet: OFF';
      };
      setLabel();
      sheetDebugToggleBtn.addEventListener('click', () => {
        window.r34lp0w3r = window.r34lp0w3r || {};
        window.r34lp0w3r.debugSheetState = !(window.r34lp0w3r.debugSheetState === true);
        setLabel();
      });
    }
    this.querySelector('#diag-app-reset')?.addEventListener('click', () => {
      const confirmReset = window.confirm(
        'Esto borrará todos los datos locales de la app en este dispositivo y la reiniciará como primera ejecución. ¿Continuar?'
      );
      if (!confirmReset) return;

      try {
        if (this._diagStopBrowserTts) this._diagStopBrowserTts();
      } catch (err) {
        // no-op
      }
      try {
        if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
          window.speechSynthesis.cancel();
        }
      } catch (err) {
        // no-op
      }

      try {
        localStorage.clear();
      } catch (err) {
        console.error('[diag] error limpiando localStorage', err);
      }
      try {
        sessionStorage.clear();
      } catch (err) {
        // no-op
      }

      if (typeof window.setUser === 'function') {
        try {
          window.setUser(null);
        } catch (err) {
          // no-op
        }
      } else {
        window.user = null;
      }

      window.location.hash = '#/tabs/tu';
      setTimeout(() => {
        window.location.reload();
      }, 40);
    });
    this.querySelector('#diag-content-source-refresh')?.addEventListener('click', () => {
      updateContentSourcePanel();
    });

    const setStatusbarPresetFromControl = (value) => {
      const nextPreset = normalizeStatusbarPreset(value);
      applyStatusbarPreset(nextPreset).catch((err) => {
        updateStatusbarPresetUi(
          nextPreset,
          `Error aplicando statusbar: ${err && err.message ? err.message : String(err)}`
        );
      });
    };

    statusbarPresetEl?.addEventListener('ionChange', (event) => {
      setStatusbarPresetFromControl(event?.detail?.value || statusbarPresetEl.value);
    });
    this.querySelectorAll('#diag-statusbar-preset ion-segment-button').forEach((button) => {
      button.addEventListener('click', () => {
        setStatusbarPresetFromControl(button.value || button.getAttribute('value'));
      });
    });
    systemBottomInsetDebugToggleEl?.addEventListener('ionChange', (event) => {
      const checked =
        event && event.detail ? event.detail.checked : systemBottomInsetDebugToggleEl.checked;
      updateSystemBottomInsetDebugUi(setSystemBottomInsetDebugEnabled(checked));
    });
    this.querySelector('#diag-map-art')?.addEventListener('change', event => setQuickMapArt(event.target.value));
    this.querySelector('#diag-quick-map')?.addEventListener('ionChange', event => setQuickMapEnabled(event.detail.checked));
    this.querySelector('#diag-quick-extra')?.addEventListener('ionChange', event => setExtraEnabled(event.detail.checked));
    this.querySelector('#diag-a1')?.addEventListener('ionChange', e => setMascotEnabled(e.detail.checked));
    this.querySelector('#diag-daily-challenge-toggle')?.addEventListener('ionChange', (event) => {
      const checked = event && event.detail ? event.detail.checked : false;
      setDailyChallengeEnabled(checked);
    });
    this.querySelector('#diag-quick-practice-intro-toggle')?.addEventListener('ionChange', (event) => {
      const checked = event?.detail?.checked ?? false;
      try {
        if (checked) localStorage.setItem('appv5:quick-practice-intro-hidden', '1');
        else localStorage.removeItem('appv5:quick-practice-intro-hidden');
      } catch (_) {}
    });
    this.querySelector('#diag-daily-challenge-reset')?.addEventListener('click', () => {
      resetDailyChallenge();
      const button = this.querySelector('#diag-daily-challenge-reset');
      if (button) button.textContent = 'Reto reiniciado';
      setTimeout(() => { if (button) button.textContent = 'Reiniciar reto de hoy'; }, 2000);
    });
    trainingRoadmapToggleEl?.addEventListener('ionChange', (event) => {
      const checked = event?.detail?.checked ?? trainingRoadmapToggleEl.checked;
      trainingRoadmapToggleEl.checked = setTrainingRoadmapEnabled(checked);
    });
    trainingRoadmapMarkerSizeEl?.addEventListener('ionChange', (event) => {
      trainingRoadmapMarkerSizeEl.value = setTrainingRoadmapMarkerSize(event?.detail?.value || trainingRoadmapMarkerSizeEl.value);
    });
    trainingRoadmapSpacingEl?.addEventListener('ionChange', (event) => {
      trainingRoadmapSpacingEl.value = setTrainingRoadmapSpacing(event?.detail?.value || trainingRoadmapSpacingEl.value);
    });
    displayZoomCompensationToggleEl?.addEventListener('ionChange', async (event) => {
      const checked =
        event && event.detail ? event.detail.checked : displayZoomCompensationToggleEl.checked;
      const factor = displayZoomCompensationFactorEl
        ? normalizeDisplayZoomCompensationFactor(displayZoomCompensationFactorEl.value)
        : normalizeDisplayZoomCompensationFactor(lastDisplayZoomCompensationInfo?.factor);
      await applyDisplayZoomCompensationSettings(Boolean(checked), factor, 'Aplicando compensación...');
    });
    displayZoomCompensationFactorEl?.addEventListener('input', () => {
      updateDisplayZoomCompensationFactorUi(displayZoomCompensationFactorEl.value);
    });
    displayZoomCompensationFactorEl?.addEventListener('change', async () => {
      const factor = normalizeDisplayZoomCompensationFactor(displayZoomCompensationFactorEl.value);
      const enabled =
        displayZoomCompensationToggleEl?.checked ??
        Boolean(lastDisplayZoomCompensationInfo && lastDisplayZoomCompensationInfo.enabled);
      await applyDisplayZoomCompensationSettings(enabled, factor, 'Aplicando factor de compensación...');
    });
    // ── A11y preset sliders ──
    ['compact', 'standard', 'large'].forEach((presetKey) => {
      const sliderEl = this.querySelector(`#diag-a11y-factor-${presetKey}`);
      const labelEl = this.querySelector(`#diag-a11y-factor-${presetKey}-label`);
      if (!sliderEl) return;
      sliderEl.addEventListener('input', () => {
        if (labelEl) labelEl.textContent = Number(sliderEl.value).toFixed(2);
      });
      sliderEl.addEventListener('change', () => {
        const factor = Math.min(1, Math.max(0.5, Number(sliderEl.value)));
        if (labelEl) labelEl.textContent = factor.toFixed(2);
        if (typeof window.r34lp0w3r?.setA11yPresetFactor === 'function') {
          window.r34lp0w3r.setA11yPresetFactor(presetKey, factor);
        }
        // If this preset is currently active, re-apply immediately
        if (typeof window.r34lp0w3r?.getA11yPreset === 'function' &&
            window.r34lp0w3r.getA11yPreset() === presetKey &&
            typeof window.r34lp0w3r.applyA11yPreset === 'function') {
          window.r34lp0w3r.applyA11yPreset(presetKey);
        }
      });
    });

    badgesPickerEl?.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target ? target.closest('[data-badge-id]') : null;
      if (!button) return;
      const badgeId = String(button.dataset.badgeId || '').trim();
      if (!badgeId) return;
      const badge = badgeCatalog.find((item) => item.id === badgeId);
      if (!badge) return;
      const store = getBadgeStore();
      if (store[badgeId]) {
        delete store[badgeId];
      } else {
        const entry = {
          routeId: badge.routeId,
          routeTitle: badge.routeTitle,
          badgeIndex: badge.badgeIndex,
          image: badge.image,
          title: badge.title,
          ts: Date.now()
        };
        store[badgeId] = entry;
        notifyBadgeUnlocked(badgeId, entry);
      }
      if (typeof window.persistSpeakStores === 'function') {
        window.persistSpeakStores();
      }
      if (typeof window.notifySpeakStoresChange === 'function') {
        window.notifySpeakStoresChange();
      } else {
        window.dispatchEvent(new CustomEvent('app:speak-stores-change'));
      }
      if (typeof window.syncSpeakProgress === 'function') {
        window
          .syncSpeakProgress({
            reason: 'diag-badge-toggle',
            includeSnapshot: true,
            strategy: 'replace'
          })
          .catch(() => {});
      }
      updateSpeakPanels();
      renderBadgePicker();
    });

    freeRideAudioModeEl?.addEventListener('ionChange', (event) => {
      const nextMode = event && event.detail ? event.detail.value : freeRideAudioModeEl.value;
      updateFreeRideAudioModeUi(setFreeRideAudioMode(nextMode));
    });
    freeRideAdvancedToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(freeRideAdvancedToggleEl.checked);
      updateFreeRideAdvancedUi(setFreeRideAdvancedEnabled(nextEnabled));
    });
    freeRideWordTapAudioToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(freeRideWordTapAudioToggleEl.checked);
      updateFreeRideWordTapAudioUi(setFreeRideWordTapAudioEnabled(nextEnabled));
    });
    freeRideCardPaddedToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(freeRideCardPaddedToggleEl.checked);
      updateFreeRideCardPaddedUi(setFreeRideCardPadded(nextEnabled));
    });
    freeRideHeaderColorEl?.addEventListener('ionChange', (event) => {
      const nextColor = event?.detail?.value || freeRideHeaderColorEl.value;
      updateFreeRideHeaderColorUi(setFreeRideHeaderColor(nextColor));
    });
    referenceToolsToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(referenceToolsToggleEl.checked);
      updateReferenceToolsUi(setReferenceToolsEnabled(nextEnabled));
    });
    speakSessionPercentagesToggleEl?.addEventListener('ionChange', (event) => {
      const nextVisible =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(speakSessionPercentagesToggleEl.checked);
      updateSpeakSessionPercentagesUi(setSpeakSessionPercentagesVisible(nextVisible));
    });
    speakPronunciationAvatarModeEl?.addEventListener('change', (event) => {
      const target = event?.target;
      const nextMode =
        target && typeof target.value === 'string'
          ? target.value
          : speakPronunciationAvatarModeEl.value;
      updateSpeakPronunciationAvatarUi(setSpeakPronunciationAvatarMode(nextMode));
    });
    TAB_VISIBILITY_ORDER.forEach((tab) => {
      tabVisibilityToggleEls[tab]?.addEventListener('ionChange', (event) => {
        const nextEnabled =
          event && event.detail && event.detail.checked !== undefined
            ? Boolean(event.detail.checked)
            : Boolean(tabVisibilityToggleEls[tab] && tabVisibilityToggleEls[tab].checked);
        updateTabVisibilityUi(tab, setTabVisibility(tab, nextEnabled));
      });
    });
    chatCommunityToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(chatCommunityToggleEl.checked);
      updateChatCommunityUi(setChatCatbotEnabled(nextEnabled));
    });
    chatChatbotToggleEl?.addEventListener('ionChange', (event) => {
      const nextEnabled =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(chatChatbotToggleEl.checked);
      updateChatChatbotUi(setChatChatbotEnabled(nextEnabled));
    });

    // Login
    const openLoginModal = async () => {
      let modal = document.querySelector('ion-modal.login-modal');
      if (!modal) {
        modal = document.createElement('ion-modal');
        modal.classList.add('login-modal');
        modal.component = 'page-login';
        modal.backdropDismiss = true;
        modal.keepContentsMounted = true;
        const presentingEl = document.querySelector('ion-router-outlet');
        if (presentingEl) {
          modal.presentingElement = presentingEl;
        }
        document.body.appendChild(modal);
      }

      if (modal.presented || modal.isOpen) {
        return;
      }
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
      await modal.present();
    };

    this.querySelector('#diag-login')?.addEventListener('click', () => {
      openLoginModal().catch((err) => {
        console.error('[diag] error abriendo login', err);
      });
    });
    this.querySelector('#diag-logout')?.addEventListener('click', () => {
      if (typeof window.setUser === 'function') {
        window.setUser(null);
      } else {
        window.user = null;
        try {
          localStorage.removeItem('appv5:user');
        } catch (err) {
          console.error('[user] error borrando localStorage', err);
        }
        window.dispatchEvent(new CustomEvent('app:user-change', { detail: null }));
      }
    });

    const premiumPreviewEl = this.querySelector('#diag-premium-preview');
    const updatePremiumPreviewPricing = () => {
      if (!premiumPreviewEl) return;
      const productIds = getPremiumProductIds();
      if (!productIds) return;
      const monthData = getPremiumPriceData(productIds.month);
      const annualData = getPremiumPriceData(productIds.annual);
      const monthPriceEl = premiumPreviewEl.querySelector('[data-premium-price="month"]');
      const annualPriceEl = premiumPreviewEl.querySelector('[data-premium-price="annual"]');
      const monthPeriodEl = premiumPreviewEl.querySelector('[data-premium-plan-period="month"]');
      if (monthData.price && monthPriceEl) monthPriceEl.firstChild.textContent = monthData.price;
      if (annualData.price && annualPriceEl) annualPriceEl.firstChild.textContent = annualData.price;
      if (monthData.price && monthPeriodEl) {
        monthPeriodEl.textContent = `${monthData.price} ${premiumPreviewCopy.monthPeriod}`;
      }
      const annualLabelEl = premiumPreviewEl.querySelector('[data-premium-plan-label="annual"]');
      const annualSaveEl = premiumPreviewEl.querySelector('[data-premium-plan-save="annual"]');
      const annualPeriodEl = premiumPreviewEl.querySelector('[data-premium-plan-period="annual"]');
      const purchaseButton = premiumPreviewEl.querySelector('#diag-premium-preview-cta');
      const pricesReady = monthData.numeric !== null && annualData.numeric !== null;
      if (!pricesReady) {
        if (monthPriceEl) monthPriceEl.firstChild.textContent = premiumPreviewCopy.pricesLoading;
        if (annualPriceEl) annualPriceEl.firstChild.textContent = premiumPreviewCopy.pricesLoading;
      }
      if (purchaseButton) {
        purchaseButton.disabled = !pricesReady;
        purchaseButton.setAttribute('aria-disabled', pricesReady ? 'false' : 'true');
      }
      if (annualLabelEl) annualLabelEl.textContent = premiumPreviewCopy.annual;
      if (annualPeriodEl) {
        annualPeriodEl.textContent = premiumPreviewCopy.annualPeriod;
      }
      if (monthData.numeric !== null && annualData.numeric !== null && annualSaveEl) {
        const saving = Math.max(0, ((monthData.numeric * 12 - annualData.numeric) / (monthData.numeric * 12)) * 100);
        annualSaveEl.textContent = premiumPreviewLocale === 'es'
          ? `Ahorra un ${saving.toFixed(2)} %`
          : `Save ${saving.toFixed(2)}%`;
      }
    };
    this._premiumPreviewPricingHandler = updatePremiumPreviewPricing;
    window.addEventListener('app:iap-store-event', this._premiumPreviewPricingHandler);
    updatePremiumPreviewPricing();
    const closePremiumPreview = () => {
      if (!premiumPreviewEl) return;
      const dismissDiagnostics = premiumPreviewEl.dataset.dismissDiagnosticsOnClose === 'true';
      const detached = premiumPreviewEl.dataset.premiumPreviewDetached === 'true';
      premiumPreviewEl.hidden = true;
      premiumPreviewEl.classList.remove('is-visible');
      delete premiumPreviewEl.dataset.dismissDiagnosticsOnClose;
      delete premiumPreviewEl.dataset.premiumPreviewDetached;
      const modal = premiumPreviewEl.closest('ion-modal');
      if (dismissDiagnostics) {
        if (modal) delete modal.dataset.openPremiumPreview;
        if (detached && premiumPreviewEl._premiumPreviewParent) {
          premiumPreviewEl._premiumPreviewParent.appendChild(premiumPreviewEl);
          premiumPreviewEl._premiumPreviewOwner?.disconnectedCallback?.();
          premiumPreviewEl._premiumPreviewParent = null;
          premiumPreviewEl._premiumPreviewOwner = null;
        } else {
          modal?.dismiss?.().catch(() => {});
        }
      }
    };
    this.querySelector('#diag-open-premium-screen')?.addEventListener('click', () => {
      if (!premiumPreviewEl) return;
      premiumPreviewEl.hidden = false;
      requestAnimationFrame(() => premiumPreviewEl.classList.add('is-visible'));
    });
    premiumPreviewEl?.querySelectorAll('[data-premium-close="true"]').forEach((el) => {
      el.addEventListener('click', closePremiumPreview);
    });
    premiumPreviewEl?.querySelectorAll('[data-premium-plan]').forEach((planEl) => {
      planEl.addEventListener('click', () => {
        premiumPreviewEl.querySelectorAll('[data-premium-plan]').forEach((candidate) => {
          const selected = candidate === planEl;
          candidate.classList.toggle('is-selected', selected);
          candidate.setAttribute('aria-checked', selected ? 'true' : 'false');
        });
      });
    });
    this.querySelector('#diag-premium-preview-cta')?.addEventListener('click', (event) => {
      event.preventDefault();
      const productIds = getPremiumProductIds();
      const selectedPlan = premiumPreviewEl?.querySelector('[data-premium-plan].is-selected')?.dataset.premiumPlan || 'annual';
      const productId = productIds ? (productIds[selectedPlan] || productIds.annual || '') : '';
      const isProductionPaywall = premiumPreviewEl?.dataset.dismissDiagnosticsOnClose === 'true';
      if (isProductionPaywall) {
        window.recordPaywallEvent?.('paywall_purchase_intent', {
          source: 'paywall_cta',
          selected_plan: selectedPlan,
          product_id: productId
        });
      }
      if (!productIds) {
        window.presentAppToast?.(premiumPreviewCopy.purchaseUnavailable);
        closePremiumPreview();
        return;
      }
      try {
        const product = getPremiumProduct(productId);
        const store = window.CdvPurchase && window.CdvPurchase.store;
        const owned = Boolean(
          product && product.owned === true
        ) || Boolean(
          product && store && typeof store.owned === 'function' && store.owned(product)
        ) || hasPremiumPurchaseHistory(productId, product, store);
        if (owned) {
          window.presentAppToast?.(premiumPreviewCopy.purchaseAlreadyOwned);
          closePremiumPreview();
          return;
        }
        if (
          typeof window.IAPbuyProduct !== 'function' ||
          !window.CdvPurchase ||
          !window.CdvPurchase.store ||
          !product
        ) {
          window.presentAppToast?.(premiumPreviewCopy.purchaseUnavailable);
        } else {
          window.IAPbuyProduct(productId);
        }
      } catch (err) {
        window.presentAppToast?.(
          `${premiumPreviewCopy.purchaseError}: ${err && err.message ? err.message : String(err)}`
        );
      }
      closePremiumPreview();
    });
    this.querySelector('#diag-premium-restore-purchases')?.addEventListener('click', () => {
      try {
        if (
          typeof window.IAPrestorePurchases === 'function' &&
          window.CdvPurchase &&
          window.CdvPurchase.store &&
          typeof window.CdvPurchase.store.restorePurchases === 'function'
        ) {
          window.IAPrestorePurchases();
          window.presentAppToast?.(premiumPreviewCopy.restoreStarted);
          closePremiumPreview();
        } else {
          window.presentAppToast?.(premiumPreviewCopy.restoreUnavailable);
          closePremiumPreview();
        }
      } catch (err) {
        window.presentAppToast?.(
          `${premiumPreviewCopy.restoreError}: ${err && err.message ? err.message : String(err)}`
        );
        closePremiumPreview();
      }
    });
    premiumPreviewEl?.querySelectorAll('[data-premium-url]').forEach((button) => {
      button.addEventListener('click', () => {
        const url = String(button.dataset.premiumUrl || '').trim();
        if (!url) return;
        window.open(url, window.Capacitor ? '_system' : '_blank');
      });
    });

    this.querySelector('#diag-speak-refresh')?.addEventListener('click', () => {
      updateSpeakPanels();
      updateContentSourcePanel();
    });
    this.querySelector('#diag-iap-refresh')?.addEventListener('click', () => {
      try {
        setIapLastAction({
          label: 'refresh store',
          status: 'running',
          type: 'manual-refresh'
        });
        if (typeof window.IAPUpdate === 'function') {
          window.IAPUpdate();
        } else if (typeof window.IAPRefresh === 'function') {
          window.IAPRefresh();
        } else if (
          window.CdvPurchase &&
          window.CdvPurchase.store &&
          typeof window.CdvPurchase.store.update === 'function'
        ) {
          if (typeof window.emitIapStoreEvent === 'function') {
            window.emitIapStoreEvent('refresh-requested', null, { source: 'diagnostics-fallback' });
          }
          const result = window.CdvPurchase.store.update();
          if (result && typeof result.then === 'function') {
            result
              .then(() => {
                if (typeof window.emitIapStoreEvent === 'function') {
                  window.emitIapStoreEvent('refresh-call-result', null, {
                    source: 'diagnostics-fallback',
                    success: true
                  });
                }
              })
              .catch((err) => {
                if (typeof window.emitIapStoreEvent === 'function') {
                  window.emitIapStoreEvent('refresh-call-result', null, {
                    source: 'diagnostics-fallback',
                    success: false,
                    error: err && err.message ? err.message : String(err)
                  });
                }
              });
          } else if (typeof window.emitIapStoreEvent === 'function') {
            window.emitIapStoreEvent('refresh-call-result', null, {
              source: 'diagnostics-fallback',
              success: true,
              sync: true
            });
          }
        }
      } catch (err) {
        setIapLastAction({
          label: 'refresh store',
          status: 'failed',
          type: 'manual-refresh'
        });
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error refrescando IAP: ${err.message || String(err)}`;
        }
      }
      setTimeout(() => {
        renderIapState();
      }, 1200);
    });
    this.querySelector('#diag-iap-test-premium')?.addEventListener('click', () => {
      const testResult = {
        register_ok: true,
        purchase_id: `diagnostics-test-${Date.now()}`,
        purchase_expires: new Date('2099-12-31T23:59:59Z').getTime(),
        purchase_expires_human: '2099-12-31T23:59:59.000Z',
        source: 'diagnostics-test'
      };
      if (typeof window._trigger_gotPremium === 'function') {
        window._trigger_gotPremium(testResult);
        setIapLastAction({
          label: 'test trigger premium',
          status: 'success',
          type: 'diagnostics-test'
        });
        if (iapStatusEl) {
          iapStatusEl.textContent = 'Premium activado localmente mediante _trigger_gotPremium (prueba).';
        }
        renderIapState();
      } else if (iapStatusEl) {
        setIapLastAction({
          label: 'test trigger premium',
          status: 'failed',
          type: 'diagnostics-test'
        });
        iapStatusEl.textContent = '_trigger_gotPremium no está disponible.';
      }
    });
    this.querySelector('#diag-iap-restore')?.addEventListener('click', () => {
      try {
        setIapLastAction({
          label: 'restore purchases',
          status: 'running',
          type: 'manual-restore'
        });
        if (
          typeof window.IAPrestorePurchases === 'function' &&
          window.CdvPurchase &&
          window.CdvPurchase.store &&
          typeof window.CdvPurchase.store.restorePurchases === 'function'
        ) {
          window.IAPrestorePurchases();
          if (iapStatusEl) iapStatusEl.textContent = 'Restore purchases lanzado.';
        } else if (iapStatusEl) {
          iapStatusEl.textContent = 'IAPrestorePurchases no está disponible.';
        }
      } catch (err) {
        setIapLastAction({
          label: 'restore purchases',
          status: 'failed',
          type: 'manual-restore'
        });
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error en restore purchases: ${err.message || String(err)}`;
        }
      }
      setTimeout(() => {
        renderIapState();
      }, 1200);
      setTimeout(() => {
        renderIapState();
      }, 3000);
    });
    this.querySelector('#diag-iap-copy')?.addEventListener('click', async () => {
      const text = JSON.stringify(buildIapExportPayload(), null, 2);
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          if (iapStatusEl) iapStatusEl.textContent = 'Estado IAP copiado al portapapeles.';
        } else if (iapStatusEl) {
          iapStatusEl.textContent = 'Clipboard API no disponible en este entorno.';
        }
      } catch (err) {
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error copiando estado IAP: ${err.message || String(err)}`;
        }
      }
    });
    this.querySelector('#diag-iap-copy-store')?.addEventListener('click', async () => {
      const text = JSON.stringify(buildIapStoreDump(), null, 2);
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
          if (iapStatusEl) iapStatusEl.textContent = 'Dump técnico de store IAP copiado al portapapeles.';
        } else if (iapStatusEl) {
          iapStatusEl.textContent = 'Clipboard API no disponible en este entorno.';
        }
      } catch (err) {
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error copiando dump store IAP: ${err.message || String(err)}`;
        }
      }
    });
    this.querySelector('#diag-iap-copy-support')?.addEventListener('click', async () => {
      try {
        if (typeof window.copyIapSupportPayload === 'function') {
          await window.copyIapSupportPayload();
          if (iapStatusEl) iapStatusEl.textContent = 'Datos de soporte IAP copiados al portapapeles.';
          if (typeof window.presentAppToast === 'function') {
            window.presentAppToast('Datos de soporte IAP copiados');
          }
        } else if (iapStatusEl) {
          iapStatusEl.textContent = 'Helper de soporte IAP no disponible.';
        }
      } catch (err) {
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error copiando datos de soporte IAP: ${err.message || String(err)}`;
        }
      }
    });
    this.querySelector('#diag-iap-mail-support')?.addEventListener('click', () => {
      try {
        if (typeof window.openIapSupportMail === 'function') {
          window.openIapSupportMail();
          if (iapStatusEl) iapStatusEl.textContent = 'Abriendo mail con datos de soporte IAP.';
        } else if (iapStatusEl) {
          iapStatusEl.textContent = 'Helper de mail soporte IAP no disponible.';
        }
      } catch (err) {
        if (iapStatusEl) {
          iapStatusEl.textContent = `Error abriendo mail soporte IAP: ${err.message || String(err)}`;
        }
      }
    });
    this.querySelector('#diag-iap-clear-timeline')?.addEventListener('click', () => {
      const state = ensureIapDiagnosticsState();
      state.history = [];
      state.lastBackend = null;
      if (iapStatusEl) iapStatusEl.textContent = 'Timeline IAP limpiado.';
      renderIapState();
    });
    this.querySelector('#diag-iap-clear-local')?.addEventListener('click', () => {
      if (typeof window.clearLocalPurchaseState === 'function') {
        window.clearLocalPurchaseState();
      } else {
        try {
          localStorage.removeItem('_purchase_expires');
          localStorage.removeItem('_purchase_expires_human');
          localStorage.removeItem('_purchase_user_id');
          localStorage.removeItem('appv5:last-got-premium-result');
        } catch (err) {
          console.error('[diag] error limpiando premium local', err);
        }
      }
      if (iapStatusEl) iapStatusEl.textContent = 'Estado premium local eliminado.';
      renderIapState();
    });
    this.querySelector('#diag-iap-reread')?.addEventListener('click', () => {
      if (iapStatusEl) iapStatusEl.textContent = 'Estado IAP releído desde memoria y localStorage.';
      renderIapState();
    });
    this.querySelector('#diag-speak-seed')?.addEventListener('click', () => {
      seedSpeakStores();
    });
    this.querySelector('#diag-speak-reset')?.addEventListener('click', () => {
      resetSpeakStores();
    });
    this.querySelector('#diag-talk-refresh')?.addEventListener('click', () => {
      updateTalkPanels();
    });
    this.querySelector('#diag-talk-reset')?.addEventListener('click', () => {
      resetTalkTimelines();
    });
    this.querySelector('#diag-usage-refresh')?.addEventListener('click', () => {
      refreshUserUsage();
    });
    usageLimitSaveBtn?.addEventListener('click', () => {
      submitUsageLimit(getUsageLimitInputValue());
    });
    usageLimitClearBtn?.addEventListener('click', () => {
      submitUsageLimit(0);
    });
    this.querySelector('#diag-tts-usage-refresh')?.addEventListener('click', () => {
      refreshTtsUserUsage();
    });
    ttsUsageLimitSaveBtn?.addEventListener('click', () => {
      submitTtsUsageLimit(getTtsUsageLimitInputValue());
    });
    ttsUsageLimitClearBtn?.addEventListener('click', () => {
      submitTtsUsageLimit(0);
    });
    this.querySelector('#diag-pron-usage-refresh')?.addEventListener('click', () => {
      refreshPronUserUsage();
    });
    pronUsageLimitSaveBtn?.addEventListener('click', () => {
      submitPronUsageLimit(getPronUsageLimitInputValue());
    });
    pronUsageLimitClearBtn?.addEventListener('click', () => {
      submitPronUsageLimit(0);
    });
    sfxGreenBtn?.addEventListener('click', () => {
      playSfx('green', 'Green');
    });
    sfxYellowBtn?.addEventListener('click', () => {
      playSfx('yellow', 'Yellow');
    });
    sfxRedBtn?.addEventListener('click', () => {
      playSfx('red', 'Red');
    });
    sfxNotificationBtn?.addEventListener('click', () => {
      playSfx('notification', 'Notification');
    });
    this.querySelector('#diag-notify-generate')?.addEventListener('click', () => {
      generateDemoNotifications();
    });
    this.querySelector('#diag-notify-clear')?.addEventListener('click', () => {
      clearNotifications();
    });
    this.querySelector('#diag-notify-open')?.addEventListener('click', () => {
      if (typeof window.openNotificationsModal === 'function') {
        window.openNotificationsModal();
      }
    });
    renderIapState();

    if (ttsPlayBtn) {
      const ttsSupported =
        typeof window !== 'undefined' &&
        typeof window.speechSynthesis !== 'undefined' &&
        typeof window.SpeechSynthesisUtterance !== 'undefined';
      if (!ttsSupported) {
        ttsPlayBtn.disabled = true;
        setTtsStatus('Web Speech API no disponible en este entorno.');
      } else {
        setTtsStatus('Listo.');
        ttsPlayBtn.addEventListener('click', () => {
          if (ttsPlaying) {
            stopBrowserTts();
            setTtsStatus('Detenido.');
            return;
          }
          const text = String(ttsInputEl ? ttsInputEl.value : '').trim();
          if (!text) {
            setTtsStatus('Introduce un texto para reproducir.');
            return;
          }

          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'en-US';
          utter.rate = 1;
          utter.pitch = 1;
          utter.volume = 1;

          utter.onstart = () => {
            setTtsButtonPlaying(true);
            setTtsStatus('Reproduciendo...');
          };
          utter.onend = () => {
            ttsUtter = null;
            setTtsButtonPlaying(false);
            setTtsStatus('Finalizado.');
          };
          utter.onerror = (event) => {
            ttsUtter = null;
            setTtsButtonPlaying(false);
            const reason = event && event.error ? String(event.error) : 'error desconocido';
            setTtsStatus(`Error TTS: ${reason}`);
          };

          ttsUtter = utter;
          try {
            const started =
              typeof window.speakWebUtterance === 'function'
                ? window.speakWebUtterance(utter)
                : (() => {
                    window.speechSynthesis.cancel();
                    if (typeof window.speechSynthesis.resume === 'function') {
                      window.speechSynthesis.resume();
                    }
                    window.currentUtterance = utter;
                    window.speechSynthesis.speak(utter);
                    return true;
                  })();
            if (!started) {
              ttsUtter = null;
              setTtsButtonPlaying(false);
              setTtsStatus('No se pudo iniciar TTS.');
            }
          } catch (err) {
            ttsUtter = null;
            setTtsButtonPlaying(false);
            setTtsStatus(`Error al iniciar TTS: ${err.message || String(err)}`);
          }
        });
      }
    }

    if (languageDetectBtn) {
      const nativePlugin = window.Capacitor?.Plugins?.P4w4Plugin;
      const canDetectLanguage = nativePlugin && typeof nativePlugin.detectLanguage === 'function';
      if (!canDetectLanguage) {
        languageDetectBtn.disabled = true;
        setLanguageStatus('Detección nativa no disponible en este entorno.');
        setLanguageOutput('');
      } else {
        setLanguageStatus('Listo.');
        languageDetectBtn.addEventListener('click', async () => {
          const text = String(languageInputEl ? languageInputEl.value : '').trim();
          if (!text) {
            setLanguageStatus('Introduce un texto para detectar el idioma.');
            setLanguageOutput('');
            return;
          }

          languageDetectBtn.disabled = true;
          setLanguageStatus('Detectando...');
          try {
            const result = await nativePlugin.detectLanguage({ text });
            setLanguageOutput(formatLanguageDetectionResult(result));
            if (!result || result.available === false) {
              setLanguageStatus('Detector no disponible en este entorno.');
            } else if (result.dominantLanguage) {
              const confidence = Number(result.confidence || 0);
              setLanguageStatus(
                `Idioma dominante: ${result.dominantLanguage}${confidence > 0 ? ` (${formatLanguageConfidence(confidence)})` : ''}`
              );
            } else {
              setLanguageStatus('No se pudo determinar un idioma dominante.');
            }
          } catch (err) {
            setLanguageStatus(`Error detectando idioma: ${err.message || String(err)}`);
            setLanguageOutput('');
          } finally {
            languageDetectBtn.disabled = false;
          }
        });
      }
    }

    renderTranslationCapabilities();
    translationCapabilitiesRefreshBtn?.addEventListener('click', () => {
      if (translationCapabilitiesRefreshBtn) translationCapabilitiesRefreshBtn.disabled = true;
      refreshTranslationCapabilities({ force: true })
        .catch(() => {})
        .finally(() => {
          renderTranslationCapabilities();
          if (translationCapabilitiesRefreshBtn) translationCapabilitiesRefreshBtn.disabled = false;
        });
    });
    this._translationCapabilitiesHandler = () => {
      if (!this.isConnected) return;
      renderTranslationCapabilities();
    };
    window.addEventListener(TRANSLATION_CAPABILITIES_EVENT, this._translationCapabilitiesHandler);
    if (getTranslationCapabilities().checkedAt <= 0) {
      refreshTranslationCapabilities().catch(() => {});
    }

    {
      const nativePlugin = window.Capacitor?.Plugins?.P4w4Plugin;
      const canTranslate = nativePlugin && typeof nativePlugin.translateText === 'function';
      const canCheckStatus = nativePlugin && typeof nativePlugin.getTranslationStatus === 'function';
      const nativeTranslationTimeoutMs = 120000;
      const setButtonsDisabled = (disabled) => {
        if (nativeTranslationStatusBtn) nativeTranslationStatusBtn.disabled = Boolean(disabled) || !canCheckStatus;
        if (nativeTranslationRunBtn) nativeTranslationRunBtn.disabled = Boolean(disabled) || !canTranslate;
      };
      const withNativeTranslationTimeout = (promise, fallback) =>
        Promise.race([
          promise,
          new Promise((resolve) => {
            setTimeout(
              () =>
                resolve({
                  ...(fallback || {}),
                  available: false,
                  translatedText: '',
                  reason: 'native_translation_timeout'
                }),
              nativeTranslationTimeoutMs
            );
          })
        ]);
      const renderMissingPlugin = () => {
        setButtonsDisabled(false);
        if (!nativePlugin) {
          setNativeTranslationStatus('Plugin P4w4Plugin no disponible en este entorno.');
        } else if (!canTranslate) {
          setNativeTranslationStatus('Método translateText no disponible en P4w4Plugin.');
        } else if (!canCheckStatus) {
          setNativeTranslationStatus('translateText disponible, getTranslationStatus no disponible.');
        }
      };
      const runNativeTranslationStatus = async () => {
        if (!canCheckStatus) {
          renderMissingPlugin();
          return;
        }
        setButtonsDisabled(true);
        setNativeTranslationStatus('Comprobando disponibilidad...');
        try {
          const result = await nativePlugin.getTranslationStatus({
            sourceLanguage: 'es',
            targetLanguage: 'en'
          });
          setNativeTranslationOutput(formatNativeTranslationResult(result));
          if (result && result.available === true) {
            setNativeTranslationStatus(`Disponible: ${result.engine || 'native'} es → en.`);
          } else if (
            result &&
            String(result.reason || '').trim() === 'language_status_unknown_pre26'
          ) {
            setNativeTranslationStatus(
              'Par soportado (iOS < 26), pero el sistema no expone si el modelo está instalado.'
            );
          } else if (
            result &&
            (String(result.reason || '').trim() === 'language_status_supported' ||
              String(result.languageStatus || '').trim() === 'supported')
          ) {
            setNativeTranslationStatus(
              'Par soportado pero modelo no instalado en el dispositivo (status: supported).'
            );
          } else {
            setNativeTranslationStatus(
              `No disponible: ${(result && result.reason) || 'sin motivo reportado'}.`
            );
          }
        } catch (err) {
          setNativeTranslationStatus(`Error comprobando disponibilidad: ${err.message || String(err)}`);
          setNativeTranslationOutput('');
        } finally {
          setButtonsDisabled(false);
        }
      };
      const runNativeTranslationTest = async () => {
        if (!canTranslate) {
          renderMissingPlugin();
          return;
        }
        const text = String(nativeTranslationInputEl ? nativeTranslationInputEl.value : '').trim();
        if (!text) {
          setNativeTranslationStatus('Introduce texto en español para traducir.');
          setNativeTranslationOutput('');
          return;
        }

        setButtonsDisabled(true);
        setNativeTranslationStatus('Traduciendo localmente...');
        try {
          const startedAt = performance.now();
          const result = await withNativeTranslationTimeout(
            nativePlugin.translateText({
              text,
              sourceLanguage: 'es',
              targetLanguage: 'en'
            }),
            {
              sourceLanguage: 'es',
              targetLanguage: 'en',
              sourceText: text,
              engine: 'native'
            }
          );
          const elapsedMs = Math.round(performance.now() - startedAt);
          setNativeTranslationOutput(formatNativeTranslationResult({ ...(result || {}), elapsedMs }));
          const translatedText = String(
            result && (result.translatedText || result.translated_text || '')
          ).trim();
          if (result && result.available === true && translatedText) {
            setNativeTranslationStatus(`OK local en ${elapsedMs} ms.`);
          } else {
            setNativeTranslationStatus(
              `Sin traducción local en ${elapsedMs} ms: ${(result && result.reason) || 'sin motivo reportado'}.`
            );
          }
        } catch (err) {
          setNativeTranslationStatus(`Error traduciendo localmente: ${err.message || String(err)}`);
          setNativeTranslationOutput('');
        } finally {
          setButtonsDisabled(false);
        }
      };

      if (nativeTranslationStatusBtn || nativeTranslationRunBtn) {
        if (!nativePlugin || !canTranslate || !canCheckStatus) {
          renderMissingPlugin();
        } else {
          setNativeTranslationStatus('Listo. Pendiente de prueba nativa.');
          runNativeTranslationStatus().catch((err) => {
            setNativeTranslationStatus(`Error comprobando disponibilidad: ${err.message || String(err)}`);
          });
        }
        nativeTranslationStatusBtn?.addEventListener('click', runNativeTranslationStatus);
        nativeTranslationRunBtn?.addEventListener('click', runNativeTranslationTest);
      }
    }

    if (chromeTranslationStatusBtn || chromeTranslationRunBtn) {
      const setChromeTranslationStatus = (text) => {
        if (chromeTranslationStatusEl) chromeTranslationStatusEl.textContent = text || '';
      };
      const setChromeTranslationOutput = (value) => {
        if (chromeTranslationOutputEl) chromeTranslationOutputEl.textContent = value || '';
      };
      const w = typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : {});

      const chromeApi = resolveChromeTranslatorApi();
      const chromeAvailable = Boolean(chromeApi);

      const TranslatorCls = w.Translator;
      const diagInfo = {
        'self.translation': typeof w.translation,
        'self.ai': typeof w.ai,
        'self.Translator': typeof TranslatorCls,
        'Translator.canTranslate': TranslatorCls && typeof TranslatorCls.canTranslate,
        'Translator.availability': TranslatorCls && typeof TranslatorCls.availability,
        'Translator.create': TranslatorCls && typeof TranslatorCls.create,
        detected: chromeApi ? chromeApi.type : 'none',
        isNative: Boolean(w.Capacitor && (typeof w.Capacitor.isNativePlatform === 'function'
          ? w.Capacitor.isNativePlatform()
          : w.Capacitor.platform === 'ios' || w.Capacitor.platform === 'android'))
      };

      if (!chromeAvailable) {
        setChromeTranslationStatus('Chrome Translator API no detectada. Ver diagnóstico abajo.');
        setChromeTranslationOutput(JSON.stringify(diagInfo, null, 2));
        if (chromeTranslationStatusBtn) chromeTranslationStatusBtn.disabled = false;
        if (chromeTranslationRunBtn) chromeTranslationRunBtn.disabled = true;
      } else {
        setChromeTranslationStatus(`API detectada (${chromeApi.type}). Pendiente de prueba.`);
      }

      const runChromeTranslationStatus = async () => {
        setChromeTranslationOutput(JSON.stringify(diagInfo, null, 2));
        if (!chromeAvailable) {
          setChromeTranslationStatus('API no detectada. Activa chrome://flags/#translation-api y reinicia Chrome.');
          return;
        }
        setChromeTranslationStatus('Comprobando disponibilidad es → en...');
        try {
          const availability = await chromeApi.canTranslate({ sourceLanguage: 'es', targetLanguage: 'en' });
          setChromeTranslationOutput(JSON.stringify({ ...diagInfo, availability }, null, 2));
          if (availability === 'readily') {
            setChromeTranslationStatus('Disponible (readily): modelo descargado y listo.');
          } else if (availability === 'after-download') {
            setChromeTranslationStatus('Disponible tras descarga (after-download).');
          } else {
            setChromeTranslationStatus(`No disponible para es → en: ${availability}`);
          }
        } catch (err) {
          setChromeTranslationStatus(`Error comprobando disponibilidad: ${err.message || String(err)}`);
          setChromeTranslationOutput(JSON.stringify(diagInfo, null, 2));
        }
      };

      const runChromeTranslationTest = async () => {
        if (!chromeAvailable) return;
        const text = String(chromeTranslationInputEl ? chromeTranslationInputEl.value : '').trim();
        if (!text) {
          setChromeTranslationStatus('Introduce texto para traducir.');
          return;
        }
        if (chromeTranslationStatusBtn) chromeTranslationStatusBtn.disabled = true;
        if (chromeTranslationRunBtn) chromeTranslationRunBtn.disabled = true;
        setChromeTranslationStatus('Traduciendo con Chrome AI...');
        setChromeTranslationOutput('');
        try {
          const startedAt = performance.now();
          const availability = await chromeApi.canTranslate({ sourceLanguage: 'es', targetLanguage: 'en' });
          if (!availability || availability === 'no') {
            setChromeTranslationStatus('Par es → en no soportado por Chrome AI.');
            return;
          }
          const translator = await chromeApi.createTranslator({ sourceLanguage: 'es', targetLanguage: 'en' });
          const translated = await translator.translate(text);
          const elapsedMs = Math.round(performance.now() - startedAt);
          const result = { type: chromeApi.type, availability, sourceText: text, translatedText: String(translated || '').trim(), elapsedMs };
          setChromeTranslationOutput(JSON.stringify(result, null, 2));
          setChromeTranslationStatus(`OK en ${elapsedMs} ms (${availability}).`);
        } catch (err) {
          setChromeTranslationStatus(`Error: ${err.message || String(err)}`);
        } finally {
          if (chromeTranslationStatusBtn) chromeTranslationStatusBtn.disabled = false;
          if (chromeTranslationRunBtn) chromeTranslationRunBtn.disabled = false;
        }
      };

      chromeTranslationStatusBtn?.addEventListener('click', runChromeTranslationStatus);
      chromeTranslationRunBtn?.addEventListener('click', runChromeTranslationTest);
    }

    {
      const inputEl = this.querySelector('#diag-opusmt-translation-input');
      const statusBtn = this.querySelector('#diag-opusmt-translation-status');
      const loadBtn = this.querySelector('#diag-opusmt-translation-load');
      const runBtn = this.querySelector('#diag-opusmt-translation-run');
      const statusEl = this.querySelector('#diag-opusmt-translation-status-text');
      const outputEl = this.querySelector('#diag-opusmt-translation-output');
      const isOnline = () => navigator.onLine !== false;
      const getWorkerStateSummary = () => {
        const status = translationWorkerClient.status;
        if (status === 'ready') {
          return isOnline()
            ? 'Cacheado y listo. Ya puedes traducir.'
            : 'Cacheado y listo sin conexion. Ya puedes traducir.';
        }
        if (status === 'loading') {
          return isOnline()
            ? 'Descargando runtime + modelo...'
            : 'La descarga sigue marcada como loading pero ahora no hay conexion.';
        }
        if (status === 'error') {
          const errorText = String(translationWorkerClient.error || '').trim();
          if (!isOnline()) {
            return 'Error y sin conexion. Si nunca se descargo antes, reconecta y vuelve a intentar.';
          }
          return errorText
            ? `Error previo: ${errorText}`
            : 'Error previo cargando runtime o modelo. Pulsa descargar para reintentar.';
        }
        return isOnline()
          ? 'Sin descargar. Pulsa "Descargar modelo" para bajar runtime + modelo.'
          : 'Sin descargar y sin conexion. Necesitas internet para la primera descarga.';
      };
      const buildWorkerStatePayload = () => ({
        status: translationWorkerClient.status,
        ready: translationWorkerClient.status === 'ready',
        online: isOnline(),
        modelLoaded: translationWorkerClient.status === 'ready',
        modelSource: 'remote-cache',
        runtimeSource: 'cdn-cache',
        lastError: translationWorkerClient.error || ''
      });
      const syncWorkerUi = () => {
        if (statusEl) statusEl.textContent = getWorkerStateSummary();
        if (outputEl) outputEl.textContent = JSON.stringify(buildWorkerStatePayload(), null, 2);
        if (loadBtn) loadBtn.disabled = translationWorkerClient.status === 'loading' || translationWorkerClient.status === 'ready';
        if (statusBtn) statusBtn.disabled = false;
        if (runBtn) runBtn.disabled = translationWorkerClient.status !== 'ready';
      };

      statusBtn?.addEventListener('click', () => {
        syncWorkerUi();
      });

      loadBtn?.addEventListener('click', async () => {
        if (statusEl) statusEl.textContent = 'Descargando runtime + modelo opus-mt...';
        if (loadBtn) loadBtn.disabled = true;
        if (statusBtn) statusBtn.disabled = true;
        if (runBtn) runBtn.disabled = true;
        if (outputEl) outputEl.textContent = JSON.stringify(buildWorkerStatePayload(), null, 2);
        try {
          await loadOpusTranslationCapability();
          syncWorkerUi();
        } catch (err) {
          if (statusEl) statusEl.textContent = `Error cargando modelo: ${err.message || String(err)}`;
          if (outputEl) outputEl.textContent = JSON.stringify(buildWorkerStatePayload(), null, 2);
        } finally {
          syncWorkerUi();
        }
      });

      runBtn?.addEventListener('click', async () => {
        const text = inputEl?.value?.trim();
        if (!text) return;
        if (statusEl) statusEl.textContent = 'Traduciendo...';
        if (outputEl) outputEl.textContent = '';
        if (runBtn) runBtn.disabled = true;
        const t0 = Date.now();
        try {
          const translatedText = await translationWorkerClient.translate(text);
          const ms = Date.now() - t0;
          if (statusEl) statusEl.textContent = `OK en ${ms}ms`;
          if (outputEl) outputEl.textContent = JSON.stringify({ translatedText, engine: 'opus-mt-wasm', ms }, null, 2);
        } catch (err) {
          if (statusEl) statusEl.textContent = `Error: ${err.message}`;
          if (outputEl) outputEl.textContent = String(err);
        } finally {
          if (runBtn) runBtn.disabled = false;
        }
      });

      window.addEventListener('online', syncWorkerUi);
      window.addEventListener('offline', syncWorkerUi);
      syncWorkerUi();
    }

    if (moderationRunBtn) {
      const moderationEndpoint = resolveOpenAIModerationEndpoint();
      if (!moderationEndpoint) {
        moderationRunBtn.disabled = true;
        setModerationStatus('Endpoint de moderación no configurado.');
        setModerationSummary('', true);
        setModerationOutput('');
      } else {
        setModerationStatus('Listo.');
        moderationRunBtn.addEventListener('click', async () => {
          const text = String(moderationInputEl ? moderationInputEl.value : '').trim();
          if (!text) {
            setModerationStatus('Introduce un texto para analizar.');
            setModerationSummary('', true);
            setModerationOutput('');
            return;
          }

          moderationRunBtn.disabled = true;
          setModerationStatus('Consultando moderación...');
          try {
            const startedAt = performance.now();
            const response = await fetch(moderationEndpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...buildUsageHeaders()
              },
              body: JSON.stringify({ text })
            });
            const payload = await response.json().catch(() => ({}));
            const clientElapsedMs = performance.now() - startedAt;
            const result =
              payload && typeof payload === 'object'
                ? {
                    ...payload,
                    timings: {
                      ...(payload.timings || {}),
                      client_ms: Math.round(clientElapsedMs)
                    }
                  }
                : {
                    ok: false,
                    error: `HTTP ${response.status}`,
                    timings: {
                      client_ms: Math.round(clientElapsedMs)
                    }
                  };

            if (!response.ok || result.ok === false) {
              throw new Error(result.error || `HTTP ${response.status}`);
            }

            setModerationSummary(buildModerationSummary(result));
            setModerationOutput(formatModerationResult(result));
            const flagged = result.moderation && result.moderation.flagged ? 'marcado' : 'limpio';
            setModerationStatus(
              `Resultado: ${flagged} · cliente ${formatDurationMs(result.timings && result.timings.client_ms)} · OpenAI ${formatDurationMs(result.timings && result.timings.openai_ms)}`
            );
          } catch (err) {
            setModerationStatus(`Error moderando texto: ${err.message || String(err)}`);
            setModerationSummary('', true);
            setModerationOutput('');
          } finally {
            moderationRunBtn.disabled = false;
          }
        });
      }
    }

    this._diagStopBrowserTts = stopBrowserTts;

  }

  disconnectedCallback() {
    if (this._analyticsStateHandler) {
      window.removeEventListener('app:analytics-state-change', this._analyticsStateHandler);
      this._analyticsStateHandler = null;
    }
    if (this._adMobStateHandler) {
      window.removeEventListener('app:interstitial-state-change', this._adMobStateHandler);
      this._adMobStateHandler = null;
    }
    if (this._adMobConfigHandler) {
      window.removeEventListener('app:interstitial-config-change', this._adMobConfigHandler);
      this._adMobConfigHandler = null;
    }
    if (this._premiumPreviewPricingHandler) {
      window.removeEventListener('app:iap-store-event', this._premiumPreviewPricingHandler);
      this._premiumPreviewPricingHandler = null;
    }
    if (this._diagUnlockTimer) {
      clearInterval(this._diagUnlockTimer);
      this._diagUnlockTimer = null;
    }
    if (this._userHandler) {
      window.removeEventListener('app:user-change', this._userHandler);
      this._userHandler = null;
    }
    if (this._iapHandler) {
      window.removeEventListener('app:iap-premium-change', this._iapHandler);
      this._iapHandler = null;
    }
    if (this._iapStoreEventHandler) {
      window.removeEventListener('app:iap-store-event', this._iapStoreEventHandler);
      this._iapStoreEventHandler = null;
    }
    if (this._speakStoresHandler) {
      window.removeEventListener('app:speak-stores-change', this._speakStoresHandler);
      this._speakStoresHandler = null;
    }
    if (this._notifyHandler) {
      window.removeEventListener('app:notifications-change', this._notifyHandler);
      this._notifyHandler = null;
    }
    if (this._translationCapabilitiesHandler) {
      window.removeEventListener(TRANSLATION_CAPABILITIES_EVENT, this._translationCapabilitiesHandler);
      this._translationCapabilitiesHandler = null;
    }
    if (this._pushTokenHandler) {
      window.removeEventListener('app:push-token-change', this._pushTokenHandler);
      this._pushTokenHandler = null;
    }
    if (this._systemBottomInsetDebugMetricsHandler) {
      window.removeEventListener('resize', this._systemBottomInsetDebugMetricsHandler);
      window.removeEventListener('app:system-insets-change', this._systemBottomInsetDebugMetricsHandler);
      if (window.visualViewport && typeof window.visualViewport.removeEventListener === 'function') {
        window.visualViewport.removeEventListener('resize', this._systemBottomInsetDebugMetricsHandler);
        window.visualViewport.removeEventListener('scroll', this._systemBottomInsetDebugMetricsHandler);
      }
      this._systemBottomInsetDebugMetricsHandler = null;
    }
    if (this._diagStopBrowserTts) {
      this._diagStopBrowserTts();
      this._diagStopBrowserTts = null;
    }
  }
}
 
customElements.define('page-diagnostics', PageDiagnostics);

function collectPlugins() {
  const list = [];
  const caps = safeObj(() => window.Capacitor && window.Capacitor.Plugins);
  const cordovaPlugs = safeObj(() => window.cordova && window.cordova.plugins);

  const seen = new Set();
  const pushUnique = (source, name, plugin) => {
    const key = `${source}:${name}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ idx: list.length, source, name, version: getVersion(plugin) });
  };

  safeKeys(caps).forEach((key) => {
    const plugin = caps[key];
    pushUnique('Capacitor', key, plugin);
  });

  safeKeys(cordovaPlugs).forEach((key) => {
    const plugin = cordovaPlugs[key];
    pushUnique('Cordova', key, plugin);
  });

  // Algunos plugins de Cordova viven en window.plugins o cordova.plugin (singular)
  const cordovaAlt = safeObj(() => window.cordova && window.cordova.plugin);
  safeKeys(cordovaAlt).forEach((key) => {
    const plugin = cordovaAlt[key];
    pushUnique('Cordova', key, plugin);
  });

  const winPlugins = safeObj(() => window.plugins);
  safeKeys(winPlugins).forEach((key) => {
    const plugin = winPlugins[key];
    pushUnique('Cordova', key, plugin);
  });

  // Detecciones manuales de globals típicos (ej. cordova-plugin-purchase)
  if (window.CdvPurchase) pushUnique('Global', 'CdvPurchase', window.CdvPurchase);
  if (window.store) pushUnique('Global', 'store', window.store);

  return list.sort((a, b) => a.name.localeCompare(b.name));
}

function safeObj(fn) {
  try {
    return fn() || {};
  } catch (e) {
    console.error('[diag] error leyendo objeto de plugins', e);
    return {};
  }
}

function safeKeys(obj) {
  try {
    return Object.keys(obj || {});
  } catch (e) {
    console.error('[diag] error iterando plugins', e);
    return [];
  }
}

function getVersion(plugin) {
  if (!plugin) return 'versión n/d';
  try {
    if (typeof plugin.getVersion === 'function') {
      return plugin.getVersion();
    }
    if (typeof plugin.getInfo === 'function') {
      return plugin.getInfo();
    }
    if (plugin.version) return plugin.version;
    if (plugin.pluginVersion) return plugin.pluginVersion;
    if (plugin.sdkVersion) return plugin.sdkVersion;
  } catch (e) {
    return 'versión n/d';
  }
  return 'versión n/d';
}

function formatVersion(version) {
  if (version && typeof version.then === 'function') return 'resolviendo...';
  if (version && typeof version === 'object') return normalizeVersionObject(version);
  return version || 'versión n/d';
}

function resolveVersionsAsync(plugins, root) {
  plugins.forEach((p) => {
    const target = root.querySelector(`li[data-diag-idx="${p.idx}"] span.muted`);
    if (!target) return;

    if (p.version && typeof p.version.then === 'function') {
      p.version
        .then((val) => {
          target.textContent = formatVersion(val);
        })
        .catch(() => {
          target.textContent = 'versión n/d';
        });
    } else {
      target.textContent = formatVersion(p.version);
    }
  });
}

function normalizeVersionObject(obj) {
  // Intentamos extraer un valor reconocible
  const preferredKeys = ['version', 'versionName', 'versionCode', 'versionString', 'appVersion', 'appBuild', 'build', 'bundleVersion'];
  for (const k of preferredKeys) {
    if (obj && Object.prototype.hasOwnProperty.call(obj, k) && obj[k]) {
      return String(obj[k]);
    }
  }
  return JSON.stringify(obj);
}
