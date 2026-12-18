import {
  ensureTrainingData,
  getLocalizedContentField,
  getRoutes,
  getSelection,
  resolveSelection,
  setSelection
} from '../data/training-data.js';
import { getAppLocale, setAppLocale, getActiveLocale, setLocaleOverride } from '../state.js';
import {
  TRAINING_ROADMAP_CHANGE_EVENT,
  getTrainingRoadmapMarkerSize,
  getTrainingRoadmapSpacing,
  isTrainingRoadmapEnabled
} from '../training-roadmap.js';
import { goToSpeak } from '../nav.js';
import { getSpeakSessionAudioPayload } from '../data/speak-audio.js';
import { getPictogramAsset } from '../data/pictogram-images.js?v=3bf8a42d3cff';
import { QUICK_MAP_CHANGED, quickMapEnabled, quickMapState, moduleIllustration } from '../quick-map.js?v=2';
import { QuickPracticeFlow } from '../quick-practice-flow.js?v=34';
import {
  getAppCopyNarrationPayload,
  getHomeCopy,
  getNextLocaleCode,
  getSpeakCopy,
  getSpeakFeedbackPhrases,
  normalizeLocale as normalizeCopyLocale
} from '../content/copy.js';
import { renderAppHeader } from '../components/app-header.js';
import { trackAnalyticsEvent } from '../analytics.js';
import {
  DAILY_CHALLENGE_ENABLED_CHANGE_EVENT,
  DAILY_CHALLENGE_RESET_EVENT,
  isDailyChallengeEnabled,
  getDailyChallengeState,
  setDailyChallengeAssignment,
  setDailyChallengePending
} from '../daily-challenge.js?v=2';
import { createSheetController } from '../sheet-controller.js';
import {
  HERO_MASCOT_FRAMES as PLAN_MASCOT_FRAMES,
  HERO_MASCOT_FRAME_INTERVAL_MS as PLAN_MASCOT_FRAME_INTERVAL_MS,
  HERO_MASCOT_REST_FRAME as PLAN_MASCOT_REST_FRAME,
  HERO_MASCOT_TALK_FRAME_SEQUENCE as PLAN_MASCOT_TALK_FRAME_SEQUENCE,
  preloadHeroMascotFrames
} from '../mascot-frames.js';

const TTS_LANG_BY_LOCALE = {
  es: 'es-ES',
  en: 'en-US'
};

const BROWSER_AUTONARRATION_EXTRA_DELAY_MS = 120;
const SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY = 'appv5:speak-session-percentages-visible';
const HOME_PLAN_AUTONARRATION_PLAYED_KEY = 'appv5:home-plan-auto-narration-played';
const HOME_EXPANDED_ROUTE_KEY = 'appv5:home-expanded-route-id';
const HOME_TRAINING_MODE_KEY = 'appv5:training-mode';
const HOME_QUICK_PRACTICE_PROGRESS_KEY = 'appv5:quick-practice-progress';
const HOME_QUICK_PRACTICE_OWNER_KEY = 'appv5:quick-practice-progress-owner';
const HOME_QUICK_PRACTICE_RESET_AT_KEY = 'appv5:quick-practice-reset-at';
const HOME_STATE_AUTH_SIGNATURE = 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
const HOME_RETURN_SCROLL_KEY = 'appv5:home-return-scroll-top';
const HOME_RETURN_VIEW_KEY = 'appv5:home-return-view-state';
const HOME_RETURN_REVEAL_KEY = 'appv5:home-return-reveal-target';
const HOME_RETURN_RESTORE_DELAYS_MS = [0, 60, 140, 280, 520, 900];
const HOME_HANDLE_HINT_KEY = 'appv5:home-handle-hint-seen';
const HOME_HANDLE_CLICK_FALLBACK_WINDOW_MS = 420;
const HOME_SHEET_EXPANDED_KEY = 'appv5:home-sheet-expanded';
const HOME_SHEET_OFFSET_KEY = 'appv5:home-sheet-expanded-offset';
const isHandleHintSeen = () => {
  try { return Boolean(localStorage.getItem(HOME_HANDLE_HINT_KEY)); } catch (_) { return true; }
};
const FREE_RIDE_HEADER_COLOR_KEY = 'appv5:free-ride-header-color';
const FREE_RIDE_CARD_PADDED_KEY = 'appv5:free-ride-card-padded';
const FREE_RIDE_HEADER_COLOR_VALUES = ['white', 'dark', 'blue'];
const MODULE_AUDIO_ICON = `
  <span class="module-audio-icon" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M4.5 14.5V9.5"></path>
      <path d="M8.5 17.5V6.5"></path>
      <path d="M12.5 20V4"></path>
      <path d="M16.5 16.5V7.5"></path>
      <path d="M20.5 13.5V10.5"></path>
    </svg>
  </span>
`;
const SESSION_CIRCLE_COLORS = [
  '#4A7DFF',
  '#8B5CF6',
  '#F97316',
  '#10B981',
  '#06B6D4',
  '#EC4899',
  '#F59E0B',
  '#6366F1'
];

const escapeHtml = (value) =>
  String(value === undefined || value === null ? '' : value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const getResolvedUserName = (user) => {
  if (!user || typeof user !== 'object') return '';
  const derived = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
  return derived || String(user.name || user.email || user.social_id || '').trim();
};

const getStoredHeaderColor = () => {
  try {
    const raw = String(localStorage.getItem(FREE_RIDE_HEADER_COLOR_KEY) || '').trim().toLowerCase();
    return FREE_RIDE_HEADER_COLOR_VALUES.includes(raw) ? raw : 'blue';
  } catch (_err) {
    return 'blue';
  }
};

const isFreeRideCardPadded = () => {
  try {
    const raw = localStorage.getItem(FREE_RIDE_CARD_PADDED_KEY);
    if (raw === null || raw === undefined || raw === '') return true;
    const normalized = String(raw).trim().toLowerCase();
    return ['1', 'true', 'on', 'yes'].includes(normalized);
  } catch (_err) {
    return true;
  }
};

const isPremiumPlanUser = () => {
  try {
    if (window.user && typeof window.user === 'object' && window.user.premium === true) {
      return true;
    }
    const raw = localStorage.getItem('appv5:user');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && typeof parsed === 'object' && parsed.premium === true);
  } catch (_err) {
    return false;
  }
};

const hashTextToIndex = (text, modulo) => {
  const value = String(text || '').trim();
  if (!value || !modulo) return 0;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % modulo;
};

const shufflePalette = (seed, palette) => {
  const items = Array.isArray(palette) ? palette.slice() : [];
  if (items.length < 2) return items;
  let hash = 2166136261 ^ hashTextToIndex(seed, 0x7fffffff);
  for (let index = items.length - 1; index > 0; index -= 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const swapIndex = Math.abs(hash) % (index + 1);
    const temp = items[index];
    items[index] = items[swapIndex];
    items[swapIndex] = temp;
  }
  return items;
};

class PageHome extends HTMLElement {
  constructor() {
    super();
    this.state = {
      localeOverride: ''
    };
    this.trainingMode = (() => {
      try {
        return localStorage.getItem(HOME_TRAINING_MODE_KEY) === 'guided' ? 'guided' : 'quick';
      } catch (_) {
        return 'quick';
      }
    })();
    this.quickPracticeModuleView = null;
    this.quickPracticeSessionIndex = 0;
    this.quickPracticeModuleMode = 'listen';
    this.quickPracticeProgress = (() => {
      try {
        const parsed = JSON.parse(localStorage.getItem(HOME_QUICK_PRACTICE_PROGRESS_KEY) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_) {
        return {};
      }
    })();
    this._quickPracticeResetAt = (() => {
      try { return Math.max(0, Number(localStorage.getItem(HOME_QUICK_PRACTICE_RESET_AT_KEY)) || 0); }
      catch (_) { return 0; }
    })();
    this._quickPracticeSyncRequestId = 0;
    this.expandedRouteId = (() => { try { const v = localStorage.getItem(HOME_EXPANDED_ROUTE_KEY); return v !== null ? v : null; } catch { return null; } })();
    this.expandedModuleId = '';
    this.currentUiLocale = 'en';
    this.currentPlanMessage = '';
    this.narrationToken = 0;
    this.narrationTimer = null;
    this.initialPlanNarrationStarted = this.hasAutoPlanNarrationPlayed();
    this.browserNarrationRetryAttempts = 0;
    this.browserNarrationRetryHandler = null;
    this.browserNarrationRetryTimer = null;
    this.pendingRoutesCenterScroll = null;
    this.routesCenterScrollTimers = [];
    this.planMascotFrameIndex = PLAN_MASCOT_REST_FRAME;
    this.planMascotFrameTimer = null;
    this.planMascotIsTalking = false;
    this.narrationAudio = null;
    this.planNarrationPromise = null;
    this.homeScrollTop = 0;
    this._homeScrollEl = null;
    this._homeScrollHandler = null;
    this._homeScrollBindToken = 0;
    this._pendingHomeReturnRestoreTimers = [];
    this._activeHomeReturnRestoreTop = null;
    this._pendingHomeReturnRevealTimers = [];
    this._pendingHomeReturnRevealScheduleToken = 0;
    this._renderRAFId = null;
    this._pendingRenderOptions = {};
    this._suppressNextHomeSelectionRender = false;
    this.journeySheetController = createSheetController({
      expandedKey: HOME_SHEET_EXPANDED_KEY,
      offsetKey: HOME_SHEET_OFFSET_KEY,
      getSheetEl: () => this.getJourneySheetEl(),
      getHandleEl: () => this.getJourneySheetHandleEl(),
      getShellEl: () => this.getJourneyShellEl(),
      getTopInset: () => this.getJourneySheetTopInset(),
      getExpandedLabel: () => 'Collapse training card',
      getCollapsedLabel: () => 'Expand training card'
    });
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = 0;
    this.journeySheetDragging = false;
    this._hintWasExpanded = false;
    this.journeySheetPointerId = null;
    this.journeySheetDragStartY = 0;
    this.journeySheetDragStartTranslateY = 0;
    this.journeySheetDragMoved = false;
    this.journeySheetLastPointerUpTs = 0;
    this.layoutSyncTimer = null;
    this.layoutSyncRaf = null;
    this.layoutSyncVersion = 0;
  }

  connectedCallback() {
    this.classList.add('ion-page');
    this.applyHeaderColor(getStoredHeaderColor());
    this.classList.toggle('is-card-padded', isFreeRideCardPadded());
    preloadHeroMascotFrames();
    this.syncQuickPracticeProgressFromBackend();
    this._quickPracticeUserChangeHandler = () => {
      const auth = this.getQuickPracticeAuth();
      if (!auth) {
        // Invalidate requests that started before logout. The next login must
        // fetch the server reset marker before uploading any cached progress.
        this._quickPracticeSyncRequestId += 1;
        this._quickPracticeSyncUserId = null;
        this._quickPracticeSyncPending = false;
        return;
      }
      const owner = localStorage.getItem(HOME_QUICK_PRACTICE_OWNER_KEY);
      if (owner && owner !== auth.id) {
        this.quickPracticeProgress = {};
        this._quickPracticeResetAt = 0;
      }
      this.syncQuickPracticeProgressFromBackend();
    };
    window.addEventListener('app:user-change', this._quickPracticeUserChangeHandler);
    this._quickPracticeOnlineHandler = () => this.syncQuickPracticeProgressToBackend();
    window.addEventListener('online', this._quickPracticeOnlineHandler);
    this.handleSelectionChange = () => {
      if (this._suppressNextHomeSelectionRender) {
        this._suppressNextHomeSelectionRender = false;
        return;
      }
      const pendingViewState = this.applyPendingHomeReturnViewState();
      if (pendingViewState) {
        this.render({ restoreScrollTop: pendingViewState.scrollTop });
        return;
      }
      const restoreScrollTop = this.homeScrollTop;
      const { route, module } = resolveSelection(getSelection());
      if (route) {
        const stored = (() => { try { return localStorage.getItem(HOME_EXPANDED_ROUTE_KEY); } catch { return null; } })();
        if (stored === null) {
          this.expandedRouteId = route.id;
          try { localStorage.setItem(HOME_EXPANDED_ROUTE_KEY, route.id); } catch {}
        }
      }
      if (module) this.expandedModuleId = module.id;
      this.render({ restoreScrollTop });
    };
    window.addEventListener('training:selection-change', this.handleSelectionChange);
    this._rewardsHandler = () => {
      const pendingViewState = this.applyPendingHomeReturnViewState();
      const savedTop = pendingViewState ? pendingViewState.scrollTop : this.getPendingHomeReturnScroll();
      this.render({ restoreScrollTop: savedTop !== null ? savedTop : this.homeScrollTop });
    };
    window.addEventListener('app:speak-stores-change', this._rewardsHandler);
    this._debugHandler = () => this.render();
    window.addEventListener('app:speak-debug', this._debugHandler);
    this._localeHandler = () => {
      if (!this.isConnected) return;
      if (this.normalizeLocale(this.state.localeOverride)) return;
      this.render();
    };
    window.addEventListener('app:locale-change', this._localeHandler);
    this._profileLocaleToggleHandler = () => {
      if (!this.isConnected) return;
      const hasManualOverride = this.normalizeLocale(this.state.localeOverride);
      if (!hasManualOverride) return;
      const baseLocale = this.getBaseLocale();
      const currentUiLocale = this.getUiLocale(baseLocale);
      const nextUiLocale = getNextLocaleCode(currentUiLocale);
      this.state.localeOverride = nextUiLocale === baseLocale ? '' : nextUiLocale;
      this.render();
    };
    window.addEventListener('app:profile-locale-toggle', this._profileLocaleToggleHandler);
    this._headerColorHandler = (event) => {
      if (!this.isConnected) return;
      const color = event?.detail?.color || getStoredHeaderColor();
      this.applyHeaderColor(color);
    };
    window.addEventListener('app:free-ride-header-color-change', this._headerColorHandler);
    this._quickMapChanged = () => {
      if (!this.quickPracticeModuleView) this.render();
    };
    window.addEventListener(QUICK_MAP_CHANGED, this._quickMapChanged);
    this._dailyChallengeEnabledHandler = () => {
      if (!isDailyChallengeEnabled()) {
        this._dailyChallengeActive = null;
        this._dailyChallengeAutoStart = false;
        this.setDailyChallengeFocus(false);
      }
      if (this.isConnected) this.render();
    };
    window.addEventListener(DAILY_CHALLENGE_ENABLED_CHANGE_EVENT, this._dailyChallengeEnabledHandler);
    this._dailyChallengeResetHandler = () => {
      if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
      if (this._quickPracticeWordAudio) {
        this._quickPracticeWordAudio.pause();
        this._quickPracticeWordAudio = null;
      }
      this._dailyChallengeActive = null;
      this._dailyChallengeAutoStart = false;
      this.quickPracticeModuleView = null;
      this.setDailyChallengeFocus(false);
      if (this.isConnected) this.render();
    };
    window.addEventListener(DAILY_CHALLENGE_RESET_EVENT, this._dailyChallengeResetHandler);
    this._dailyPracticeReturnHandler = () => {
      if (!this._dailyChallengeReturnPending) return;
      this._dailyChallengeReturnPending = false;
      if (this.isConnected) this.render();
    };
    window.addEventListener('app:daily-practice-return', this._dailyPracticeReturnHandler);
    this._cardPaddedHandler = (event) => {
      if (!this.isConnected) return;
      const detail = event && event.detail ? event.detail : {};
      const enabled = typeof detail.enabled === 'boolean' ? detail.enabled : isFreeRideCardPadded();
      this.classList.toggle('is-card-padded', enabled);
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      this.applyJourneySheetState({ animate: false, force: true });
      this.scheduleLayoutSync(0);
    };
    window.addEventListener('app:free-ride-card-padded-change', this._cardPaddedHandler);
    this._sessionPercentagesVisibilityHandler = () => {
      if (!this.isConnected) return;
      this.render();
    };
    window.addEventListener(
      'app:speak-session-percentages-visible-change',
      this._sessionPercentagesVisibilityHandler
    );
    this._tabsDidChangeHandler = (event) => {
      const tab = String(event && event.detail ? event.detail.tab || '' : '')
        .trim()
        .toLowerCase();
      if (tab !== 'home') {
        this.setDailyChallengeFocus(false);
        this.clearNarrationTimer();
        this.clearBrowserNarrationRetryTimer();
        this.narrationToken += 1;
        if (this.planMascotIsTalking) {
          this.stopNarrationPlayback().catch(() => {});
        } else {
          this.stopPlanMascotTalk({ settle: true });
        }
        return;
      }
      this.setDailyChallengeFocus(Boolean(isDailyChallengeEnabled() && this._dailyChallengeActive && this.quickPracticeModuleView));
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      this.applyJourneySheetState({ animate: false, force: true });
      this.scheduleLayoutSync(0);
      this.schedulePendingHomeReturnScrollRestore();
    };
    this._tabsEl = this.getTabsEl();
    this._tabsEl?.addEventListener('ionTabsDidChange', this._tabsDidChangeHandler);
    this._appTabChangeHandler = (event) => {
      this._tabsDidChangeHandler(event);
    };
    window.addEventListener('app:tab-change', this._appTabChangeHandler);
    this._routerEl = document.querySelector('ion-router');
    this._routeDidChangeHandler = (event) => {
      const to = String(event && event.detail ? event.detail.to || '' : '').trim();
      if (to !== '/tabs') return;
      if (this._dailyChallengeReturnPending) {
        this._dailyChallengeReturnPending = false;
        this.render();
      }
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      if (this.journeySheetExpandedOffset > 0 && this.journeySheetExpanded) {
        this.journeySheetController.state.offset = this.journeySheetExpandedOffset;
        this.journeySheetController.setExpanded(this.journeySheetExpanded, { animate: false });
      }
      this.applyJourneySheetState({ animate: false, force: true });
      this.schedulePendingHomeReturnScrollRestore();
    };
    this._routerEl?.addEventListener('ionRouteDidChange', this._routeDidChangeHandler);
    this._resizeHandler = () => {
      if (!this.isConnected) return;
      if (document.body?.classList?.contains('app-android-legacy-webview')) return;
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      this.applyJourneySheetState({ animate: false, force: true });
      this.scheduleLayoutSync(0);
    };
    window.addEventListener('resize', this._resizeHandler);
    this._handleHintResetHandler = () => {
      if (this._hintHideTimer) {
        clearTimeout(this._hintHideTimer);
        this._hintHideTimer = null;
      }
      this._hintWasExpanded = false;
      const handleEl = this.getJourneySheetHandleEl();
      const hintEl = handleEl?.querySelector('.handle-hint');
      if (handleEl) handleEl.classList.add('has-hint');
      if (hintEl) {
        hintEl.classList.remove('handle-hint-out');
        hintEl.style.display = '';
        const icon = hintEl.querySelector('ion-icon');
        if (icon) icon.setAttribute('name', 'chevron-up-outline');
      }
    };
    window.addEventListener('app:handle-hint-reset', this._handleHintResetHandler);
    this._trainingRoadmapHandler = () => {
      if (this.isConnected) this.render();
    };
    window.addEventListener(TRAINING_ROADMAP_CHANGE_EVENT, this._trainingRoadmapHandler);
    this._layoutViewportHandler = () => {
      if (!this.isConnected) return;
      if (document.body?.classList?.contains('app-android-legacy-webview')) return;
      this.scheduleLayoutSync(0);
    };
    if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', this._layoutViewportHandler);
      window.visualViewport.addEventListener('scroll', this._layoutViewportHandler);
    }
    if (this.isTabActive('home')) {
      this.scheduleLayoutSync(0);
    }
    this.render();
  }

  disconnectedCallback() {
    this.setDailyChallengeFocus(false);
    this._quickPracticeFlow?.destroy();
    this._quickPracticeFlow = null;
    this.classList.remove('qp7-active');
    this.closest('tabs-page')?.classList.remove('quick-practice-focus');
    window.removeEventListener(QUICK_MAP_CHANGED, this._quickMapChanged);
    if (this._dailyChallengeEnabledHandler) window.removeEventListener(DAILY_CHALLENGE_ENABLED_CHANGE_EVENT, this._dailyChallengeEnabledHandler);
    if (this._dailyChallengeResetHandler) window.removeEventListener(DAILY_CHALLENGE_RESET_EVENT, this._dailyChallengeResetHandler);
    if (this._dailyPracticeReturnHandler) window.removeEventListener('app:daily-practice-return', this._dailyPracticeReturnHandler);
    if (this._quickPracticeUserChangeHandler) window.removeEventListener('app:user-change', this._quickPracticeUserChangeHandler);
    if (this._quickPracticeOnlineHandler) window.removeEventListener('online', this._quickPracticeOnlineHandler);
    if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
    if (this._quickPracticeWordAudio) {
      this._quickPracticeWordAudio.pause();
      this._quickPracticeWordAudio = null;
    }
    if (this._hintHideTimer) {
      clearTimeout(this._hintHideTimer);
      this._hintHideTimer = null;
    }
    if (this.handleSelectionChange) {
      window.removeEventListener('training:selection-change', this.handleSelectionChange);
    }
    if (this._rewardsHandler) {
      window.removeEventListener('app:speak-stores-change', this._rewardsHandler);
    }
    if (this._debugHandler) {
      window.removeEventListener('app:speak-debug', this._debugHandler);
    }
    if (this._localeHandler) {
      window.removeEventListener('app:locale-change', this._localeHandler);
    }
    if (this._profileLocaleToggleHandler) {
      window.removeEventListener('app:profile-locale-toggle', this._profileLocaleToggleHandler);
    }
    if (this._headerColorHandler) {
      window.removeEventListener('app:free-ride-header-color-change', this._headerColorHandler);
      this._headerColorHandler = null;
    }
    if (this._cardPaddedHandler) {
      window.removeEventListener('app:free-ride-card-padded-change', this._cardPaddedHandler);
      this._cardPaddedHandler = null;
    }
    if (this._sessionPercentagesVisibilityHandler) {
      window.removeEventListener(
        'app:speak-session-percentages-visible-change',
        this._sessionPercentagesVisibilityHandler
      );
    }
    if (this._tabsDidChangeHandler) {
      if (this._tabsEl) {
        this._tabsEl.removeEventListener('ionTabsDidChange', this._tabsDidChangeHandler);
      }
      this._tabsEl = null;
      this._tabsDidChangeHandler = null;
    }
    if (this._appTabChangeHandler) {
      window.removeEventListener('app:tab-change', this._appTabChangeHandler);
      this._appTabChangeHandler = null;
    }
    if (this._routeDidChangeHandler) {
      this._routerEl?.removeEventListener('ionRouteDidChange', this._routeDidChangeHandler);
      this._routeDidChangeHandler = null;
      this._routerEl = null;
    }
    if (this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._resizeHandler = null;
    }
    if (this._handleHintResetHandler) {
      window.removeEventListener('app:handle-hint-reset', this._handleHintResetHandler);
      this._handleHintResetHandler = null;
    }
    if (this._trainingRoadmapHandler) {
      window.removeEventListener(TRAINING_ROADMAP_CHANGE_EVENT, this._trainingRoadmapHandler);
      this._trainingRoadmapHandler = null;
    }
    if (this._layoutViewportHandler) {
      if (window.visualViewport && typeof window.visualViewport.removeEventListener === 'function') {
        window.visualViewport.removeEventListener('resize', this._layoutViewportHandler);
        window.visualViewport.removeEventListener('scroll', this._layoutViewportHandler);
      }
      this._layoutViewportHandler = null;
    }
    if (this._renderRAFId) {
      cancelAnimationFrame(this._renderRAFId);
      this._renderRAFId = null;
    }
    this.clearRoutesCenterScrollTimers();
    this.detachHomeScrollTracking();
    this.clearPendingHomeReturnScrollRestoreTimers();
    this._activeHomeReturnRestoreTop = null;
    this.clearPendingHomeReturnRevealTimers();
    this.cancelJourneySheetDrag();
    this.clearLayoutSync();
    this.stopPlanMascotTalk({ settle: true });
    this.clearNarrationTimer();
    this.stopNarration().catch(() => {});
  }

  getQuickPracticeAuth() {
    let user = window.user || null;
    if (!user) {
      try { user = JSON.parse(localStorage.getItem('appv5:user') || 'null'); } catch (_) {}
    }
    return user && user.id !== undefined && user.id !== null && user.token
      ? { id: String(user.id), token: String(user.token) } : null;
  }

  mergeQuickPracticeProgress(...sources) {
    const merged = {};
    for (const source of sources) {
      const sessions = source && source.sessions && typeof source.sessions === 'object' ? source.sessions : source;
      if (!sessions || typeof sessions !== 'object' || Array.isArray(sessions)) continue;
      for (const [key, value] of Object.entries(sessions)) {
        if (!value || typeof value !== 'object') continue;
        const previous = merged[key];
        const next = { completed: Boolean(value.completed), firstTry: Math.max(0, Number(value.firstTry) || 0),
          lastPlayedAt: Math.max(0, Number(value.lastPlayedAt) || 0) };
        if (!previous || next.lastPlayedAt >= previous.lastPlayedAt) {
          merged[key] = next;
        }
      }
    }
    return merged;
  }

  async syncQuickPracticeProgressFromBackend() {
    const auth = this.getQuickPracticeAuth();
    const endpoint = window.trainingStateConfig && window.trainingStateConfig.quickPlayEndpoint;
    if (!auth || !endpoint || this._quickPracticeSyncUserId === auth.id) return;
    this._quickPracticeSyncUserId = auth.id;
    const requestId = ++this._quickPracticeSyncRequestId;
    try {
      const owner = localStorage.getItem(HOME_QUICK_PRACTICE_OWNER_KEY);
      if (owner && owner !== auth.id) {
        this.quickPracticeProgress = {};
        this._quickPracticeResetAt = 0;
      }
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('user_id', auth.id);
      url.searchParams.set('token', auth.token);
      url.searchParams.set('timestamp', String(Math.round(Date.now() / 1000)));
      const response = await fetch(url.toString(), { headers: { Authorization: HOME_STATE_AUTH_SIGNATURE } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (payload && payload.error) throw new Error(payload.error);
      if (requestId !== this._quickPracticeSyncRequestId || this.getQuickPracticeAuth()?.id !== auth.id) return;
      const serverProgress = payload && payload.progress || {};
      const serverResetAt = Math.max(0, Number(serverProgress.resetAt) || 0);
      if (serverResetAt !== this._quickPracticeResetAt) {
        // A reset marker change is authoritative even when local timestamps
        // look newer (device clocks and cached sessions are not a reset policy).
        this.quickPracticeProgress = this.mergeQuickPracticeProgress(serverProgress);
        this._quickPracticeResetAt = serverResetAt;
      } else {
        this.quickPracticeProgress = this.mergeQuickPracticeProgress(this.quickPracticeProgress, serverProgress);
      }
      localStorage.setItem(HOME_QUICK_PRACTICE_PROGRESS_KEY, JSON.stringify(this.quickPracticeProgress));
      localStorage.setItem(HOME_QUICK_PRACTICE_OWNER_KEY, auth.id);
      localStorage.setItem(HOME_QUICK_PRACTICE_RESET_AT_KEY, String(this._quickPracticeResetAt));
      this.syncQuickPracticeProgressToBackend();
      if (this.isConnected && this.trainingMode === 'quick') this.render();
    } catch (error) {
      this._quickPracticeSyncUserId = null;
      console.warn('[quick-practice] progress load failed:', error);
    }
  }

  async syncQuickPracticeProgressToBackend() {
    const auth = this.getQuickPracticeAuth();
    const endpoint = window.trainingStateConfig && window.trainingStateConfig.quickPlayEndpoint;
    if (!auth || !endpoint || !navigator.onLine) return;
    if (this._quickPracticeSyncInFlight) {
      this._quickPracticeSyncPending = true;
      return;
    }
    this._quickPracticeSyncInFlight = true;
    const syncUserId = auth.id;
    const resetAt = this._quickPracticeResetAt;
    try {
      const url = new URL(endpoint, window.location.origin);
      url.searchParams.set('user_id', auth.id);
      url.searchParams.set('token', auth.token);
      url.searchParams.set('timestamp', String(Math.round(Date.now() / 1000)));
      const response = await fetch(url.toString(), { method: 'POST', headers: {
        Authorization: HOME_STATE_AUTH_SIGNATURE, 'Content-Type': 'application/json'
      }, body: JSON.stringify({ user_id: auth.id, token: auth.token, timestamp: Math.round(Date.now() / 1000),
        progress: { format: 1, resetAt, sessions: this.mergeQuickPracticeProgress(this.quickPracticeProgress) } }) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (payload && payload.error) throw new Error(payload.error);
      if (this.getQuickPracticeAuth()?.id !== syncUserId) return;
      const serverProgress = payload && payload.progress || {};
      const serverResetAt = Math.max(0, Number(serverProgress.resetAt) || 0);
      if (serverResetAt !== resetAt) {
        this.quickPracticeProgress = this.mergeQuickPracticeProgress(serverProgress);
        this._quickPracticeResetAt = serverResetAt;
      } else {
        this.quickPracticeProgress = this.mergeQuickPracticeProgress(this.quickPracticeProgress, serverProgress);
      }
      localStorage.setItem(HOME_QUICK_PRACTICE_PROGRESS_KEY, JSON.stringify(this.quickPracticeProgress));
      localStorage.setItem(HOME_QUICK_PRACTICE_OWNER_KEY, auth.id);
      localStorage.setItem(HOME_QUICK_PRACTICE_RESET_AT_KEY, String(this._quickPracticeResetAt));
    } catch (error) {
      console.warn('[quick-practice] progress sync failed:', error);
    } finally {
      this._quickPracticeSyncInFlight = false;
      if (this._quickPracticeSyncPending) {
        this._quickPracticeSyncPending = false;
        this.syncQuickPracticeProgressToBackend();
      }
    }
  }

  normalizePlanMascotFrameIndex(frameIndex) {
    const value = Number(frameIndex);
    if (!Number.isFinite(value)) return PLAN_MASCOT_REST_FRAME;
    const rounded = Math.round(value);
    return Math.min(Math.max(rounded, 0), PLAN_MASCOT_FRAMES.length - 1);
  }

  getPlanMascotFramePath(frameIndex = PLAN_MASCOT_REST_FRAME) {
    const normalized = this.normalizePlanMascotFrameIndex(frameIndex);
    return PLAN_MASCOT_FRAMES[normalized] || PLAN_MASCOT_FRAMES[PLAN_MASCOT_REST_FRAME];
  }

  getPlanMascotImageEl() {
    return this.querySelector('#home-plan-mascot');
  }

  getPlanBubbleEl() {
    return this.querySelector('.journey-plan-bubble');
  }

  setPlanBubbleSpeaking(isSpeaking) {
    const bubbleEl = this.getPlanBubbleEl();
    if (!bubbleEl) return;
    bubbleEl.classList.toggle('is-speaking', Boolean(isSpeaking));
  }

  renderPlanMascotFrame(frameIndex) {
    const normalized = this.normalizePlanMascotFrameIndex(frameIndex);
    this.planMascotFrameIndex = normalized;
    const imgEl = this.getPlanMascotImageEl();
    if (!imgEl) return;
    const nextSrc = this.getPlanMascotFramePath(normalized);
    if (imgEl.getAttribute('src') !== nextSrc) {
      imgEl.setAttribute('src', nextSrc);
    }
  }

  startPlanMascotTalk() {
    if (this.planMascotIsTalking) return;
    this.planMascotIsTalking = true;
    this.setPlanBubbleSpeaking(true);
    if (this.planMascotFrameTimer) {
      clearInterval(this.planMascotFrameTimer);
      this.planMascotFrameTimer = null;
    }
    let sequenceIndex = 0;
    this.renderPlanMascotFrame(PLAN_MASCOT_TALK_FRAME_SEQUENCE[sequenceIndex]);
    this.planMascotFrameTimer = setInterval(() => {
      if (!this.planMascotIsTalking) return;
      sequenceIndex = (sequenceIndex + 1) % PLAN_MASCOT_TALK_FRAME_SEQUENCE.length;
      this.renderPlanMascotFrame(PLAN_MASCOT_TALK_FRAME_SEQUENCE[sequenceIndex]);
    }, PLAN_MASCOT_FRAME_INTERVAL_MS);
  }

  stopPlanMascotTalk(options = {}) {
    const settle = options.settle !== false;
    this.planMascotIsTalking = false;
    this.setPlanBubbleSpeaking(false);
    if (this.planMascotFrameTimer) {
      clearInterval(this.planMascotFrameTimer);
      this.planMascotFrameTimer = null;
    }
    if (settle) {
      this.renderPlanMascotFrame(PLAN_MASCOT_REST_FRAME);
    }
  }

  clearRoutesCenterScrollTimers() {
    if (!Array.isArray(this.routesCenterScrollTimers) || !this.routesCenterScrollTimers.length) {
      this.routesCenterScrollTimers = [];
      return;
    }
    this.routesCenterScrollTimers.forEach((timerId) => {
      clearTimeout(timerId);
    });
    this.routesCenterScrollTimers = [];
  }

  cancelRoutesCentering() {
    this.pendingRoutesCenterScroll = null;
    this.clearRoutesCenterScrollTimers();
    return Promise.resolve();
  }

  queueRoutesCenterScroll(request = {}) {
    this.pendingRoutesCenterScroll = {
      routeId: request.routeId || '',
      moduleId: request.moduleId || '',
      sessionId: request.sessionId || '',
      fallback: request.fallback || 'session'
    };
  }

  findRouteHeader(routeId) {
    const headers = Array.from(this.querySelectorAll('.route-header'));
    return headers.find((el) => el.dataset.routeId === routeId) || null;
  }

  findModuleHeader(routeId, moduleId) {
    const headers = Array.from(this.querySelectorAll('.module-header'));
    return (
      headers.find(
        (el) => el.dataset.routeId === routeId && el.dataset.moduleId === moduleId
      ) || null
    );
  }

  findSessionRow(routeId, moduleId, sessionId = '') {
    const rows = Array.from(this.querySelectorAll('.module-sessions .training-row'));
    return (
      rows.find((row) => {
        if (routeId && row.dataset.routeId !== routeId) return false;
        if (moduleId && row.dataset.moduleId !== moduleId) return false;
        if (sessionId && row.dataset.sessionId !== sessionId) return false;
        return true;
      }) || null
    );
  }

  getHomeContentEl() {
    return this.querySelector('ion-content.home-journey');
  }

  getJourneyShellEl() {
    return this.querySelector('.journey-shell');
  }

  getJourneySheetEl() {
    return this.querySelector('.journey-sheet');
  }

  getJourneySheetHandleEl() {
    return this.querySelector('.journey-sheet-handle');
  }

  getJourneySheetMainEl() {
    return this.querySelector('.journey-sheet-main');
  }

  updateJourneyCardWedgePath() {
    const cardEl = this.getJourneySheetEl();
    if (!cardEl) return;
    cardEl.style.removeProperty('clip-path');
  }

  getJourneySheetTopInset() {
    if (document.body.classList.contains('app-titlebar-enabled')) return 0;
    const shellEl = this.getJourneyShellEl();
    if (!shellEl) return 0;
    const paddingTop = Number.parseFloat(window.getComputedStyle(shellEl).paddingTop || '0');
    return Number.isFinite(paddingTop) ? Math.max(0, Math.round(paddingTop)) : 0;
  }

  measureJourneySheetExpandedOffset() {
    const offset = this.journeySheetController.measureOffset();
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    return offset;
  }

  applyJourneySheetState(options = {}) {
    const sheetEl = this.getJourneySheetEl();
    const handleEl = this.getJourneySheetHandleEl();
    if (!sheetEl) return;
    this.journeySheetController.state.expanded = this.journeySheetExpanded;
    this.journeySheetController.state.offset = this.journeySheetExpandedOffset;
    this.journeySheetController.state.translateY = this.journeySheetTranslateY;
    this.journeySheetController.state.dragging = this.journeySheetDragging;
    this.journeySheetController.applyState(options);
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
    if (handleEl) {
      const hintEl = handleEl.querySelector('.handle-hint');
      const hintLabelEl = handleEl.querySelector('.handle-hint-label');
      const uiLocale = this.getUiLocale(this.getBaseLocale());
      handleEl.setAttribute('aria-label', this.getJourneySheetAriaLabel(this.journeySheetExpanded, uiLocale));
      if (hintEl) {
        const seen = isHandleHintSeen();
        handleEl.classList.toggle('has-hint', !seen);
        if (hintLabelEl) {
          hintLabelEl.textContent = this.getJourneySheetHintLabel(this.journeySheetExpanded, uiLocale);
        }
        if (seen) {
          if (!hintEl.classList.contains('handle-hint-out')) hintEl.classList.add('handle-hint-out');
          if (!hintEl.style.display) hintEl.style.display = 'none';
        } else {
          if (hintEl.classList.contains('handle-hint-out')) {
            hintEl.classList.remove('handle-hint-out');
            hintEl.style.display = '';
          }
          const icon = hintEl.querySelector('ion-icon');
          if (this.journeySheetExpanded) {
            if (icon) icon.setAttribute('name', 'chevron-down-outline');
            this._hintWasExpanded = true;
          } else {
            if (icon) icon.setAttribute('name', 'chevron-up-outline');
            if (this._hintWasExpanded) {
              handleEl.classList.remove('has-hint');
              hintEl.classList.add('handle-hint-out');
              if (this._hintHideTimer) clearTimeout(this._hintHideTimer);
              this._hintHideTimer = setTimeout(() => {
                this._hintHideTimer = null;
                hintEl.style.display = 'none';
              }, 400);
              try { localStorage.setItem(HOME_HANDLE_HINT_KEY, '1'); } catch (_) {}
            }
          }
        }
      }
    }

  }

  setJourneySheetExpanded(nextExpanded, options = {}) {
    this.journeySheetController.state.expanded = this.journeySheetExpanded;
    this.journeySheetController.state.offset = this.journeySheetExpandedOffset;
    this.journeySheetController.setExpanded(nextExpanded, options);
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
    this.applyJourneySheetState(options);
  }

  toggleJourneySheet(options = {}) {
    this.setJourneySheetExpanded(!this.journeySheetExpanded, options);
  }

  handleJourneySheetHandleClick(event) {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    const sincePointerUp = Date.now() - (this.journeySheetLastPointerUpTs || 0);
    if (sincePointerUp >= 0 && sincePointerUp < HOME_HANDLE_CLICK_FALLBACK_WINDOW_MS) return;
    this.toggleJourneySheet({ animate: true });
  }

  startJourneySheetDrag(event) {
    this.journeySheetController.state.expanded = this.journeySheetExpanded;
    this.journeySheetController.state.offset = this.journeySheetExpandedOffset;
    this.journeySheetController.startDrag(event);
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
  }

  moveJourneySheetDrag(event) {
    this.journeySheetController.moveDrag(event);
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
  }

  finishJourneySheetDrag(event) {
    this.journeySheetController.finishDrag(event);
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
    this.journeySheetLastPointerUpTs = this.journeySheetController.state.lastPointerUpTs;
    this.applyJourneySheetState({ animate: true });
  }

  cancelJourneySheetDrag() {
    this.journeySheetController.cancelDrag();
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    this.journeySheetTranslateY = this.journeySheetController.state.translateY;
    this.journeySheetDragging = this.journeySheetController.state.dragging;
    this.applyJourneySheetState({ animate: true, force: true });
  }

  clearLayoutSync() {
    if (this.layoutSyncTimer) {
      clearTimeout(this.layoutSyncTimer);
      this.layoutSyncTimer = null;
    }
    if (this.layoutSyncRaf) {
      cancelAnimationFrame(this.layoutSyncRaf);
      this.layoutSyncRaf = null;
    }
    this.layoutSyncVersion += 1;
  }

  scheduleLayoutSync(delayMs = 0) {
    if (!this.isConnected) return;
    if (document.body?.classList?.contains('app-android-legacy-webview')) return;
    if (this.layoutSyncTimer) {
      clearTimeout(this.layoutSyncTimer);
      this.layoutSyncTimer = null;
    }

    const runSync = () => {
      if (!this.isConnected) return;
      if (this.layoutSyncRaf) {
        cancelAnimationFrame(this.layoutSyncRaf);
      }
      this.layoutSyncRaf = requestAnimationFrame(() => {
        this.layoutSyncRaf = null;
        this.syncLayoutToViewport().catch(() => {});
      });
    };

    if (delayMs > 0) {
      this.layoutSyncTimer = setTimeout(() => {
        this.layoutSyncTimer = null;
        runSync();
      }, delayMs);
      return;
    }

    runSync();
  }

  syncJourneyShellHeightToViewport() {
    if (!this.isConnected) return;
    const shellEl = this.getJourneyShellEl();
    if (!shellEl) return;
    if (!this.isTabActive('home')) return;

    const callVersion = this.layoutSyncVersion;
    if (!this.isConnected || callVersion !== this.layoutSyncVersion || !shellEl.isConnected) return;

    const shellRect = shellEl.getBoundingClientRect();
    const viewport = window.visualViewport;
    const layoutViewportBottom = window.innerHeight || document.documentElement.clientHeight || 0;
    const visualViewportBottom = viewport
      ? viewport.height + viewport.offsetTop
      : layoutViewportBottom;

    const tabBarEl = document.querySelector('tabs-page ion-tab-bar');
    const tabBarRect = tabBarEl ? tabBarEl.getBoundingClientRect() : null;
    const tabBarTop = tabBarRect ? tabBarRect.top : layoutViewportBottom;
    const tabBarHeight = tabBarRect && Number.isFinite(tabBarRect.height)
      ? Math.max(0, tabBarRect.height)
      : 0;
    const stableTabBarTop = tabBarEl
      ? Math.min(tabBarTop, visualViewportBottom - tabBarHeight)
      : layoutViewportBottom;
    const bottomLimit = Math.min(visualViewportBottom, stableTabBarTop);
    const usableHeight = bottomLimit - shellRect.top - 8;

    if (!Number.isFinite(usableHeight) || usableHeight <= 40) {
      shellEl.style.removeProperty('--free-ride-shell-height');
      shellEl.style.removeProperty('--journey-shell-height');
      return;
    }

    const nextHeight = Math.max(160, Math.floor(usableHeight));
    shellEl.style.setProperty('--free-ride-shell-height', `${nextHeight}px`);
    shellEl.style.setProperty('--journey-shell-height', `${nextHeight}px`);
    return true;
  }

  async syncLayoutToViewport() {
    if (!this.syncJourneyShellHeightToViewport()) return;
    this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
    this.applyJourneySheetState({ animate: false, force: true });
    this.updateJourneyCardWedgePath();
    if (Number.isFinite(this._activeHomeReturnRestoreTop) && this._activeHomeReturnRestoreTop > 0) {
      this.restoreHomeScrollPosition(this._activeHomeReturnRestoreTop).catch(() => {});
    }
  }

  async getHomeScrollHost() {
    const sheetMainEl = this.getJourneySheetMainEl();
    if (sheetMainEl) {
      return { scrollEl: sheetMainEl, contentEl: null };
    }

    const contentEl = this.getHomeContentEl();
    if (!contentEl || typeof contentEl.getScrollElement !== 'function') {
      return { scrollEl: null, contentEl: null };
    }

    let scrollEl = null;
    try {
      scrollEl = await contentEl.getScrollElement();
    } catch (err) {
      scrollEl = null;
    }
    return { scrollEl, contentEl };
  }

  async scrollHomeHostTo(host, desiredTop, durationMs = 0) {
    if (!host || !host.scrollEl) return 0;
    const scrollEl = host.scrollEl;
    const maxTop = Math.max(0, (scrollEl.scrollHeight || 0) - (scrollEl.clientHeight || 0));
    const nextTop = Math.max(0, Math.min(Math.round(Number(desiredTop) || 0), maxTop));

    if (host.contentEl && typeof host.contentEl.scrollToPoint === 'function') {
      try {
        await host.contentEl.scrollToPoint(0, nextTop, Math.max(0, Number(durationMs) || 0));
      } catch (err) {
        scrollEl.scrollTop = nextTop;
      }
      return nextTop;
    }

    const duration = Math.max(0, Number(durationMs) || 0);
    if (duration > 0 && typeof scrollEl.scrollTo === 'function') {
      scrollEl.scrollTo({
        top: nextTop,
        behavior: 'smooth'
      });
    } else {
      scrollEl.scrollTop = nextTop;
    }
    return nextTop;
  }

  detachHomeScrollTracking() {
    this._homeScrollBindToken += 1;
    if (this._homeScrollEl && this._homeScrollHandler) {
      this._homeScrollEl.removeEventListener('scroll', this._homeScrollHandler);
    }
    this._homeScrollEl = null;
  }

  async bindHomeScrollTracking() {
    const { scrollEl } = await this.getHomeScrollHost();
    if (!scrollEl) {
      this.detachHomeScrollTracking();
      return;
    }
    const bindToken = ++this._homeScrollBindToken;
    if (!scrollEl || bindToken !== this._homeScrollBindToken || !this.isConnected) return;
    if (!this._homeScrollHandler) {
      this._homeScrollHandler = () => {
        if (!this._homeScrollEl) return;
        this.homeScrollTop = Math.max(0, Number(this._homeScrollEl.scrollTop) || 0);
      };
    }
    if (this._homeScrollEl !== scrollEl) {
      if (this._homeScrollEl) {
        this._homeScrollEl.removeEventListener('scroll', this._homeScrollHandler);
      }
      this._homeScrollEl = scrollEl;
      this._homeScrollEl.addEventListener('scroll', this._homeScrollHandler, { passive: true });
    }
    this.homeScrollTop = Math.max(0, Number(scrollEl.scrollTop) || 0);
  }

  captureHomeScrollTop() {
    if (this._homeScrollEl) {
      this.homeScrollTop = Math.max(0, Number(this._homeScrollEl.scrollTop) || 0);
    }
    return this.homeScrollTop;
  }

  waitForNextFrame() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  }

  setPendingHomeReturnScroll(scrollTop = this.homeScrollTop) {
    const nextTop = Number(scrollTop);
    if (!Number.isFinite(nextTop) || nextTop < 0) return;
    try {
      sessionStorage.setItem(HOME_RETURN_SCROLL_KEY, String(Math.round(nextTop)));
    } catch (err) {
      // no-op
    }
  }

  getPendingHomeReturnScroll() {
    try {
      const raw = sessionStorage.getItem(HOME_RETURN_SCROLL_KEY);
      const value = Number(raw);
      return Number.isFinite(value) && value >= 0 ? value : null;
    } catch (err) {
      return null;
    }
  }

  clearPendingHomeReturnScroll() {
    try {
      sessionStorage.removeItem(HOME_RETURN_SCROLL_KEY);
    } catch (err) {
      // no-op
    }
  }

  setPendingHomeReturnViewState(overrides = {}) {
    const scrollTop = Number.isFinite(Number(overrides.scrollTop))
      ? Number(overrides.scrollTop)
      : this.captureHomeScrollTop();
    const state = {
      scrollTop: Math.max(0, Math.round(scrollTop)),
      expandedRouteId: String(
        overrides.expandedRouteId !== undefined ? overrides.expandedRouteId : this.expandedRouteId || ''
      ),
      expandedModuleId: String(
        overrides.expandedModuleId !== undefined ? overrides.expandedModuleId : this.expandedModuleId || ''
      )
    };
    try {
      sessionStorage.setItem(HOME_RETURN_VIEW_KEY, JSON.stringify(state));
    } catch (err) {
      // no-op
    }
    this.setPendingHomeReturnScroll(state.scrollTop);
  }

  getPendingHomeReturnViewState() {
    try {
      const raw = sessionStorage.getItem(HOME_RETURN_VIEW_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const scrollTop = Number(parsed.scrollTop);
      return {
        scrollTop: Number.isFinite(scrollTop) && scrollTop >= 0 ? Math.round(scrollTop) : 0,
        expandedRouteId: String(parsed.expandedRouteId || ''),
        expandedModuleId: String(parsed.expandedModuleId || '')
      };
    } catch (err) {
      return null;
    }
  }

  clearPendingHomeReturnViewState() {
    try {
      sessionStorage.removeItem(HOME_RETURN_VIEW_KEY);
    } catch (err) {
      // no-op
    }
  }

  applyPendingHomeReturnViewState() {
    const state = this.getPendingHomeReturnViewState();
    if (!state) return null;
    this.expandedRouteId = state.expandedRouteId;
    this.expandedModuleId = state.expandedModuleId;
    this.homeScrollTop = state.scrollTop;
    return state;
  }

  clearPendingHomeReturnScrollRestoreTimers() {
    if (!Array.isArray(this._pendingHomeReturnRestoreTimers) || !this._pendingHomeReturnRestoreTimers.length) {
      this._pendingHomeReturnRestoreTimers = [];
      return;
    }
    this._pendingHomeReturnRestoreTimers.forEach((timerId) => clearTimeout(timerId));
    this._pendingHomeReturnRestoreTimers = [];
  }

  setPendingHomeReturnRevealTarget(target) {
    if (!target || !target.routeId || !target.moduleId || !target.sessionId) {
      this.clearPendingHomeReturnRevealTarget();
      return;
    }
    try {
      sessionStorage.setItem(
        HOME_RETURN_REVEAL_KEY,
        JSON.stringify({
          routeId: String(target.routeId || ''),
          moduleId: String(target.moduleId || ''),
          sessionId: String(target.sessionId || '')
        })
      );
    } catch (err) {
      // no-op
    }
  }

  getPendingHomeReturnRevealTarget() {
    try {
      const raw = sessionStorage.getItem(HOME_RETURN_REVEAL_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const routeId = String(parsed.routeId || '').trim();
      const moduleId = String(parsed.moduleId || '').trim();
      const sessionId = String(parsed.sessionId || '').trim();
      if (!routeId || !moduleId || !sessionId) return null;
      return { routeId, moduleId, sessionId };
    } catch (err) {
      return null;
    }
  }

  clearPendingHomeReturnRevealTarget() {
    try {
      sessionStorage.removeItem(HOME_RETURN_REVEAL_KEY);
    } catch (err) {
      // no-op
    }
  }

  clearPendingHomeReturnRevealTimers() {
    if (!Array.isArray(this._pendingHomeReturnRevealTimers) || !this._pendingHomeReturnRevealTimers.length) {
      this._pendingHomeReturnRevealTimers = [];
      return;
    }
    this._pendingHomeReturnRevealTimers.forEach((timerId) => clearTimeout(timerId));
    this._pendingHomeReturnRevealTimers = [];
  }

  async restoreHomeScrollPosition(scrollTop = this.homeScrollTop) {
    const desiredTop = Number(scrollTop);
    if (!Number.isFinite(desiredTop) || desiredTop <= 0) return;
    await this.waitForNextFrame();
    const host = await this.getHomeScrollHost();
    if (!host.scrollEl) return;
    const nextTop = await this.scrollHomeHostTo(host, desiredTop, 0);
    this.homeScrollTop = nextTop;
  }

  schedulePendingHomeReturnScrollRestore() {
    const pendingViewState = this.applyPendingHomeReturnViewState();
    const pendingTop = pendingViewState ? pendingViewState.scrollTop : this.getPendingHomeReturnScroll();
    if (!pendingViewState && (!Number.isFinite(pendingTop) || pendingTop <= 0)) return;
    this.clearPendingHomeReturnScrollRestoreTimers();
    const desiredTop = Math.max(0, Math.round(Number(pendingTop) || 0));
    const restoreState = pendingViewState
      ? {
          expandedRouteId: pendingViewState.expandedRouteId,
          expandedModuleId: pendingViewState.expandedModuleId,
          scrollTop: desiredTop
        }
      : null;
    this._activeHomeReturnRestoreTop = desiredTop > 0 ? desiredTop : null;

    HOME_RETURN_RESTORE_DELAYS_MS.forEach((delayMs, index) => {
      const timerId = setTimeout(() => {
        if (!this.isConnected) return;
        if (restoreState) {
          this.expandedRouteId = restoreState.expandedRouteId;
          this.expandedModuleId = restoreState.expandedModuleId;
          this.homeScrollTop = restoreState.scrollTop;
        } else if (desiredTop > 0) {
          this.homeScrollTop = desiredTop;
        }
        if (desiredTop > 0) {
          this.restoreHomeScrollPosition(desiredTop).catch(() => {});
        }
        if (index === HOME_RETURN_RESTORE_DELAYS_MS.length - 1) {
          this.clearPendingHomeReturnScroll();
          this.clearPendingHomeReturnViewState();
          this._activeHomeReturnRestoreTop = null;
          this.clearPendingHomeReturnScrollRestoreTimers();
        }
      }, delayMs);
      this._pendingHomeReturnRestoreTimers.push(timerId);
    });
  }

  async isRoutesTargetVisible(targetEl, padding = 20) {
    if (!targetEl || !this.isConnected) return false;
    const { scrollEl } = await this.getHomeScrollHost();
    if (!scrollEl) return false;
    const scrollRect = scrollEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    return (
      targetRect.top >= scrollRect.top + padding &&
      targetRect.bottom <= scrollRect.bottom - padding
    );
  }

  async ensureRoutesTargetVisible(targetEl, padding = 20, durationMs = 240) {
    if (!targetEl || !this.isConnected) return false;
    const host = await this.getHomeScrollHost();
    const scrollEl = host.scrollEl;
    if (!scrollEl) return false;
    const scrollRect = scrollEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const topLimit = scrollRect.top + padding;
    const bottomLimit = scrollRect.bottom - padding;
    let delta = 0;
    if (targetRect.top < topLimit) {
      delta = targetRect.top - topLimit;
    } else if (targetRect.bottom > bottomLimit) {
      delta = targetRect.bottom - bottomLimit;
    }
    if (Math.abs(delta) < 2) return false;
    const nextTop = await this.scrollHomeHostTo(host, scrollEl.scrollTop + delta, durationMs);
    this.homeScrollTop = nextTop;
    return true;
  }

  async revealRoutesTarget(targetEl, padding = 24, durationMs = 220) {
    if (!targetEl || !this.isConnected) return false;
    const targetHeight = Math.max(0, Math.round(targetEl.getBoundingClientRect().height || 0));
    const effectivePadding = Math.max(
      padding,
      Math.min(44, Math.max(30, Math.round(targetHeight * 0.45)))
    );
    const didScroll = await this.ensureRoutesTargetVisible(targetEl, effectivePadding, durationMs);
    return didScroll;
  }

  schedulePendingHomeReturnReveal() {
    if (document.body?.classList?.contains('app-android-legacy-webview')) return;
    this.clearPendingHomeReturnRevealTimers();
    this._pendingHomeReturnRevealScheduleToken += 1;
    this.clearPendingHomeReturnRevealTarget();
  }

  resolveRoutesCenterTarget(request = {}) {
    const routeId = request.routeId || '';
    const moduleId = request.moduleId || '';
    const sessionId = request.sessionId || '';
    const fallback = request.fallback || 'session';

    if (sessionId) {
      const exactSession = this.findSessionRow(routeId, moduleId, sessionId);
      if (exactSession) return exactSession;
    }

    if (fallback !== 'module') {
      const activeRow = this.findSessionRow(routeId, moduleId, '');
      if (activeRow) return activeRow;
    }

    if (moduleId) {
      const moduleHeader = this.findModuleHeader(routeId, moduleId);
      if (moduleHeader) return moduleHeader;
    }

    if (routeId) {
      const routeHeader = this.findRouteHeader(routeId);
      if (routeHeader) return routeHeader;
    }

    return this.querySelector('.route-header') || this.querySelector('.journey-sheet-handle') || null;
  }

  async scrollRoutesTargetToCenter(targetEl, durationMs = 340) {
    if (!targetEl || !this.isConnected) return;
    const host = await this.getHomeScrollHost();
    const scrollEl = host.scrollEl;
    if (!scrollEl) return;

    const scrollRect = scrollEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const delta = targetRect.top - scrollRect.top - (scrollRect.height - targetRect.height) / 2;
    await this.scrollHomeHostTo(host, scrollEl.scrollTop + delta, durationMs);
  }

  flushRoutesCenterScroll() {
    const request = this.pendingRoutesCenterScroll;
    this.pendingRoutesCenterScroll = null;
    if (!request) return;

    this.clearRoutesCenterScrollTimers();
    const delays = request.fallback === 'module' ? [80] : [90, 420];

    delays.forEach((delayMs) => {
      const timerId = setTimeout(() => {
        if (!this.isConnected) return;
        const target = this.resolveRoutesCenterTarget(request);
        if (!target) return;
        this.scrollRoutesTargetToCenter(target, 300).catch(() => {});
      }, delayMs);
      this.routesCenterScrollTimers.push(timerId);
    });
  }

  render(options = {}) {
    if (this._renderRAFId) {
      if (options.restoreScrollTop !== undefined && options.restoreScrollTop !== null) {
        this._pendingRenderOptions.restoreScrollTop = options.restoreScrollTop;
      }
      return;
    }
    this._pendingRenderOptions = { ...options };
    this._renderRAFId = requestAnimationFrame(() => {
      this._renderRAFId = null;
      const pendingOptions = this._pendingRenderOptions;
      this._pendingRenderOptions = {};
      this._renderSync(pendingOptions);
    });
  }

  startDailyPracticeVoice(challenge, route, module, session) {
    if (!isDailyChallengeEnabled() || !challenge?.word || !route || !module || !session) return;
    const runtime = window.r34lp0w3r = window.r34lp0w3r || {};
    runtime.dailyPracticeChallenge = { ...challenge, routeId: route.id, moduleId: module.id, sessionId: session.id };
    runtime.speakStartStep = 'spelling';
    runtime.speakStartWord = challenge.word;
    runtime.speakReturnToReview = false;
    if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
    if (this._quickPracticeWordAudio) {
      this._quickPracticeWordAudio.pause();
      this._quickPracticeWordAudio = null;
    }
    this._dailyChallengeActive = null;
    this.quickPracticeModuleView = null;
    this.setDailyChallengeFocus(false);
    this._dailyChallengeReturnPending = true;
    trackAnalyticsEvent('daily_practice_voice_start', { route_id: route.id, session_id: session.id });
    this._suppressNextHomeSelectionRender = true;
    setSelection({ routeId: route.id, moduleId: module.id, sessionId: session.id });
    void goToSpeak('forward');
  }

  setDailyChallengeFocus(enabled) {
    this.closest('tabs-page')?.classList.toggle('daily-challenge-focus', Boolean(enabled));
  }

  renderQuickPracticeModuleScreen(route, uiLocale) {
    const routeModules = Array.isArray(route && route.modules) ? route.modules : [];
    if (!routeModules.length) {
      this.quickPracticeModuleView = null;
      this.render();
      return;
    }
    const requestedModuleIndex = Number(this.quickPracticeModuleView?.moduleIndex) || 0;
    const moduleIndex = Math.max(0, Math.min(routeModules.length - 1, requestedModuleIndex));
    const module = routeModules[moduleIndex];
    const moduleSessions = Array.isArray(module && module.sessions) ? module.sessions : [];
    if (!moduleSessions.length) {
      this.quickPracticeModuleView = null;
      this.render();
      return;
    }
    const sessionIndex = Math.max(0, Math.min(moduleSessions.length - 1, Number(this.quickPracticeModuleView?.sessionIndex) || 0));
    const session = moduleSessions[sessionIndex];
    this.quickPracticeModuleView = { routeId: route.id, moduleIndex, sessionIndex };
    const gameKey = `${route.id}:${module.id}:${session.id}`;
    const isDailyChallengeFlow = isDailyChallengeEnabled() && this._dailyChallengeActive?.gameKey === gameKey;
    this.setDailyChallengeFocus(isDailyChallengeFlow);
    const progressKey = `${route.id}:${session.id}`;
    const savedSessionProgress = this.quickPracticeProgress[progressKey];
    const forceReplay = this._quickPracticeForceReplayKey === gameKey;
    if (!this.quickPracticeGame) {
      this.quickPracticeGame = {};
    }
    if (this.quickPracticeGame.key !== gameKey) {
      if (this.quickPracticeGame.timer) clearTimeout(this.quickPracticeGame.timer);
      Object.assign(this.quickPracticeGame, {
        key: gameKey,
        sessionId: session.id,
        phase: savedSessionProgress && savedSessionProgress.completed && !forceReplay ? 'done' : 'preview',
        sequence: [],
        round: 0,
        marks: {},
        missed: false,
        firstTry: Number(savedSessionProgress && savedSessionProgress.firstTry) || 0,
        heard: {},
        speaking: false,
        locked: false,
        flash: null,
        timer: null
      });
      if (forceReplay) this._quickPracticeForceReplayKey = '';
    }
    const game = this.quickPracticeGame;
    const isSpanish = uiLocale === 'es';
    const getField = (entry, fieldName) => getLocalizedContentField(entry, fieldName, uiLocale) || '';
    const routeTitle = getField(route, 'title');
    const moduleTitle = getField(module, 'title');
    const spelling = session && session.speak && session.speak.spelling ? session.speak.spelling : {};
    const englishWords = Array.isArray(spelling.words) ? spelling.words : [];
    game.words = englishWords;
    const localizedWords = isSpanish && Array.isArray(spelling.words_es) && spelling.words_es.length === englishWords.length
      ? spelling.words_es
      : englishWords;
    const sessionFocus = (item) => String(item && item.speak && item.speak.focus || '').trim().toUpperCase();
    const sessionChipLabel = (item, index) => {
      const focus = sessionFocus(item);
      if (index !== sessionIndex || !focus) return focus || String(index + 1);
      const expected = String(item?.speak?.sound?.expected || '').trim().toUpperCase();
      if (!expected) return focus;
      return isSpanish ? `${focus} de ${expected}` : `${focus} in ${expected}`;
    };
    const isSessionComplete = (item) => Boolean(this.quickPracticeProgress[`${route.id}:${item && item.id}`]?.completed);
    const sessionRoundTotal = (item) => Math.min(4, item?.speak?.spelling?.words?.length || 0);
    const showSessionScores = this.quickPracticeModuleMode === 'play';
    const sessionTabMarkup = (item, index) => {
      const result = this.quickPracticeProgress[`${route.id}:${item && item.id}`];
      const label = sessionChipLabel(item, index);
      const score = showSessionScores && result?.completed
        ? `<span class="quick-module-sound-score">${Number(result.firstTry) || 0}/${sessionRoundTotal(item)}</span>`
        : '';
      return `<span class="quick-module-sound-label">${escapeHtml(label)}</span>${score}`;
    };
    const isSessionPerfect = (item) => {
      const result = this.quickPracticeProgress[`${route.id}:${item && item.id}`];
      const total = sessionRoundTotal(item);
      return Boolean(showSessionScores && result?.completed && total > 0 && Number(result.firstTry) === total);
    };
    const isModuleComplete = (item) => {
      const sessions = Array.isArray(item && item.sessions) ? item.sessions : [];
      return sessions.length > 0 && sessions.every(isSessionComplete);
    };
    const getSessionCompletionCopy = () => {
      const roundCount = Math.min(4, englishWords.length);
      const score = Number(game.firstTry) || 0;
      const nextSession = moduleSessions[sessionIndex + 1];
      if (nextSession) {
        const nextFocus = sessionFocus(nextSession);
        const nextExpected = String(nextSession?.speak?.sound?.expected || '').trim().toUpperCase();
        const nextName = nextFocus && nextExpected ? `${nextFocus} ${isSpanish ? 'de' : 'in'} ${nextExpected}` : sessionChipLabel(nextSession, sessionIndex + 1);
        return isSpanish
          ? `${score}/${roundCount} a la primera, sigue con ${nextName}`
          : `${score}/${roundCount} first try, continue with ${nextName}`;
      }
      return isSpanish
        ? `${score}/${roundCount} a la primera, módulo completado`
        : `${score}/${roundCount} first try, module complete`;
    };
    const wordsMarkup = englishWords.map((word, index) => {
      const englishWord = String(word || '').trim();
      const pictogram = getPictogramAsset(englishWord);
      const localizedWord = String((isSpanish && pictogram.meaning) || localizedWords[index] || englishWord).trim();
      const mark = game.marks[index] || '';
      const revealed = game.phase === 'done' || game.flash === index;
      const playing = (this.quickPracticeModuleMode === 'listen' || game.phase === 'done') && game.playingIndex === index;
      const label = this.quickPracticeModuleMode === 'listen' || game.phase === 'done'
        ? (isSpanish ? `Escuchar ${englishWord}, ${localizedWord}` : `Listen to ${englishWord}, ${localizedWord}`)
        : (isSpanish ? `Opción: ${localizedWord}${mark === 'ok' ? ', correcta' : mark === 'bad' ? ', incorrecta' : ''}` : `Option: ${localizedWord}${mark === 'ok' ? ', correct' : mark === 'bad' ? ', incorrect' : ''}`);
      return `
        <button class="quick-module-word-card${playing ? ' is-playing' : ''}${mark ? ` is-${mark}` : ''}${revealed ? ' has-revealed-word' : ''}" type="button" data-quick-module-word="${escapeHtml(englishWord)}" data-quick-module-word-index="${index}" aria-label="${escapeHtml(label)}"${this.quickPracticeModuleMode === 'play' && (game.phase === 'preview' || game.speaking || game.locked || mark === 'bad') ? ' disabled' : ''}>
          ${mark === 'ok' ? '<span class="quick-module-word-result is-correct" aria-hidden="true"><ion-icon name="checkmark"></ion-icon></span>' : mark === 'bad' ? '<span class="quick-module-word-result is-wrong" aria-hidden="true"><ion-icon name="close"></ion-icon></span>' : ''}
          <img src="${escapeHtml(pictogram.src)}" data-legacy-src="${escapeHtml(pictogram.legacySrc)}" alt="${escapeHtml(localizedWord)}" decoding="async">
          <span class="quick-module-word-fallback" hidden>${escapeHtml(localizedWord)}</span>
          ${revealed ? `<span class="quick-module-word-revealed">${escapeHtml(englishWord)}</span>` : ''}
          ${this.quickPracticeModuleMode === 'listen' ? '<span class="quick-module-word-audio" aria-hidden="true"><ion-icon name="volume-high"></ion-icon></span>' : ''}
        </button>
      `;
    }).join('');
    const modeLabel = isSpanish ? 'Modo de práctica' : 'Practice mode';
    const dailyVoicePending = isDailyChallengeFlow && game.phase === 'done' &&
      this._dailyChallengeActive?.stage === 'voice';
    const dailyVoiceWord = dailyVoicePending ? String(this._dailyChallengeActive.word || '') : '';
    const promptCopy = this.quickPracticeModuleMode === 'listen'
      ? (isSpanish ? 'Pulsa en el pictograma para escucharlo' : 'Tap a pictogram to hear it')
      : game.phase === 'speaking'
        ? (isSpanish ? 'Escuchando…' : 'Listening…')
        : game.phase === 'correct'
          ? `${isSpanish ? 'Correcto:' : 'Correct:'} ${englishWords[game.flash] || ''}`
          : game.phase === 'wrong'
            ? (isSpanish ? 'No es esa. Prueba otra vez' : 'Not that one. Try again')
            : game.phase === 'done'
              ? (dailyVoicePending
                ? (isSpanish ? `${game.firstTry}/${game.sequence.length} a la primera. Ahora di una palabra.` : `${game.firstTry}/${game.sequence.length} first try. Now say a word.`)
                : getSessionCompletionCopy())
              : (isSpanish ? '¿Cuál has oído?' : 'Which word did you hear?');
    const contentKey = `${route.id}:${module.id}:${session.id}`;
    const initialHasNextSession = sessionIndex + 1 < moduleSessions.length;
    const initialAudioVisible = this.quickPracticeModuleMode === 'play' &&
      (game.phase !== 'done' || !isDailyChallengeFlow && initialHasNextSession);
    const syncImageFallbacks = () => {
      this.querySelectorAll('.quick-module-word-card img').forEach((image) => {
        if (image.dataset.fallbackBound === '1') return;
        image.dataset.fallbackBound = '1';
        const onImageError = () => {
          if (image.dataset.legacySrc && image.dataset.legacyTried !== '1') {
            image.dataset.legacyTried = '1';
            image.src = image.dataset.legacySrc;
            return;
          }
          image.hidden = true;
          const fallback = image.parentElement?.querySelector('.quick-module-word-fallback');
          if (fallback) fallback.hidden = false;
        };
        image.addEventListener('error', onImageError);
        if (image.complete && image.naturalWidth === 0) onImageError();
      });
    };
    const existingScreen = this.querySelector('.quick-practice-module-screen');
    if (existingScreen) {
      const needsContentUpdate = existingScreen.dataset.contentKey !== contentKey;
      existingScreen.classList.toggle('is-daily-challenge', isDailyChallengeFlow);
      existingScreen.dataset.phase = game.phase;
      existingScreen.dataset.mode = this.quickPracticeModuleMode;
      existingScreen.dataset.contentKey = contentKey;
      const routeTitleEl = existingScreen.querySelector('.quick-module-route-title');
      if (routeTitleEl) routeTitleEl.textContent = isDailyChallengeFlow ? (isSpanish ? 'Reto de hoy' : "Today's challenge") : routeTitle;
      const moduleCountEl = existingScreen.querySelector('.quick-module-count-label');
      if (moduleCountEl) moduleCountEl.textContent = isDailyChallengeFlow
        ? (isSpanish ? 'Paso 1 de 2 · Escucha' : 'Step 1 of 2 · Listen')
        : `${isSpanish ? 'Módulo' : 'Module'} ${moduleIndex + 1} ${isSpanish ? 'de' : 'of'} ${routeModules.length}`;
      const moduleTitleEl = existingScreen.querySelector('.quick-module-title');
      if (moduleTitleEl) moduleTitleEl.textContent = isDailyChallengeFlow ? (getField(session, 'title') || moduleTitle) : moduleTitle;
      const dailyProgressEl = existingScreen.querySelector('.daily-practice-progress');
      if (dailyProgressEl) {
        dailyProgressEl.hidden = !isDailyChallengeEnabled() || this._dailyChallengeActive?.gameKey !== gameKey;
        dailyProgressEl.textContent = isSpanish ? 'Reto de hoy · Paso 1 de 2' : "Today's challenge · Step 1 of 2";
      }
      const modeCopyEl = existingScreen.querySelector('.quick-module-mode-copy');
      if (modeCopyEl) modeCopyEl.textContent = isDailyChallengeFlow
        ? (isSpanish ? 'Escucha y elige' : 'Listen and choose')
        : (isSpanish ? 'Práctica rápida' : 'Quick practice');
      const guidedCopyEl = existingScreen.querySelector('.quick-module-guided-copy');
      if (guidedCopyEl) guidedCopyEl.textContent = isSpanish ? 'Guiado' : 'Guided';
      const backButton = existingScreen.querySelector('[data-quick-module-back]');
      if (backButton) backButton.setAttribute('aria-label', isDailyChallengeFlow
        ? (isSpanish ? 'Salir del reto' : 'Leave challenge')
        : (isSpanish ? 'Volver a las rutas' : 'Back to routes'));
      const appTitle = this.querySelector('ion-header.app-header-shell .app-toolbar-title');
      if (appTitle) appTitle.textContent = getHomeCopy(uiLocale).planTitle;
      const localeLabel = this.querySelector('ion-header.app-header-shell .app-locale-label');
      const localeCode = String(uiLocale || 'en').toUpperCase();
      if (localeLabel) localeLabel.textContent = localeCode;
      const localeButton = this.querySelector('ion-header.app-header-shell .app-locale-btn');
      if (localeButton) localeButton.setAttribute('aria-label', localeCode);
      const soundTabsEl = existingScreen.querySelector('.quick-module-sound-tabs');
      if (soundTabsEl && needsContentUpdate) {
        soundTabsEl.innerHTML = moduleSessions.map((item, index) => `
          <button class="quick-module-sound-tab${index === sessionIndex ? ' active' : ''}${showSessionScores && isSessionComplete(item) ? ' is-complete' : ''}${isSessionPerfect(item) ? ' is-perfect' : showSessionScores && isSessionComplete(item) ? ' is-attempted' : ''}" type="button" role="tab" aria-selected="${index === sessionIndex ? 'true' : 'false'}" data-quick-module-session="${index}">
            ${sessionTabMarkup(item, index)}
          </button>
        `).join('');
      }
      soundTabsEl?.querySelectorAll('[data-quick-module-session]').forEach((button) => {
        const item = moduleSessions[Number(button.dataset.quickModuleSession) || 0];
        button.classList.toggle('is-complete', showSessionScores && isSessionComplete(item));
        button.classList.toggle('is-perfect', isSessionPerfect(item));
        button.classList.toggle('is-attempted', showSessionScores && isSessionComplete(item) && !isSessionPerfect(item));
        button.innerHTML = sessionTabMarkup(item, Number(button.dataset.quickModuleSession) || 0);
      });
      existingScreen.querySelectorAll('[data-quick-module-mode]').forEach((button) => {
        const selected = button.dataset.quickModuleMode === this.quickPracticeModuleMode;
        button.classList.toggle('active', selected);
        button.setAttribute('aria-selected', selected ? 'true' : 'false');
      });
      const audioButton = existingScreen.querySelector('.quick-module-audio');
      if (audioButton) {
        const audioVisible = this.quickPracticeModuleMode === 'play';
        audioButton.classList.toggle('is-visually-hidden', !audioVisible);
        audioButton.setAttribute('aria-hidden', audioVisible ? 'false' : 'true');
        audioButton.tabIndex = audioVisible ? 0 : -1;
      }
      const promptEl = existingScreen.querySelector('.quick-module-question strong');
      if (promptEl) promptEl.textContent = promptCopy;
      const dailyVoiceEl = existingScreen.querySelector('.daily-practice-next');
      if (dailyVoiceEl) {
        dailyVoiceEl.hidden = !dailyVoicePending;
        const label = dailyVoiceEl.querySelector('.daily-practice-next-label');
        if (label) label.textContent = isSpanish ? 'Último paso · pronuncia' : 'Final step · say it';
        const word = dailyVoiceEl.querySelector('strong');
        if (word) word.textContent = dailyVoiceWord;
        const button = dailyVoiceEl.querySelector('button');
        if (button) button.textContent = isSpanish ? 'Pronunciar ahora' : 'Say it now';
      }
      const questionEl = existingScreen.querySelector('.quick-module-question');
      if (questionEl) {
        questionEl.hidden = false;
        questionEl.classList.toggle('is-correct', game.phase === 'correct');
        questionEl.classList.toggle('is-wrong', game.phase === 'wrong');
      }
      const wordGridEl = existingScreen.querySelector('.quick-module-word-grid');
      if (wordGridEl) wordGridEl.hidden = false;
      if (wordGridEl && needsContentUpdate) {
        wordGridEl.innerHTML = wordsMarkup;
      } else if (wordGridEl) {
        wordGridEl.querySelectorAll('.quick-module-word-card').forEach((card, index) => {
          const englishWord = String(englishWords[index] || '').trim();
          const localizedWord = String(localizedWords[index] || englishWord).trim();
          const mark = game.marks[index] || '';
          const revealed = game.phase === 'done' || game.flash === index;
          const playing = (this.quickPracticeModuleMode === 'listen' || game.phase === 'done') && game.playingIndex === index;
          card.classList.toggle('is-playing', Boolean(playing));
          card.classList.toggle('is-ok', mark === 'ok');
          card.classList.toggle('is-bad', mark === 'bad');
          card.classList.toggle('has-revealed-word', revealed);
          card.disabled = this.quickPracticeModuleMode === 'play' && (game.phase === 'preview' || game.speaking || game.locked || mark === 'bad');
          card.setAttribute('aria-label', this.quickPracticeModuleMode === 'listen' || game.phase === 'done'
            ? (isSpanish ? `Escuchar ${englishWord}, ${localizedWord}` : `Listen to ${englishWord}, ${localizedWord}`)
            : (isSpanish ? `Opción: ${localizedWord}${mark === 'ok' ? ', correcta' : mark === 'bad' ? ', incorrecta' : ''}` : `Option: ${localizedWord}${mark === 'ok' ? ', correct' : mark === 'bad' ? ', incorrect' : ''}`));
          let result = card.querySelector('.quick-module-word-result');
          if (mark && !result) {
            result = document.createElement('span');
            result.className = 'quick-module-word-result';
            result.setAttribute('aria-hidden', 'true');
            card.appendChild(result);
          }
          if (result) {
            result.classList.toggle('is-correct', mark === 'ok');
            result.classList.toggle('is-wrong', mark === 'bad');
            result.innerHTML = mark === 'ok' ? '<ion-icon name="checkmark"></ion-icon>' : mark === 'bad' ? '<ion-icon name="close"></ion-icon>' : '';
            result.hidden = !mark;
          }
          let revealedWord = card.querySelector('.quick-module-word-revealed');
          if (revealed && !revealedWord) {
            revealedWord = document.createElement('span');
            revealedWord.className = 'quick-module-word-revealed';
            card.appendChild(revealedWord);
          }
          if (revealedWord) {
            revealedWord.textContent = englishWord;
            revealedWord.hidden = !revealed;
          }
          let indicator = card.querySelector('.quick-module-word-audio');
          if (this.quickPracticeModuleMode === 'listen' && !indicator) {
            indicator = document.createElement('span');
            indicator.className = 'quick-module-word-audio';
            indicator.setAttribute('aria-hidden', 'true');
            indicator.innerHTML = '<ion-icon name="volume-high"></ion-icon>';
            card.appendChild(indicator);
          } else if (this.quickPracticeModuleMode !== 'listen' && indicator) {
            indicator.remove();
          }
        });
      }
      const roundDots = existingScreen.querySelector('.quick-module-question-dots');
      if (roundDots) {
        roundDots.hidden = this.quickPracticeModuleMode === 'listen';
        roundDots.querySelectorAll('i').forEach((dot, index) => {
          dot.classList.toggle('active', index === game.round && game.phase !== 'done');
          dot.classList.toggle('is-complete', game.phase === 'done' || index < game.round);
        });
      }
      const previousButton = existingScreen.querySelector('[data-quick-module-prev]');
      if (previousButton) previousButton.disabled = moduleIndex === 0;
      const nextButton = existingScreen.querySelector('[data-quick-module-next]');
      if (nextButton) nextButton.disabled = moduleIndex >= routeModules.length - 1;
      const pageDotsEl = existingScreen.querySelector('.quick-module-page-dots');
      if (pageDotsEl) {
        pageDotsEl.setAttribute('aria-label', isSpanish ? `Módulo ${moduleIndex + 1} de ${routeModules.length}` : `Module ${moduleIndex + 1} of ${routeModules.length}`);
        pageDotsEl.innerHTML = routeModules.map((item, index) => `<i class="${index === moduleIndex ? 'active' : isModuleComplete(item) ? 'is-complete' : ''}"></i>`).join('');
      }
      const largeAudioButton = existingScreen.querySelector('[data-quick-module-audio]');
      if (largeAudioButton) {
        const visible = this.quickPracticeModuleMode === 'play';
        const hasNextSession = sessionIndex + 1 < moduleSessions.length;
        const showButton = visible && (game.phase !== 'done' || !isDailyChallengeFlow && hasNextSession);
        largeAudioButton.classList.toggle('is-visually-hidden', !showButton);
        largeAudioButton.classList.toggle('is-playing', visible && game.speaking);
        largeAudioButton.setAttribute('aria-hidden', showButton ? 'false' : 'true');
        largeAudioButton.tabIndex = showButton ? 0 : -1;
        largeAudioButton.disabled = !showButton || game.speaking || game.locked || game.phase !== 'play' && game.phase !== 'done';
        largeAudioButton.innerHTML = game.phase === 'done' ? '<ion-icon name="arrow-forward" aria-hidden="true"></ion-icon>' : '<ion-icon name="volume-high" aria-hidden="true"></ion-icon>';
        largeAudioButton.setAttribute('aria-label', game.phase === 'done' ? (isSpanish ? 'Siguiente sonido' : 'Next sound') : (isSpanish ? 'Volver a escuchar' : 'Play again'));
      }
      syncImageFallbacks();
      return;
    }
    this.classList.add('home-quick-mode');
    this.innerHTML = `
      ${renderAppHeader({ title: getHomeCopy(uiLocale).planTitle, rewardBadgesId: 'home-reward-badges', locale: uiLocale })}
      <ion-content class="quick-practice-module-content">
        <div class="quick-practice-module-screen${isDailyChallengeFlow ? ' is-daily-challenge' : ''}" data-mode="${this.quickPracticeModuleMode}" data-phase="${game.phase}" data-content-key="${escapeHtml(contentKey)}">
          <header class="quick-practice-module-toolbar">
            <button class="quick-module-back" type="button" data-quick-module-back aria-label="${isDailyChallengeFlow ? (isSpanish ? 'Salir del reto' : 'Leave challenge') : (isSpanish ? 'Volver a las rutas' : 'Back to routes')}">
              <ion-icon name="chevron-back" aria-hidden="true"></ion-icon>
            </button>
            <div class="quick-module-context">
              <strong class="quick-module-route-title">${isDailyChallengeFlow ? (isSpanish ? 'Reto de hoy' : "Today's challenge") : escapeHtml(routeTitle)}</strong>
              <span class="quick-module-mode-pill"><ion-icon name="flash" aria-hidden="true"></ion-icon><span class="quick-module-mode-copy">${isDailyChallengeFlow ? (isSpanish ? 'Escucha y elige' : 'Listen and choose') : (isSpanish ? 'Práctica rápida' : 'Quick practice')}</span></span>
            </div>
            <button class="quick-module-guided" type="button" data-quick-module-guided>
              <ion-icon name="pause" aria-hidden="true"></ion-icon><span class="quick-module-guided-copy">${isSpanish ? 'Guiado' : 'Guided'}</span>
            </button>
          </header>

          <main class="quick-practice-module-card">
            <p class="quick-module-count-label">${isDailyChallengeFlow ? (isSpanish ? 'Paso 1 de 2 · Escucha' : 'Step 1 of 2 · Listen') : `${isSpanish ? 'Módulo' : 'Module'} ${moduleIndex + 1} ${isSpanish ? 'de' : 'of'} ${routeModules.length}`}</p>
            <h1 class="quick-module-title">${escapeHtml(isDailyChallengeFlow ? (getField(session, 'title') || moduleTitle) : moduleTitle)}</h1>
            <span class="daily-practice-progress"${isDailyChallengeEnabled() && this._dailyChallengeActive?.gameKey === gameKey ? '' : ' hidden'}>${isSpanish ? 'Reto de hoy · Paso 1 de 2' : "Today's challenge · Step 1 of 2"}</span>
            <div class="quick-module-sound-tabs" role="tablist" aria-label="${isSpanish ? 'Sonidos del módulo' : 'Module sounds'}">
              ${moduleSessions.map((item, index) => `
          <button class="quick-module-sound-tab${index === sessionIndex ? ' active' : ''}${showSessionScores && isSessionComplete(item) ? ' is-complete' : ''}${isSessionPerfect(item) ? ' is-perfect' : showSessionScores && isSessionComplete(item) ? ' is-attempted' : ''}" type="button" role="tab" aria-selected="${index === sessionIndex ? 'true' : 'false'}" data-quick-module-session="${index}">
            ${sessionTabMarkup(item, index)}
                </button>
              `).join('')}
            </div>
            <div class="quick-module-controls">
              <div class="quick-module-mode-tabs" role="tablist" aria-label="${modeLabel}">
                <button class="quick-module-mode-tab${this.quickPracticeModuleMode === 'listen' ? ' active' : ''}" type="button" role="tab" aria-selected="${this.quickPracticeModuleMode === 'listen' ? 'true' : 'false'}" data-quick-module-mode="listen">
                  <ion-icon name="volume-high-outline" aria-hidden="true"></ion-icon>${isSpanish ? 'Escucha' : 'Listen'}
                </button>
                <button class="quick-module-mode-tab${this.quickPracticeModuleMode === 'play' ? ' active' : ''}" type="button" role="tab" aria-selected="${this.quickPracticeModuleMode === 'play' ? 'true' : 'false'}" data-quick-module-mode="play">
                  <ion-icon name="play" aria-hidden="true"></ion-icon>${isSpanish ? 'Juega' : 'Play'}
                </button>
              </div>
              <button class="quick-module-audio${initialAudioVisible ? '' : ' is-visually-hidden'}" type="button" data-quick-module-audio${!initialAudioVisible || game.phase !== 'play' && game.phase !== 'done' ? ' disabled' : ''} aria-hidden="${initialAudioVisible ? 'false' : 'true'}" tabindex="${initialAudioVisible ? '0' : '-1'}" aria-label="${game.phase === 'done' ? (isSpanish ? 'Siguiente sonido' : 'Next sound') : (isSpanish ? 'Volver a escuchar' : 'Play again')}">
                <ion-icon name="${game.phase === 'done' ? 'arrow-forward' : 'volume-high'}" aria-hidden="true"></ion-icon>
              </button>
            </div>
            <div class="quick-module-question">
              <span class="quick-module-question-dots"${this.quickPracticeModuleMode === 'listen' ? ' hidden' : ''} aria-hidden="true">${Array.from({ length: Math.min(4, englishWords.length) }, (_, index) => `<i class="${game.phase === 'done' || index < game.round ? 'is-complete' : index === game.round ? 'active' : ''}"></i>`).join('')}</span>
              <strong>${promptCopy}</strong>
            </div>
            <div class="daily-practice-next"${dailyVoicePending ? '' : ' hidden'}>
              <span class="daily-practice-next-label">${isSpanish ? 'Último paso · pronuncia' : 'Final step · say it'}</span>
              <strong>${escapeHtml(dailyVoiceWord)}</strong>
              <button type="button" data-daily-voice-start>${isSpanish ? 'Pronunciar ahora' : 'Say it now'}</button>
            </div>
            <div class="quick-module-word-grid">${wordsMarkup}</div>
            <footer class="quick-module-navigation">
              <button class="quick-module-nav-btn" type="button" data-quick-module-prev aria-label="${isSpanish ? 'Módulo anterior' : 'Previous module'}"${moduleIndex === 0 ? ' disabled' : ''}>
                <ion-icon name="chevron-back" aria-hidden="true"></ion-icon>
              </button>
              <div class="quick-module-page-dots" aria-label="${isSpanish ? `Módulo ${moduleIndex + 1} de ${routeModules.length}` : `Module ${moduleIndex + 1} of ${routeModules.length}`}" aria-hidden="true">
                ${routeModules.map((item, index) => `<i class="${index === moduleIndex ? 'active' : isModuleComplete(item) ? 'is-complete' : ''}"></i>`).join('')}
              </div>
              <button class="quick-module-nav-btn" type="button" data-quick-module-next aria-label="${isSpanish ? 'Módulo siguiente' : 'Next module'}"${moduleIndex >= routeModules.length - 1 ? ' disabled' : ''}>
                <ion-icon name="chevron-forward" aria-hidden="true"></ion-icon>
              </button>
            </footer>
          </main>
        </div>
      </ion-content>
    `;
    this.bindPlanHeroEvents();

    const updateSelection = (nextModuleIndex, nextSessionIndex = 0) => {
      const nextModule = routeModules[nextModuleIndex];
      const nextSession = nextModule && Array.isArray(nextModule.sessions) ? nextModule.sessions[nextSessionIndex] : null;
      if (!nextModule || !nextSession) return;
      if (this._dailyChallengeActive?.gameKey !== `${route.id}:${nextModule.id}:${nextSession.id}`) this._dailyChallengeActive = null;
      if (this._quickPracticeWordAudio) {
        this._quickPracticeWordAudio.pause();
        this._quickPracticeWordAudio = null;
      }
      if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
      if (this.quickPracticeModuleMode === 'play' && nextModuleIndex === this.quickPracticeModuleView?.moduleIndex) {
        const nextGameKey = `${route.id}:${nextModule.id}:${nextSession.id}`;
        this._quickPracticeForceReplayKey = nextGameKey;
        if (this.quickPracticeGame?.key === nextGameKey) this.quickPracticeGame.key = '';
      } else this._quickPracticeForceReplayKey = '';
      this.quickPracticeModuleView = { routeId: route.id, moduleIndex: nextModuleIndex, sessionIndex: nextSessionIndex };
      this._suppressNextHomeSelectionRender = true;
      setSelection({ routeId: route.id, moduleId: nextModule.id, sessionId: nextSession.id });
      this.renderQuickPracticeModuleScreen(route, this.currentUiLocale || uiLocale);
      if (this.quickPracticeModuleMode === 'play' && this.quickPracticeGame?.phase === 'preview') startQuickGame();
    };
    const screenEl = this.querySelector('.quick-practice-module-screen');
    const refreshGame = () => this.renderQuickPracticeModuleScreen(route, this.currentUiLocale || uiLocale);
    const stopQuickAudio = () => {
      if (this._quickPracticeWordAudio) {
        this._quickPracticeWordAudio.pause();
        this._quickPracticeWordAudio = null;
      }
    };
    const playEnglishWord = (word, onFinish) => {
      stopQuickAudio();
      const payload = getSpeakSessionAudioPayload('en', word);
      const audioUrl = String(payload && payload.audio_url || '').trim();
      if (!audioUrl) {
        onFinish?.();
        return;
      }
      const audio = new Audio(audioUrl);
      this._quickPracticeWordAudio = audio;
      const finish = () => {
        if (this._quickPracticeWordAudio !== audio) return;
        this._quickPracticeWordAudio = null;
        onFinish?.();
      };
      audio.addEventListener('ended', finish, { once: true });
      audio.addEventListener('error', finish, { once: true });
      audio.play().catch(finish);
    };
    const beginRoundAudio = () => {
      const currentGame = this.quickPracticeGame;
      if (currentGame?.timer) clearTimeout(currentGame.timer);
      if (currentGame) currentGame.timer = null;
      const targetIndex = currentGame?.sequence?.[currentGame.round];
      if (targetIndex === undefined || targetIndex === null) return;
      const playbackKey = currentGame.key;
      currentGame.phase = 'speaking';
      currentGame.speaking = true;
      currentGame.playingIndex = null;
      refreshGame();
      playEnglishWord(currentGame.words[targetIndex], () => {
        if (this.quickPracticeGame !== currentGame || currentGame.key !== playbackKey) return;
        currentGame.speaking = false;
        currentGame.phase = 'play';
        refreshGame();
      });
    };
    const startQuickGame = () => {
      const currentGame = this.quickPracticeGame;
      if (!currentGame.words.length) return;
      if (currentGame.timer) clearTimeout(currentGame.timer);
      const rounds = Math.min(4, currentGame.words.length);
      const sequence = [];
      let previous = -1;
      for (let round = 0; round < rounds; round += 1) {
        let target = Math.floor(Math.random() * currentGame.words.length);
        if (currentGame.words.length > 1 && target === previous) target = (target + 1 + Math.floor(Math.random() * (currentGame.words.length - 1))) % currentGame.words.length;
        sequence.push(target);
        previous = target;
      }
      stopQuickAudio();
      currentGame.phase = 'speaking';
      currentGame.sequence = sequence;
      currentGame.round = 0;
      currentGame.marks = {};
      currentGame.missed = false;
      currentGame.missedWords = [];
      currentGame.firstTry = 0;
      currentGame.speaking = true;
      currentGame.locked = false;
      currentGame.flash = null;
      currentGame.playingIndex = null;
      refreshGame();
      currentGame.timer = setTimeout(beginRoundAudio, 280);
    };
    const advanceQuickRound = () => {
      const currentGame = this.quickPracticeGame;
      currentGame.timer = null;
      if (currentGame.round + 1 >= currentGame.sequence.length) {
        currentGame.phase = 'done';
        currentGame.locked = false;
        currentGame.flash = null;
        currentGame.speaking = false;
        currentGame.marks = {};
        this.quickPracticeProgress[`${route.id}:${currentGame.sessionId}`] = {
          completed: true,
          firstTry: currentGame.firstTry,
          lastPlayedAt: Date.now()
        };
        try { localStorage.setItem(HOME_QUICK_PRACTICE_PROGRESS_KEY, JSON.stringify(this.quickPracticeProgress)); } catch (_) {}
        this.syncQuickPracticeProgressToBackend();
        const challenge = this._dailyChallengeActive;
        if (challenge && challenge.gameKey === currentGame.key && isDailyChallengeEnabled()) {
          const firstWord = currentGame.words[currentGame.sequence[0]];
          challenge.stage = 'voice';
          challenge.word = currentGame.missedWords[0] || firstWord || currentGame.words[0];
          challenge.firstTry = currentGame.firstTry;
          challenge.rounds = currentGame.sequence.length;
          setDailyChallengePending({
            routeId: route.id,
            moduleId: module.id,
            sessionId: currentGame.sessionId,
            word: challenge.word,
            firstTry: challenge.firstTry,
            rounds: challenge.rounds,
            startedAt: challenge.startedAt
          });
          trackAnalyticsEvent('daily_practice_listening_complete', {
            route_id: route.id,
            session_id: currentGame.sessionId,
            first_try: currentGame.firstTry,
            rounds: currentGame.sequence.length
          });
        }
        refreshGame();
        return;
      }
      currentGame.round += 1;
      currentGame.marks = {};
      currentGame.missed = false;
      currentGame.locked = false;
      currentGame.flash = null;
      currentGame.phase = 'speaking';
      refreshGame();
      currentGame.timer = setTimeout(beginRoundAudio, 280);
    };
    screenEl?.addEventListener('click', (event) => {
      const dailyVoiceButton = event.target && typeof event.target.closest === 'function'
        ? event.target.closest('[data-daily-voice-start]') : null;
      if (dailyVoiceButton && screenEl.contains(dailyVoiceButton)) {
        const challenge = this._dailyChallengeActive;
        if (!challenge || challenge.gameKey !== gameKey || challenge.stage !== 'voice' || !challenge.word) return;
        this.startDailyPracticeVoice(challenge, route, module, session);
        return;
      }
      const actionButton = event.target && typeof event.target.closest === 'function'
        ? event.target.closest('[data-quick-module-audio]')
        : null;
      if (actionButton && screenEl.contains(actionButton) && this.quickPracticeModuleMode === 'play') {
        if (this.quickPracticeGame.phase === 'done') {
          const liveView = this.quickPracticeModuleView || { moduleIndex, sessionIndex };
          const liveModule = routeModules[liveView.moduleIndex];
          const liveSessions = Array.isArray(liveModule?.sessions) ? liveModule.sessions : [];
          if (liveView.sessionIndex + 1 < liveSessions.length) updateSelection(liveView.moduleIndex, liveView.sessionIndex + 1);
          return;
        }
        if (!this.quickPracticeGame.speaking && this.quickPracticeGame.phase === 'play') beginRoundAudio();
        return;
      }
      const wordCard = event.target && typeof event.target.closest === 'function'
        ? event.target.closest('[data-quick-module-word]')
        : null;
      if (wordCard && screenEl.contains(wordCard) && (this.quickPracticeModuleMode === 'listen' || this.quickPracticeGame.phase === 'done')) {
        const word = String(wordCard.dataset.quickModuleWord || '').trim();
        const index = Number(wordCard.dataset.quickModuleWordIndex);
        const payload = getSpeakSessionAudioPayload('en', word);
        const audioUrl = String(payload && payload.audio_url || '').trim();
        if (audioUrl) {
          const currentGame = this.quickPracticeGame;
          const playbackKey = currentGame.key;
          currentGame.heard[index] = true;
          currentGame.playingIndex = index;
          refreshGame();
          playEnglishWord(word, () => {
            if (this.quickPracticeGame !== currentGame || currentGame.key !== playbackKey) return;
            currentGame.playingIndex = null;
            refreshGame();
          });
        }
        return;
      }
      const button = event.target && typeof event.target.closest === 'function'
        ? event.target.closest('button')
        : null;
      if (!button || !screenEl.contains(button)) return;
      if (screenEl.classList.contains('is-daily-challenge') &&
          !button.matches('[data-quick-module-back], [data-quick-module-audio], [data-quick-module-word], [data-daily-voice-start]')) return;
      const index = Number(button.dataset.quickModuleWordIndex);
      const currentView = this.quickPracticeModuleView || { moduleIndex: 0, sessionIndex: 0 };
      const currentModuleIndex = Math.max(0, Math.min(routeModules.length - 1, Number(currentView.moduleIndex) || 0));
      const currentModule = routeModules[currentModuleIndex];
      const currentSessions = Array.isArray(currentModule && currentModule.sessions) ? currentModule.sessions : [];
      const currentSessionIndex = Math.max(0, Math.min(currentSessions.length - 1, Number(currentView.sessionIndex) || 0));
      const currentSession = currentSessions[currentSessionIndex];
      if (button.hasAttribute('data-quick-module-back')) {
        this._dailyChallengeActive = null;
        this.setDailyChallengeFocus(false);
        if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
        if (this._quickPracticeWordAudio) {
          this._quickPracticeWordAudio.pause();
          this._quickPracticeWordAudio = null;
        }
        if (this.quickPracticeGame) this.quickPracticeGame.key = '';
        this.quickPracticeModuleView = null;
        this.render();
        return;
      }
      if (button.hasAttribute('data-quick-module-guided')) {
        this._dailyChallengeActive = null;
        this.setDailyChallengeFocus(false);
        if (this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
        if (this._quickPracticeWordAudio) {
          this._quickPracticeWordAudio.pause();
          this._quickPracticeWordAudio = null;
        }
        const currentSelection = currentSession;
        this.trainingMode = 'guided';
        this.quickPracticeModuleView = null;
        this.expandedRouteId = route.id;
        this.expandedModuleId = currentModule.id;
        try { localStorage.setItem(HOME_TRAINING_MODE_KEY, 'guided'); } catch (_) {}
        this._suppressNextHomeSelectionRender = true;
        setSelection({ routeId: route.id, moduleId: currentModule.id, sessionId: currentSelection.id });
        this.render();
        return;
      }
      if (button.hasAttribute('data-quick-module-next')) {
        if (currentModuleIndex + 1 < routeModules.length) updateSelection(currentModuleIndex + 1, 0);
        return;
      }
      if (button.hasAttribute('data-quick-module-session')) {
        updateSelection(currentModuleIndex, Number(button.dataset.quickModuleSession) || 0);
        return;
      }
      if (button.hasAttribute('data-quick-module-mode')) {
        const nextMode = button.dataset.quickModuleMode === 'play' ? 'play' : 'listen';
        const modeChanged = nextMode !== this.quickPracticeModuleMode;
        if (modeChanged && this.quickPracticeGame?.timer) clearTimeout(this.quickPracticeGame.timer);
        this.quickPracticeModuleMode = nextMode;
        if (modeChanged && nextMode === 'listen') {
          stopQuickAudio();
          this.quickPracticeGame.phase = 'preview';
          this.quickPracticeGame.sequence = [];
          this.quickPracticeGame.round = 0;
          this.quickPracticeGame.marks = {};
          this.quickPracticeGame.missed = false;
          this.quickPracticeGame.speaking = false;
          this.quickPracticeGame.locked = false;
          this.quickPracticeGame.flash = null;
          this.quickPracticeGame.playingIndex = null;
        } else if (nextMode === 'play' && (this.quickPracticeGame.phase === 'preview' || this.quickPracticeGame.phase === 'done')) {
          startQuickGame();
        }
        this.renderQuickPracticeModuleScreen(route, this.currentUiLocale || uiLocale);
        return;
      }
      if (this.quickPracticeModuleMode === 'play' && button.hasAttribute('data-quick-module-word')) {
        const liveGame = this.quickPracticeGame;
        if (liveGame.phase !== 'play' || liveGame.speaking || liveGame.locked || liveGame.marks[index] === 'bad') return;
        const target = liveGame.sequence[liveGame.round];
        if (index === target) {
          liveGame.marks[index] = 'ok';
          liveGame.locked = true;
          liveGame.flash = index;
          if (!liveGame.missed) liveGame.firstTry += 1;
          liveGame.phase = 'correct';
          refreshGame();
          liveGame.timer = setTimeout(advanceQuickRound, 1300);
        } else {
          liveGame.marks[index] = 'bad';
          liveGame.missed = true;
          const missedWord = liveGame.words[target];
          if (missedWord && !liveGame.missedWords.includes(missedWord)) liveGame.missedWords.push(missedWord);
          liveGame.phase = 'wrong';
          refreshGame();
          liveGame.timer = setTimeout(beginRoundAudio, 600);
        }
        return;
      }
      if (button.hasAttribute('data-quick-module-prev') && currentModuleIndex > 0) {
        updateSelection(currentModuleIndex - 1);
        return;
      }
      if (button.hasAttribute('data-quick-module-next') && currentModuleIndex < routeModules.length - 1) {
        updateSelection(currentModuleIndex + 1);
      }
    });
    syncImageFallbacks();
    if (this._dailyChallengeAutoStart) {
      this._dailyChallengeAutoStart = false;
      if (this.quickPracticeModuleMode === 'play' && this.quickPracticeGame?.phase === 'preview') startQuickGame();
    }
  }

  _renderSync(options = {}) {
    this.clearRoutesCenterScrollTimers();
    this.applyPendingHomeReturnViewState();
    this.journeySheetController.syncFromStorage();
    this.journeySheetExpanded = this.journeySheetController.state.expanded;
    if (this.journeySheetExpanded) {
      this.journeySheetExpandedOffset = this.journeySheetController.state.offset;
    }
    const baseLocale = this.getBaseLocale();
    const uiLocale = this.getUiLocale(baseLocale);
    const copy = getHomeCopy(uiLocale);
    const speakCopy = getSpeakCopy(uiLocale) || {};
    const tabTitle = copy.planTitle;
    this.currentUiLocale = uiLocale;
    this.currentPlanMessage = copy.planMessage || '';
    const planLines = this.extractNarrationLines(this.currentPlanMessage);
    const planRestLine = planLines[0] || null;
    const planRestHtml = planRestLine
      ? planRestLine.html && planRestLine.html.trim()
        ? planRestLine.html
        : planRestLine.text
      : copy.planMessage || '';
    const planMascotSrc = this.getPlanMascotFramePath(this.planMascotFrameIndex);

    const routes = getRoutes();
    this.classList.toggle('home-quick-mode', this.trainingMode === 'quick');
    const modeLabels = uiLocale === 'es'
      ? { quick: 'Práctica rápida', guided: 'Modo guiado', description: 'Entrena tu oído: escucha una palabra y elige cuál has oído.', routes: 'Rutas de entrenamiento', modules: 'módulos', premium: 'Premium' }
      : { quick: 'Quick practice', guided: 'Guided mode', description: 'Train your ear: listen to a word and choose what you heard.', routes: 'Training routes', modules: 'modules', premium: 'Premium' };
    this.currentPlanMessage = this.trainingMode === 'quick' ? modeLabels.description : (copy.planMessage || '');
    const planBubbleHtml = this.trainingMode === 'quick' ? modeLabels.description : planRestHtml;
    const modeSelectorMarkup = `
      <div class="training-mode-switch-wrap">
        <div class="profile-segmented-tabs training-mode-segmented-tabs" role="tablist" aria-label="${uiLocale === 'es' ? 'Modo de entrenamiento' : 'Training mode'}">
          <button class="profile-segmented-btn${this.trainingMode === 'quick' ? ' active' : ''}" type="button" role="tab" aria-selected="${this.trainingMode === 'quick' ? 'true' : 'false'}" data-training-mode="quick"><ion-icon class="training-mode-icon" name="flash" aria-hidden="true"></ion-icon>${modeLabels.quick}</button>
          <button class="profile-segmented-btn${this.trainingMode === 'guided' ? ' active' : ''}" type="button" role="tab" aria-selected="${this.trainingMode === 'guided' ? 'true' : 'false'}" data-training-mode="guided"><ion-icon class="training-mode-icon" name="pause" aria-hidden="true"></ion-icon>${modeLabels.guided}</button>
        </div>
      </div>
    `;
    const bindTrainingModeSelector = () => {
      this.querySelectorAll('[data-training-mode]').forEach((button) => {
        button.addEventListener('click', () => {
          const nextMode = button.dataset.trainingMode;
          if (!['quick', 'guided'].includes(nextMode) || nextMode === this.trainingMode) return;
          this.trainingMode = nextMode;
          try { localStorage.setItem(HOME_TRAINING_MODE_KEY, nextMode); } catch (_) {}
          this.currentPlanMessage = nextMode === 'quick' ? modeLabels.description : (copy.planMessage || '');
          this.classList.toggle('home-quick-mode', nextMode === 'quick');
          this.querySelectorAll('[data-training-mode]').forEach((modeButton) => {
            const selected = modeButton.dataset.trainingMode === nextMode;
            modeButton.classList.toggle('active', selected);
            modeButton.setAttribute('aria-selected', selected ? 'true' : 'false');
          });
          const bubbleTextEl = this.querySelector('.journey-plan-bubble-text');
          if (bubbleTextEl) {
            bubbleTextEl.innerHTML = `<span class="free-ride-hero-bubble-icon" aria-hidden="true"><ion-icon name="volume-high-outline"></ion-icon></span>${nextMode === 'quick' ? modeLabels.description : planRestHtml}`;
          }
          if (this.dataset.homeRenderState !== 'ready') return;
          const accordionEl = this.querySelector('.journey-accordion');
          if (accordionEl) {
            applyTrainingModeAccordionLayout(accordionEl);
            accordionEl.innerHTML = nextMode === 'quick' ? quickRoutesMarkup : accordionMarkup;
            if (nextMode === 'quick') bindQuickPracticeRouteInteractions();
            else bindAccordionInteractions();
          }
          const sheetMainEl = this.querySelector('.journey-sheet-main');
          if (sheetMainEl) sheetMainEl.scrollTop = 0;
          this.setPlanBubbleSpeaking(this.planMascotIsTalking);
        });
      });
    };
    const isInitialTrainingLoad = !routes.length && this._loadingTrainingData;
    this.classList.toggle('home-initial-loading', isInitialTrainingLoad);
    const readLocalizedField = (entry, fieldName) => {
      return getLocalizedContentField(entry, fieldName, uiLocale) || '';
    };
    const getRouteTitle = (route) => readLocalizedField(route, 'title');
    const getRouteNote = (route) => readLocalizedField(route, 'note');
    const getModuleTitle = (module) => readLocalizedField(module, 'title');
    const getModuleSubtitle = (module) => readLocalizedField(module, 'subtitle');
    const getSessionTitle = (session) => readLocalizedField(session, 'title');
    const getSessionTitleParts = (session) => {
      const title = String(getSessionTitle(session) || '').trim();
      if (!title) return { primary: '', secondary: '' };
      const match = title.match(/^(the\s+.+?\s+sound)\s+(?:in\s+)?(.+)$/i);
      if (!match) return { primary: title, secondary: '' };
      const primary = String(match[1] || '').trim();
      const secondary = String(match[2] || '').trim();
      if (!primary) return { primary: title, secondary: '' };
      return secondary ? { primary, secondary: `in ${secondary}` } : { primary, secondary: '' };
    };
    const getSessionCircleLabel = (session) => {
      const title = String(getSessionTitle(session) || '').trim();
      if (!title) return '';
      const tokens = title
        .replace(/[()[\],.]/g, ' ')
        .split(/\s+/)
        .map((token) => String(token || '').replace(/^[^A-Za-zÀ-ÿ0-9]+|[^A-Za-zÀ-ÿ0-9]+$/g, ''))
        .filter(Boolean);
      for (const token of tokens) {
        const upper = token.toUpperCase();
        if (/^[A-ZÀ-ÖØ-Þ0-9]{1,2}$/.test(upper)) {
          return upper;
        }
      }
      const stopWords = new Set([
        'the', 'a', 'an', 'in', 'as', 'of', 'to', 'and', 'vs',
        'sound', 'sounds', 'basic', 'short', 'long', 'voiced', 'voiceless',
        'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'en', 'al',
        'sonido', 'sonidos'
      ]);
      const meaningful = tokens.find((token) => !stopWords.has(token.toLowerCase())) || tokens[0] || title;
      const letters = String(meaningful || '')
        .replace(/[^A-Za-zÀ-ÿ0-9]/g, '')
        .trim();
      if (!letters) return '';
      return letters.slice(0, 2).toUpperCase();
    };
    const getSessionCircleColorMap = (sessions, seed) => {
      const palette = shufflePalette(seed, SESSION_CIRCLE_COLORS);
      const assigned = new Map();
      const usedColors = new Set();
      (Array.isArray(sessions) ? sessions : []).forEach((session) => {
        if (!session) return;
        const titleForHash = String(session.title_en || session.id || '').trim();
        const preferredIndex = hashTextToIndex(`${seed}:${titleForHash}`, palette.length);
        let chosenColor = palette[preferredIndex] || palette[0] || SESSION_CIRCLE_COLORS[0];
        for (let offset = 0; offset < palette.length; offset += 1) {
          const candidate = palette[(preferredIndex + offset) % palette.length];
          if (candidate && !usedColors.has(candidate)) {
            chosenColor = candidate;
            break;
          }
        }
        usedColors.add(chosenColor);
        assigned.set(session.id, chosenColor);
      });
      return assigned;
    };
    if (!routes.length) {
      const loadingLabel = String(copy.loading || speakCopy.loading || 'Loading...').trim();
      this.innerHTML = `
        ${renderAppHeader({ title: tabTitle, rewardBadgesId: 'home-reward-badges', locale: uiLocale })}
        <ion-content fullscreen class="home-journey free-ride-content secret-content">
          <div class="speak-shell free-ride-shell journey-shell">
            <section class="free-ride-hero-card journey-plan-card onboarding-intro-card">
              <div class="free-ride-hero-stage journey-plan-stage">
                <span class="journey-plan-mascot-wrap free-ride-mascot-wrap" aria-hidden="true">
                  <img
                    class="onboarding-intro-cat free-ride-mascot"
                    id="home-plan-mascot"
                    src="${planMascotSrc}"
                    alt=""
                  >
                </span>
                <div class="journey-plan-body">
                  <p class="onboarding-intro-bubble free-ride-hero-bubble journey-plan-bubble hero-playable-bubble">
                    <span class="journey-plan-bubble-text"><span class="free-ride-hero-bubble-icon" aria-hidden="true"><ion-icon name="volume-high-outline"></ion-icon></span>${planBubbleHtml}</span>
                  </p>
                </div>
              </div>
            </section>
            <section class="free-ride-card journey-sheet" data-sheet-state="${this.journeySheetExpanded ? 'expanded' : 'collapsed'}">
              <button class="free-ride-card-handle journey-sheet-handle${isHandleHintSeen() ? '' : ' has-hint'}" type="button" aria-label="${this.getJourneySheetAriaLabel(this.journeySheetExpanded, uiLocale)}" aria-expanded="${this.journeySheetExpanded ? 'true' : 'false'}">
                <span class="free-ride-card-handle-pill journey-sheet-handle-pill" aria-hidden="true"></span>
                <span class="handle-hint${isHandleHintSeen() ? ' handle-hint-out' : ''}" aria-hidden="true"><ion-icon name="chevron-up-outline"></ion-icon><span class="handle-hint-label">${this.getJourneySheetHintLabel(this.journeySheetExpanded, uiLocale)}</span></span>
              </button>
              <div class="free-ride-card-main journey-sheet-main">
                ${modeSelectorMarkup}
                <div class="journey-accordion">
                  <div class="reference-empty">${loadingLabel}</div>
                </div>
              </div>
            </section>
          </div>
        </ion-content>
      `;
      this.dataset.homeRenderState = 'loading';
      this.bindPlanHeroEvents(options);
      const journeySheetHandleEl = this.getJourneySheetHandleEl();
      journeySheetHandleEl?.addEventListener('pointerdown', (event) => {
        this.startJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointermove', (event) => {
        this.moveJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointerup', (event) => {
        this.finishJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointercancel', () => {
        this.cancelJourneySheetDrag();
      });
      journeySheetHandleEl?.addEventListener('lostpointercapture', () => {
        this.cancelJourneySheetDrag();
      });
      journeySheetHandleEl?.addEventListener('click', (event) => {
        this.handleJourneySheetHandleClick(event);
      });
      journeySheetHandleEl?.addEventListener('keydown', (event) => {
        const key = event && event.key ? event.key : '';
        if (key !== 'Enter' && key !== ' ') return;
        event.preventDefault();
        this.toggleJourneySheet({ animate: true });
      });
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      this.applyJourneySheetState({ animate: false, force: true });
      this.scheduleLayoutSync(0);
      if (!this._loadingTrainingData && !this._trainingDataLoadAttempted) {
        this._loadingTrainingData = true;
        this._trainingDataLoadAttempted = true;
        ensureTrainingData()
          .catch((err) => {
            console.warn('[home] training data load failed', err);
          })
          .finally(() => {
            this._loadingTrainingData = false;
            if (this.isConnected) this.render();
          });
      }
      this.renderPlanMascotFrame(this.planMascotFrameIndex);
      this.setPlanBubbleSpeaking(this.planMascotIsTalking);
      return;
    }

    const {
      route: activeRoute,
      module: activeModule,
      session: activeSession
    } = resolveSelection(getSelection());
    if (!activeRoute || !activeModule || !activeSession) {
      this.setDailyChallengeFocus(false);
      return;
    }
    if (this.quickPracticeModuleView) {
      const moduleRoute = routes.find((route) => route.id === this.quickPracticeModuleView.routeId);
      if (!moduleRoute || (moduleRoute.disponible === false && !isPremiumPlanUser())) {
        this._quickPracticeFlow?.destroy();
        this._quickPracticeFlow = null;
        this.classList.remove('qp7-active');
        this.closest('tabs-page')?.classList.remove('quick-practice-focus');
        this.quickPracticeModuleView = null;
      } else {
        if (this.quickPracticeModuleView.v7 && !this._dailyChallengeActive) {
          if (!this._quickPracticeFlow || this._quickPracticeFlow.route.id !== moduleRoute.id) {
            this._quickPracticeFlow?.destroy();
            this._quickPracticeFlow = new QuickPracticeFlow(this, moduleRoute, uiLocale, this.quickPracticeModuleView.selectedModule);
          }
          this._quickPracticeFlow.locale = uiLocale;
          this._quickPracticeFlow.render();
          return;
        }
        this.renderQuickPracticeModuleScreen(moduleRoute, uiLocale);
        return;
      }
    }
    this.closest('tabs-page')?.classList.remove('quick-practice-focus');
    this.classList.remove('qp7-active');
    this.setDailyChallengeFocus(false);

    const DEFAULT_TONE_SCALE = [
      { min: 80, tone: 'good' },
      { min: 60, tone: 'okay' },
      { min: 0, tone: 'bad' }
    ];

    const getDefaultTonePhrases = () => {
      return getSpeakFeedbackPhrases(uiLocale);
    };

    const resolveToneListMap = (source, fallback) => {
      const tones = ['good', 'okay', 'bad', 'neutral'];
      const safeSource = source && typeof source === 'object' ? source : {};
      const safeFallback = fallback && typeof fallback === 'object' ? fallback : {};
      const output = {};
      tones.forEach((tone) => {
        const fromSource = Array.isArray(safeSource[tone])
          ? safeSource[tone].map((item) => String(item || '').trim()).filter(Boolean)
          : [];
        const fromFallback = Array.isArray(safeFallback[tone])
          ? safeFallback[tone].map((item) => String(item || '').trim()).filter(Boolean)
          : [];
        output[tone] = fromSource.length ? fromSource : fromFallback;
      });
      return output;
    };

    const getFeedbackConfig = () => {
      const config = window.r34lp0w3r && window.r34lp0w3r.speakFeedback;
      const toneScale =
        config && Array.isArray(config.toneScale) ? config.toneScale : DEFAULT_TONE_SCALE;
      const tonePhrasesByLocale =
        config && config.tonePhrasesByLocale && typeof config.tonePhrasesByLocale === 'object'
          ? config.tonePhrasesByLocale
          : config && config.labelPhrasesByLocale && typeof config.labelPhrasesByLocale === 'object'
            ? config.labelPhrasesByLocale
            : null;
      const labelScaleByLocale =
        config && config.labelScaleByLocale && typeof config.labelScaleByLocale === 'object'
          ? config.labelScaleByLocale
          : null;
      const labelScaleI18n =
        config && config.labelScale_i18n && typeof config.labelScale_i18n === 'object'
          ? config.labelScale_i18n
          : null;
      const preferredLabelScale = labelScaleByLocale
        ? labelScaleByLocale[uiLocale]
        : labelScaleI18n
          ? labelScaleI18n[uiLocale]
          : null;
      const fallbackLabelScale =
        config && Array.isArray(config.labelScale) && uiLocale === 'en' ? config.labelScale : null;
      const fallbackTonePhrases = getDefaultTonePhrases();
      const preferredTonePhrases = tonePhrasesByLocale ? tonePhrasesByLocale[uiLocale] : null;
      const labelScale = Array.isArray(preferredLabelScale)
        ? preferredLabelScale
        : Array.isArray(fallbackLabelScale)
          ? fallbackLabelScale
          : [];
      return {
        toneScale,
        tonePhrases: resolveToneListMap(
          preferredTonePhrases,
          deriveTonePhrasesFromLabelScale(labelScale, toneScale, fallbackTonePhrases)
        )
      };
    };

    const normalizeScale = (scale, key) => {
      const list = (scale || []).filter(
        (item) => item && typeof item.min === 'number' && typeof item[key] === 'string' && item[key]
      );
      if (!list.length) return [];
      return list.slice().sort((a, b) => b.min - a.min);
    };

    const resolveFromScale = (scale, value, key, fallback) => {
      const match = scale.find((item) => value >= item.min);
      if (match && match[key]) return match[key];
      return fallback;
    };

    const deriveTonePhrasesFromLabelScale = (labelScale, toneScale, fallbackTonePhrases) => {
      const normalizedLabels = normalizeScale(labelScale, 'label');
      const normalizedTones = normalizeScale(toneScale, 'tone');
      const derived = {};
      normalizedTones.forEach((entry, index) => {
        const previous = normalizedTones[index - 1];
        const max = index === 0 ? Number.POSITIVE_INFINITY : previous.min - 1;
        derived[entry.tone] = normalizedLabels
          .filter((item) => item.min >= entry.min && item.min <= max)
          .map((item) => item.label);
      });
      return resolveToneListMap(derived, fallbackTonePhrases);
    };

    const pickStableListItem = (items, seed, fallback) => {
      const list = Array.isArray(items)
        ? items.map((item) => String(item || '').trim()).filter(Boolean)
        : [];
      if (!list.length) return fallback;
      const base = String(seed || list.join('|'));
      let hash = 0;
      for (let idx = 0; idx < base.length; idx += 1) {
        hash = (hash * 31 + base.charCodeAt(idx)) >>> 0;
      }
      return list[hash % list.length];
    };

    const getScoreTone = (percent) => {
      const value = typeof percent === 'number' ? percent : 0;
      if (value <= 0) return 'neutral';
      const { toneScale } = getFeedbackConfig();
      const normalized = normalizeScale(toneScale, 'tone');
      return resolveFromScale(normalized, value, 'tone', 'bad');
    };

    const getScoreLabel = (percent, seed = '') => {
      const value = typeof percent === 'number' ? percent : 0;
      const tone = getScoreTone(value);
      const { tonePhrases } = getFeedbackConfig();
      const fallbackTonePhrases = getDefaultTonePhrases();
      const fallbackList =
        fallbackTonePhrases && Array.isArray(fallbackTonePhrases[tone])
          ? fallbackTonePhrases[tone]
          : [];
      return pickStableListItem(
        tonePhrases && Array.isArray(tonePhrases[tone]) ? tonePhrases[tone] : [],
        `${seed}|${tone}|${value}`,
        fallbackList[0] || getDefaultTonePhrases().bad[0] || ''
      );
    };

    const getGoodThreshold = () => {
      const { toneScale } = getFeedbackConfig();
      const normalized = normalizeScale(toneScale, 'tone');
      const match = normalized.find((item) => item.tone === 'good');
      return match && typeof match.min === 'number' ? match.min : 80;
    };

    const wordScoresStore =
      window.r34lp0w3r && window.r34lp0w3r.speakWordScores ? window.r34lp0w3r.speakWordScores : {};
    const phraseScoresStore =
      window.r34lp0w3r && window.r34lp0w3r.speakPhraseScores ? window.r34lp0w3r.speakPhraseScores : {};

    const normalizeAttemptWord = (value) => String(value || '').trim().toUpperCase();

    const getSessionValidWordSet = (session) => {
      const words =
        session &&
        session.speak &&
        session.speak.spelling &&
        Array.isArray(session.speak.spelling.words)
          ? session.speak.spelling.words
          : [];
      return new Set(words.map(normalizeAttemptWord).filter(Boolean));
    };

    const pruneStaleSessionAttemptStores = () => {
      if (!window.r34lp0w3r) window.r34lp0w3r = {};
      if (window.r34lp0w3r.homeAttemptStoreCleanupDone) return;
      window.r34lp0w3r.homeAttemptStoreCleanupDone = true;

      const sessionMeta = new Map();
      routes.forEach((route) => {
        const modules = route && Array.isArray(route.modules) ? route.modules : [];
        modules.forEach((module) => {
          const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
          sessions.forEach((session) => {
            if (!session || !session.id) return;
            const words = session && session.speak && session.speak.spelling && Array.isArray(session.speak.spelling.words)
              ? session.speak.spelling.words.map(normalizeAttemptWord).filter(Boolean)
              : [];
            const hasSentence =
              Boolean(
                session &&
                  session.speak &&
                  session.speak.sentence &&
                  String(session.speak.sentence.expected || session.speak.sentence.sentence || '').trim()
              );
            sessionMeta.set(String(session.id), {
              words: new Set(words),
              hasSentence
            });
          });
        });
      });

      let changed = false;
      Object.entries(wordScoresStore).forEach(([sessionId, sessionScores]) => {
        const meta = sessionMeta.get(String(sessionId));
        if (!meta || !sessionScores || typeof sessionScores !== 'object') {
          delete wordScoresStore[sessionId];
          changed = true;
          return;
        }
        Object.keys(sessionScores).forEach((word) => {
          if (!meta.words.has(normalizeAttemptWord(word))) {
            delete sessionScores[word];
            changed = true;
          }
        });
        if (!Object.keys(sessionScores).length) {
          delete wordScoresStore[sessionId];
          changed = true;
        }
      });

      Object.keys(phraseScoresStore).forEach((sessionId) => {
        const meta = sessionMeta.get(String(sessionId));
        if (!meta || !meta.hasSentence) {
          delete phraseScoresStore[sessionId];
          changed = true;
        }
      });

      if (changed && typeof window.persistSpeakStores === 'function') {
        window.persistSpeakStores();
      }
    };

    pruneStaleSessionAttemptStores();

    const hasSessionAttempts = (session) => {
      const words = getSessionValidWordSet(session);
      const wordScores = wordScoresStore[session.id] || {};
      const hasWord = Object.entries(wordScores).some(
        ([word, entry]) =>
          entry &&
          typeof entry.percent === 'number' &&
          entry.percent > 0 &&
          words.has(normalizeAttemptWord(word))
      );
      const phrase = phraseScoresStore[session.id];
      const hasPhrase = phrase && typeof phrase.percent === 'number' && phrase.percent > 0;
      return hasWord || hasPhrase;
    };

    const getWordsPercent = (session) => {
      const words =
        session && session.speak && session.speak.spelling && Array.isArray(session.speak.spelling.words)
          ? session.speak.spelling.words
          : [];
      if (!words.length) return 0;
      const sessionScores = wordScoresStore[session.id] || {};
      const total = words.reduce((sum, word) => {
        const stored = sessionScores[word];
        const value = stored && typeof stored.percent === 'number' ? stored.percent : 0;
        return sum + value;
      }, 0);
      return Math.round(total / words.length);
    };

    const getPhrasePercent = (session) => {
      const stored = phraseScoresStore[session.id];
      if (stored && typeof stored.percent === 'number') return stored.percent;
      return 0;
    };

    const getSessionPercent = (session) => {
      const wordsPercent = getWordsPercent(session);
      const phrasePercent = getPhrasePercent(session);
      return Math.round((wordsPercent + phrasePercent) / 2);
    };

    const getCorrectCount = (session) => {
      const words =
        session && session.speak && session.speak.spelling && Array.isArray(session.speak.spelling.words)
          ? session.speak.spelling.words
          : [];
      const sessionScores = wordScoresStore[session.id] || {};
      const threshold = getGoodThreshold();
      const wordCorrect = words.reduce((sum, word) => {
        const stored = sessionScores[word];
        const value = stored && typeof stored.percent === 'number' ? stored.percent : null;
        return sum + (value !== null && value >= threshold ? 1 : 0);
      }, 0);
      const phrase = phraseScoresStore[session.id];
      const phraseCorrect =
        phrase && typeof phrase.percent === 'number' && phrase.percent >= threshold ? 1 : 0;
      return { correct: wordCorrect + phraseCorrect, total: words.length + 1 };
    };

    const getModulePercent = (module) => {
      const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
      if (!sessions.length) return { started: false, percent: null, tone: 'neutral' };
      const started = sessions.some((session) => hasSessionAttempts(session));
      if (!started) return { started: false, percent: null, tone: 'neutral' };
      const total = sessions.reduce((sum, session) => sum + getSessionPercent(session), 0);
      const percent = Math.round(total / sessions.length);
      const sessionTones = sessions.map((session) => hasSessionAttempts(session)
        ? getScoreTone(getSessionPercent(session))
        : 'neutral');
      const allGood = sessionTones.every((tone) => tone === 'good');
      const allBad = sessionTones.every((tone) => tone === 'bad');
      const tone = allGood ? 'good' : allBad ? 'bad' : 'okay';
      return { started: true, percent, tone };
    };

    function getLastResumeTarget() {
      const linearSessions = [];
      routes.forEach((route) => {
        const modules = route && Array.isArray(route.modules) ? route.modules : [];
        modules.forEach((module) => {
          const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
          sessions.forEach((session) => {
            if (!session || session.id === undefined || session.id === null) return;
            linearSessions.push({
              routeId: String(route && route.id !== undefined && route.id !== null ? route.id : ''),
              moduleId: String(module && module.id !== undefined && module.id !== null ? module.id : ''),
              sessionId: String(session.id),
              session
            });
          });
        });
      });

      const firstReady = linearSessions.find((entry) => !hasSessionAttempts(entry.session));
      if (!firstReady) return null;
      return {
        routeId: firstReady.routeId,
        moduleId: firstReady.moduleId,
        sessionId: firstReady.sessionId
      };
    }

    const getRoutePercent = (route) => {
      const modules = route && Array.isArray(route.modules) ? route.modules : [];
      if (!modules.length) return { started: false, percent: null, tone: 'neutral' };
      const moduleProgress = modules.map((module) => getModulePercent(module));
      const started = moduleProgress.some((entry) => entry.started);
      if (!started) return { started: false, percent: null, tone: 'neutral' };
      const total = moduleProgress.reduce(
        (sum, entry) => sum + (entry.started ? entry.percent : 0),
        0
      );
      const percent = Math.round(total / modules.length);
      const allGood = moduleProgress.every((entry) => entry.started && entry.tone === 'good');
      const allBad = moduleProgress.every((entry) => entry.started && entry.tone === 'bad');
      return {
        started: true,
        percent,
        tone: allGood ? 'good' : allBad ? 'bad' : 'okay',
        unlockTone: getScoreTone(percent)
      };
    };

    const getQuickPracticeRoutePercent = (route) => {
      const modules = Array.isArray(route?.modules) ? route.modules : [];
      if (!modules.length) return { started: false, percent: null, tone: 'neutral' };
      const modulePercents = modules.map((module) => {
        const sessions = Array.isArray(module?.sessions) ? module.sessions : [];
        if (!sessions.length) return 0;
        const sessionPercentTotal = sessions.reduce((sum, session) => {
          const total = Math.min(4, session?.speak?.spelling?.words?.length || 0);
          const progress = this.quickPracticeProgress[`${route.id}:${session.id}`];
          const score = progress?.completed && total > 0
            ? Math.max(0, Math.min(total, Number(progress.firstTry) || 0))
            : 0;
          return sum + (total > 0 ? score / total * 100 : 0);
        }, 0);
        return sessionPercentTotal / sessions.length;
      });
      const started = modules.some((module) => (module.sessions || []).some((session) =>
        Boolean(this.quickPracticeProgress[`${route.id}:${session.id}`]?.completed)
      ));
      if (!started) return { started: false, percent: null, tone: 'neutral' };
      const percent = Math.round(modulePercents.reduce((sum, value) => sum + value, 0) / modulePercents.length);
      return { started: true, percent, tone: getScoreTone(percent), unlockTone: getScoreTone(percent) };
    };

    const showSessionPercentages = this.areSessionPercentagesVisible();

    const clampProgress = (value) => {
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) return 0;
      return Math.max(0, Math.min(100, Math.round(numeric)));
    };

    const getProgressBarFills = (percent) => {
      const normalized = clampProgress(percent);
      const segment = 100 / 3;
      return [0, 1, 2].map((index) => {
        const start = index * segment;
        const fill = ((normalized - start) / segment) * 100;
        return Math.max(0, Math.min(100, fill));
      });
    };

    const renderProgressBars = (percent, tone, contextClass = '') => {
      const fills = getProgressBarFills(percent);
      const label = `${clampProgress(percent)}%`;
      return `<span class="training-progress-bars ${contextClass} is-${tone}" role="img" aria-label="${label}">
        ${fills
          .map(
            (fill, index) =>
              `<span class="training-progress-bar bar-${index + 1}" style="--bar-fill:${fill.toFixed(2)}%"></span>`
          )
          .join('')}
      </span>`;
    };

    const rewardsStore =
      window.r34lp0w3r && window.r34lp0w3r.speakSessionRewards
        ? window.r34lp0w3r.speakSessionRewards
        : {};
    const premiumPlanUser = isPremiumPlanUser();

    const getRouteRewards = (route) => {
      const totals = {};
      const modules = route && Array.isArray(route.modules) ? route.modules : [];
      modules.forEach((module) => {
        const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
        sessions.forEach((session) => {
          if (!session) return;
          const reward = rewardsStore[session.id];
          if (!reward || typeof reward.rewardQty !== 'number') return;
          const icon = reward.rewardIcon || 'trophy';
          totals[icon] = (totals[icon] || 0) + reward.rewardQty;
        });
      });
      return totals;
    };

    const routeProgressList = routes.map((route) => this.trainingMode === 'quick'
      ? getQuickPracticeRoutePercent(route)
      : getRoutePercent(route));
    const isDebug = Boolean(window.r34lp0w3r && window.r34lp0w3r.speakDebug);
    const roadmapEnabled = isTrainingRoadmapEnabled();
    const roadmapMarkerSize = getTrainingRoadmapMarkerSize();
    const roadmapSpacing = getTrainingRoadmapSpacing();
    const applyTrainingModeAccordionLayout = (accordionEl = this.querySelector('.journey-accordion')) => {
      if (!accordionEl) return;
      const useRoadmap = roadmapEnabled;
      accordionEl.classList.toggle('training-roadmap', useRoadmap);
      if (useRoadmap) {
        accordionEl.style.setProperty('--training-roadmap-marker-size', `${roadmapMarkerSize === 'tiny' ? 20 : roadmapMarkerSize === 'small' ? 24 : 28}px`);
        accordionEl.style.setProperty('--training-roadmap-column-width', `${roadmapSpacing === 'tight' ? 26 : roadmapSpacing === 'compact' ? 30 : 34}px`);
        accordionEl.style.setProperty('--training-roadmap-content-gap', `${roadmapSpacing === 'tight' ? 4 : roadmapSpacing === 'compact' ? 8 : 12}px`);
      } else {
        accordionEl.style.removeProperty('--training-roadmap-marker-size');
        accordionEl.style.removeProperty('--training-roadmap-column-width');
        accordionEl.style.removeProperty('--training-roadmap-content-gap');
      }
    };
    const routeUnlockList = routes.map((route, idx) => {
      if (isDebug) return true;
      if (route.disponible === false && !premiumPlanUser) return false;
      if (idx === 0) return true;
      const prev = routeProgressList[idx - 1];
      return prev && (prev.unlockTone || prev.tone) === 'good';
    });
    const resumeTarget = getLastResumeTarget();

    const dailyCandidates = isDailyChallengeEnabled() ? routes.flatMap((route, routeIndex) => {
      if ((routeIndex > 0 && routeUnlockList[routeIndex] !== true) || (route.disponible === false && !premiumPlanUser)) return [];
      return (route.modules || []).flatMap((module, moduleIndex) =>
        (module.sessions || []).flatMap((session, sessionIndex) =>
          Array.isArray(session?.speak?.spelling?.words) && session.speak.spelling.words.length
            ? [{ route, module, session, moduleIndex, sessionIndex,
              progress: this.quickPracticeProgress[`${route.id}:${session.id}`] }]
            : []));
    }) : [];
    const dailyState = getDailyChallengeState();
    const pendingCandidate = dailyState.pending && dailyCandidates.find((item) =>
      item.route.id === dailyState.pending.routeId &&
      item.module.id === dailyState.pending.moduleId &&
      item.session.id === dailyState.pending.sessionId);
    const assignedCandidate = dailyState.assigned && dailyCandidates.find((item) =>
      item.route.id === dailyState.assigned.routeId &&
      item.module.id === dailyState.assigned.moduleId &&
      item.session.id === dailyState.assigned.sessionId);
    const dailyCandidate = pendingCandidate || assignedCandidate || dailyCandidates.find((item) => !item.progress?.completed)
      || dailyCandidates.reduce((weakest, item) => {
        if (!weakest) return item;
        const ratio = (Number(item.progress?.firstTry) || 0) / Math.min(4, item.session.speak.spelling.words.length);
        const previousRatio = (Number(weakest.progress?.firstTry) || 0) / Math.min(4, weakest.session.speak.spelling.words.length);
        return ratio < previousRatio ? item : weakest;
      }, null);
    const dailyCompleted = dailyState.completedToday;
    const dailyResult = dailyCompleted ? dailyState.result : null;
    const dailyResultTone = dailyResult
      ? getScoreTone(Math.max(1, Math.min(
        (dailyResult.firstTry / dailyResult.rounds) * 100,
        dailyResult.matchPercent
      )))
      : 'neutral';
    const dailyCardMarkup = dailyCandidate ? `
      <div class="dc-entry-card${dailyCompleted ? ` is-done tone-${dailyResultTone}` : ''}">
        <ion-icon class="dc-entry-icon" name="${dailyCompleted ? 'checkmark-circle' : 'flash'}" aria-hidden="true"></ion-icon>
        <div class="dc-entry-body">
          <div class="dc-entry-title">${uiLocale === 'es' ? 'Reto de hoy' : "Today's challenge"}</div>
          <div class="dc-entry-sub">${dailyCompleted
            ? dailyResult
              ? `${uiLocale === 'es' ? 'Completado hoy · A la primera' : 'Completed today · First try'} ${dailyResult.firstTry}/${dailyResult.rounds} · ${uiLocale === 'es' ? 'Voz' : 'Voice'} ${dailyResult.matchPercent}%`
              : (uiLocale === 'es' ? 'Completado hoy · puedes repetirlo' : 'Completed today · replay it anytime')
            : pendingCandidate
              ? `${uiLocale === 'es' ? 'Queda pronunciar' : 'Now say'} · ${escapeHtml(dailyState.pending.word)}`
            : `${uiLocale === 'es' ? 'Escucha, elige y pronuncia ·' : 'Listen, choose and say ·'} ${escapeHtml(getSessionTitle(dailyCandidate.session))}`}</div>
        </div>
        <button class="dc-entry-btn" type="button" data-daily-practice-start>${dailyCompleted
          ? (uiLocale === 'es' ? 'Repetir reto' : 'Replay challenge')
          : pendingCandidate
            ? (uiLocale === 'es' ? 'Continuar' : 'Continue')
          : (uiLocale === 'es' ? 'Empezar' : 'Start')}</button>
      </div>` : '';

    const map = quickMapEnabled() ? quickMapState(routes, this.quickPracticeProgress, routes.map((route, i) =>
      (route.disponible !== false || premiumPlanUser) &&
      (isDebug || i === 0 || getQuickPracticeRoutePercent(routes[i - 1]).unlockTone === 'good')
    )) : null;
    const mapCopy = (es, en) => uiLocale === 'es' ? es : en;
    const wrapQuickRoute = (markup, index, current) => roadmapEnabled
      ? `<div class="training-roadmap-item${current ? ' is-current' : ''}">
          <div class="training-roadmap-marker" aria-hidden="true"><span>${index + 1}</span></div>
          <div class="training-roadmap-content">${markup}</div>
        </div>`
      : markup;
    const mapRoute = (route, i) => {
      const entry = map.entries[i];
      const expanded = map.open === i;
      const action = entry.done ? mapCopy('Repasar', 'Review') : entry.started ? mapCopy('Seguir', 'Continue') : mapCopy('Empezar', 'Start');
      const premium = route.disponible === false && !premiumPlanUser;
      const attrs = `type="button" class="quick-practice-route-header" data-route-id="${escapeHtml(route.id)}" data-locked="${entry.unlocked ? 0 : 1}"`;
      const cards = entry.unlocked ? route.modules.map((module, index) => {
        const { tones, accessible } = entry.modules[index];
        const word = module.sessions[0]?.speak?.spelling?.words?.[0];
        const bars = tones.map(t => `<span class="quick-practice-module-indicator is-${t}"></span>`).join('');
        const score = tones.filter(t => t !== 'unstarted').length;
        return `<button ${attrs} data-module-index="${index}" ${accessible ? '' : 'disabled'}>
          <img alt="" src="${escapeHtml(moduleIllustration(route.id, module.id, getPictogramAsset(word).src))}">
          <span>${escapeHtml(getModuleTitle(module))}
            <span class="quick-practice-module-indicators" role="img" aria-label="${score}/${tones.length} ${mapCopy('sesiones', 'sessions')}">${bars}</span>
          </span>
          <ion-icon aria-hidden="true" name="${accessible ? 'chevron-forward-outline' : 'lock-closed-outline'}"></ion-icon>
        </button>`;
      }).join('') : '';
      return wrapQuickRoute(`<section class="qp-map-route" data-expanded="${expanded}">
        <div class="qp-map-head">
          <button ${entry.unlocked ? `type="button" data-map-toggle aria-expanded="${expanded}" aria-controls="qp-modules-${i}"` : attrs}>
            <strong>${escapeHtml(getRouteTitle(route))}</strong>
            <span>${escapeHtml(getRouteNote(route))}</span>
            ${entry.unlocked ? '<ion-icon name="chevron-down-outline"></ion-icon>' : premium ? '<span class="route-premium-pill"><img src="assets/icons/premium-crown-lilac.png" alt="Premium"></span>' : '<ion-icon name="lock-closed-outline"></ion-icon>'}
          </button>
          ${entry.unlocked ? `<button ${attrs} data-map-action ${expanded ? '' : 'hidden'}>${action}</button>` : ''}
        </div>
        <div class="qp-map-modules" id="qp-modules-${i}" ${expanded ? '' : 'hidden'}>${cards}</div>
      </section>`, i, expanded);
    };
    const quickRoutesMarkup = `
      <section class="quick-practice-routes" aria-label="${modeLabels.routes}">
        ${dailyCardMarkup}
        <div class="quick-practice-route-list">
          ${map ? routes.map(mapRoute).join('') : routes.map((route, routeIndex) => {
            const routeUnlocked = routeIndex === 0 || routeUnlockList[routeIndex] === true;
            const isPremiumLockedRoute = route.disponible === false && !premiumPlanUser;
            const modules = Array.isArray(route.modules) ? route.modules : [];
            const completedModules = modules.filter((module) => {
              const sessions = Array.isArray(module.sessions) ? module.sessions : [];
              return sessions.length > 0 && sessions.every((session) =>
                Boolean(this.quickPracticeProgress[`${route.id}:${session.id}`]?.completed)
              );
            }).length;
            const moduleStatusBars = modules.map((module) => {
              const sessions = Array.isArray(module.sessions) ? module.sessions : [];
              const results = sessions.map((session) => {
                const progress = this.quickPracticeProgress[`${route.id}:${session.id}`];
                const total = Math.min(4, session?.speak?.spelling?.words?.length || 0);
                if (!progress?.completed) return 'unstarted';
                if (total > 0 && Number(progress.firstTry) >= total) return 'perfect';
                return Number(progress.firstTry) > 0 ? 'attempted' : 'failed';
              });
              const isComplete = results.length > 0 && results.every((state) => state === 'perfect');
              const allFailed = results.length > 0 && results.every((state) => state === 'failed');
              const isStarted = results.some((state) => state !== 'unstarted');
              const fullyAttempted = results.length > 0 && results.every((state) => state !== 'unstarted');
              const state = isComplete ? 'complete'
                : allFailed ? 'failed'
                  : fullyAttempted ? 'needs-practice'
                    : isStarted ? 'in-progress' : 'unstarted';
              return `<span class="quick-practice-module-indicator is-${state}" aria-hidden="true"></span>`;
            }).join('');
            const moduleProgressMarkup = routeUnlocked
              ? `<div class="quick-practice-module-progress">
                  <span class="quick-practice-module-indicators" aria-hidden="true">${moduleStatusBars}</span>
                  <span class="quick-practice-module-count">${completedModules}/${modules.length} ${modeLabels.modules}</span>
                </div>`
              : '';
            const prevRouteTitle = !routeUnlocked && routeIndex > 0 ? getRouteTitle(routes[routeIndex - 1]) : '';
            const routeUnlockText = !routeUnlocked && !isPremiumLockedRoute
              ? `${copy.unlockAfter} ${prevRouteTitle}`
              : '';
            const badge = routeUnlocked
              ? '<ion-icon class="quick-practice-route-chevron" name="chevron-forward-outline" aria-hidden="true"></ion-icon>'
              : isPremiumLockedRoute
                ? `<span class="route-premium-pill" aria-label="${modeLabels.premium}"><img src="assets/icons/premium-crown-lilac.png" alt=""></span>`
                : `<span class="route-lock-pill"><ion-icon name="lock-closed-outline"></ion-icon></span>`;
            const routeNote = getRouteNote(route);
            const routeMarkup = `
              <div class="route-item quick-practice-route-item">
                <button class="route-header route-header-static quick-practice-route-header" type="button" data-route-id="${route.id}" data-locked="${routeUnlocked ? '0' : '1'}">
                  <span class="route-header-title">
                    <ion-icon name="headset-outline"></ion-icon>
                    <span class="route-header-text">
                      <span class="route-header-name">${getRouteTitle(route)}</span>
                      ${routeNote ? `<span class="route-header-sub">${routeNote}</span>` : ''}
                      ${routeUnlockText ? `<span class="route-header-sub route-header-unlock">${routeUnlockText}</span>` : ''}
                    </span>
                  </span>
                  <span class="route-header-meta">${badge}</span>
                </button>
                ${moduleProgressMarkup}
              </div>
            `;
            return wrapQuickRoute(routeMarkup, routeIndex, route.id === activeRoute.id);
          }).join('')}
        </div>
      </section>
    `;

    const activeRouteIndex = routes.findIndex((item) => item.id === activeRoute.id);
    const activeRouteUnlocked = activeRouteIndex === 0 || routeUnlockList[activeRouteIndex] === true;

    if (!activeRouteUnlocked) {
      const lastUnlockedIndex = routeUnlockList.lastIndexOf(true);
      const fallbackIndex = lastUnlockedIndex >= 0 ? lastUnlockedIndex : 0;
      const fallbackRoute = routes[fallbackIndex];
      const fallbackModule = fallbackRoute.modules[0];
      const fallbackSession = fallbackModule.sessions[0];
      setSelection({
        routeId: fallbackRoute.id,
        moduleId: fallbackModule.id,
        sessionId: fallbackSession.id
      });
      return;
    }

    if (this.expandedRouteId === null) {
      this.expandedRouteId = activeRoute.id;
      try { localStorage.setItem(HOME_EXPANDED_ROUTE_KEY, this.expandedRouteId); } catch {}
    } else if (this.expandedRouteId && !routes.some((item) => item.id === this.expandedRouteId)) {
      this.expandedRouteId = activeRoute.id;
      try { localStorage.setItem(HOME_EXPANDED_ROUTE_KEY, this.expandedRouteId); } catch {}
    }
    const currentExpandedRoute = routes.find((item) => item.id === this.expandedRouteId) || activeRoute;
    if (
      this.expandedRouteId &&
      (!this.expandedModuleId ||
      !currentExpandedRoute.modules.some((item) => item.id === this.expandedModuleId))
    ) {
      this.expandedModuleId =
        currentExpandedRoute.id === activeRoute.id
          ? activeModule.id
          : currentExpandedRoute.modules[0]
            ? currentExpandedRoute.modules[0].id
            : '';
    }

    const showLockedRouteToast = (routeIndex) => {
      const route = routes[routeIndex];
      if (route && route.disponible === false && !premiumPlanUser) {
        window.openPremiumPurchasePreview?.();
        return;
      }
      const prevRoute = routeIndex > 0 ? routes[routeIndex - 1] : null;
      const message = prevRoute
        ? (
            uiLocale === 'es'
              ? `Aún no puedes acceder a esta ruta. Completa primero la ruta anterior: ${getRouteTitle(prevRoute)}.`
              : `You can't access this route yet. Complete the previous route first: ${getRouteTitle(prevRoute)}.`
          )
        : (
            uiLocale === 'es'
              ? 'Aún no puedes acceder a esta ruta.'
              : "You can't access this route yet."
          );
      const toast = document.createElement('ion-toast');
      toast.message = message;
      toast.duration = 2200;
      toast.position = 'top';
      document.body.appendChild(toast);
      toast.present().catch(() => {});
      toast.addEventListener('didDismiss', () => {
        toast.remove();
      });
    };

    const bindQuickPracticeRouteInteractions = () => {
      this.querySelector('[data-daily-practice-start]')?.addEventListener('click', () => {
        if (!isDailyChallengeEnabled() || !dailyCandidate) return;
        const { route, module, session, moduleIndex, sessionIndex } = dailyCandidate;
        if (pendingCandidate) {
          this.startDailyPracticeVoice(dailyState.pending, route, module, session);
          return;
        }
        setDailyChallengeAssignment({ routeId: route.id, moduleId: module.id, sessionId: session.id });
        const gameKey = `${route.id}:${module.id}:${session.id}`;
        this._dailyChallengeActive = { gameKey, startedAt: Date.now() };
        this._dailyChallengeAutoStart = true;
        this._quickPracticeForceReplayKey = gameKey;
        if (this.quickPracticeGame?.key === gameKey) this.quickPracticeGame.key = '';
        this.quickPracticeModuleView = { routeId: route.id, moduleIndex, sessionIndex };
        this.quickPracticeModuleMode = 'play';
        trackAnalyticsEvent('daily_practice_start', { route_id: route.id, session_id: session.id });
        this._suppressNextHomeSelectionRender = true;
        setSelection({ routeId: route.id, moduleId: module.id, sessionId: session.id });
        this.render();
      });
      this.querySelectorAll('[data-map-toggle]').forEach(toggle => {
        toggle.addEventListener('click', () => {
          const opening = toggle.getAttribute('aria-expanded') !== 'true';
          this.querySelectorAll('[data-map-toggle]').forEach(item => {
            const expanded = opening && item === toggle;
            const section = item.closest('.qp-map-route');
            section.dataset.expanded = String(expanded);
            if (opening) section.closest('.training-roadmap-item')?.classList.toggle('is-current', expanded);
            item.setAttribute('aria-expanded', String(expanded));
            section.querySelector('[data-map-action]').hidden = !expanded;
            section.querySelector('.qp-map-modules').hidden = !expanded;
          });
          toggle.scrollIntoView({ block: 'nearest' });
        });
      });
      this.querySelectorAll('.quick-practice-route-header').forEach((button) => {
        button.addEventListener('click', () => {
          const routeIndex = routes.findIndex((item) => item.id === button.dataset.routeId);
          if (routeIndex < 0) return;
          const route = routes[routeIndex];
          if (button.dataset.locked === '1') {
            showLockedRouteToast(routeIndex);
            return;
          }
          const modules = Array.isArray(route.modules) ? route.modules : [];
          const firstIncompleteModuleIndex = modules.findIndex((module) =>
            (module.sessions || []).some((session) => !this.quickPracticeProgress[`${route.id}:${session.id}`]?.completed)
          );
          const selectedModule = button.hasAttribute('data-module-index') ? Number(button.dataset.moduleIndex) : undefined;
          if (selectedModule !== undefined && !map?.entries[routeIndex].modules[selectedModule]?.accessible) return;
          const moduleIndex = selectedModule ?? Math.max(0, firstIncompleteModuleIndex);
          const module = modules[moduleIndex];
          const sessions = Array.isArray(module?.sessions) ? module.sessions : [];
          const firstIncompleteSessionIndex = sessions.findIndex((session) =>
            !this.quickPracticeProgress[`${route.id}:${session.id}`]?.completed
          );
          const sessionIndex = firstIncompleteSessionIndex >= 0 ? firstIncompleteSessionIndex : 0;
          const session = sessions[sessionIndex];
          if (!module || !session) return;
          this._quickPracticeFlow?.destroy();
          this._quickPracticeFlow = null;
          this.quickPracticeModuleView = { routeId: route.id, moduleIndex, sessionIndex, selectedModule, v7: true };
          this._suppressNextHomeSelectionRender = true;
          setSelection({ routeId: route.id, moduleId: module.id, sessionId: session.id });
          this.render();
        });
      });
    };

    const buildAccordionMarkup = () =>
      routes
        .map((route, routeIndex) => {
        const isRouteOpen = route.id === this.expandedRouteId;
        const routeUnlocked = routeIndex === 0 || routeUnlockList[routeIndex] === true;
        const routeProgress = routeProgressList[routeIndex];
        const routePercentMarkup =
          routeProgress && routeProgress.started
            ? `<span class="route-progress ${routeProgress.tone}"><ion-icon name="star"></ion-icon>${routeProgress.percent}%</span>`
            : '';
        const modulesMarkup = route.modules
          .map((module, moduleIndex) => {
            const isActive = route.id === activeRoute.id && module.id === activeModule.id;
            const isModuleOpen = isRouteOpen && module.id === this.expandedModuleId;
            const sessionCircleColorById = getSessionCircleColorMap(module.sessions, `${route.id}:${module.id}`);
            const progress = getModulePercent(module);
            const lockedClass = routeUnlocked ? '' : 'module-item-locked';
            const toneCls = progress.started ? progress.tone : 'neutral';
            const totalSessions = module.sessions.length;
            const greenSessions = module.sessions.filter(item => {
              if (!hasSessionAttempts(item)) return false;
              const pct = getSessionPercent(item);
              return pct !== null && getScoreTone(pct) !== 'bad';
            }).length;
            const showChevron = true;
            const moduleLeadIcon =
              roadmapEnabled
                ? ''
                : toneCls === 'good'
                ? `<div class="module-circle module-circle-good"><ion-icon name="checkmark"></ion-icon></div>`
                : MODULE_AUDIO_ICON;
            const sessionsMarkup =
              routeUnlocked && isModuleOpen
                ? `<div class="module-sessions training-list">${module.sessions
                    .map((item) => {
                      const sessionPercent = hasSessionAttempts(item) ? getSessionPercent(item) : 0;
                      const tone = getScoreTone(sessionPercent);
                      const toneClass =
                        tone === 'good' ? 'good' : tone === 'okay' ? 'okay' : tone === 'bad' ? 'bad' : 'neutral';
                      const sessionCircleLabel = getSessionCircleLabel(item);
                      const sessionCircleColor = sessionCircleColorById.get(item.id) || SESSION_CIRCLE_COLORS[0];
                      const sessionTitle = getSessionTitle(item);
                      const isCurrentSession =
                        route.id === activeRoute.id &&
                        module.id === activeModule.id &&
                        item.id === activeSession.id;
                      const isResumeSession =
                        resumeTarget &&
                        route.id === resumeTarget.routeId &&
                        module.id === resumeTarget.moduleId &&
                        item.id === resumeTarget.sessionId;
                      return `
                        <div
                          class="training-row ${isCurrentSession ? 'is-active' : ''} ${isResumeSession ? 'is-next-to-do' : ''}"
                          data-session-id="${item.id}"
                          data-route-id="${route.id}"
                          data-module-id="${module.id}"
                          data-locked="${routeUnlocked ? '0' : '1'}"
                        >
                          <div class="session-circle" style="background:${sessionCircleColor};">
                            <span class="session-circle-text${sessionCircleLabel.length > 1 ? ' is-two-letter' : ''}">${sessionCircleLabel}</span>
                          </div>
                          <div class="session-body">
                            <div class="session-title">
                              <span class="session-title-main">${sessionTitle}</span>
                            </div>
                          </div>
                          ${isResumeSession
                            ? `<div class="training-row-next-pill" aria-hidden="true"><ion-icon name="play"></ion-icon></div>`
                            : (tone === 'good' || tone === 'okay')
                              ? `<div class="training-row-done-pill training-row-done-pill-${toneClass}" aria-hidden="true"><ion-icon name="checkmark"></ion-icon></div>`
                              : '<ion-icon name="chevron-forward" class="training-row-arrow"></ion-icon>'}
                        </div>
                      `;
                    })
                    .join('')}</div>`
                : '';

            return `
              <div class="module-item ${lockedClass} ${isActive ? 'is-active' : ''} ${isModuleOpen ? 'is-open' : ''}">
                <button
                  class="module-header"
                  type="button"
                  data-locked="${routeUnlocked ? '0' : '1'}"
                  data-route-id="${route.id}"
                  data-module-id="${module.id}"
                >
                  <div class="module-header-inner">
                    ${moduleLeadIcon}
                    <div class="module-info">
                      <div class="module-header-row">
                        <span class="module-title">${getModuleTitle(module)}</span>
                      </div>
                      <div class="module-sub module-sub-${toneCls}">${getModuleSubtitle(module)}</div>
                      <div class="module-sessions-count">${greenSessions}/${totalSessions} ${copy.sessionsCompleted}</div>
                    </div>
                    ${showChevron ? `<ion-icon name="${isModuleOpen ? 'chevron-up' : 'chevron-down'}" class="module-chevron"></ion-icon>` : ''}
                  </div>
                </button>
                ${progress.started ? `<div class="module-progress-wrap" style="margin-bottom:16px"><div class="module-progress-fill module-progress-fill-${toneCls}" style="width:${Math.min(100, progress.percent)}%"></div></div>` : ''}
                ${sessionsMarkup}
              </div>
            `;
          })
          .join('');

        const routeNote = getRouteNote(route);
        const prevRouteTitle = !routeUnlocked && routeIndex > 0 ? getRouteTitle(routes[routeIndex - 1]) : '';
        const isPremiumLockedRoute = route.disponible === false && !premiumPlanUser;
        const routeUnlockText = !routeUnlocked && !isPremiumLockedRoute
          ? `${copy.unlockAfter} ${prevRouteTitle}`
          : '';

        const routeMarkup = `
          <div class="route-item ${isRouteOpen ? 'is-open' : ''}">
            <button
              class="route-header"
              type="button"
              data-route-id="${route.id}"
              data-locked="${routeUnlocked ? '0' : '1'}"
            >
              <span class="route-header-title">
                <ion-icon name="headset-outline"></ion-icon>
                <span class="route-header-text">
                  <span class="route-header-name">${getRouteTitle(route)}</span>
                  ${routeNote ? `<span class="route-header-sub">${routeNote}</span>` : ''}
                  ${routeUnlockText ? `<span class="route-header-sub route-header-unlock">${routeUnlockText}</span>` : ''}
                </span>
              </span>
              <div class="route-header-meta">
                ${routeUnlocked
                  ? `${routePercentMarkup}<ion-icon name="chevron-down"></ion-icon>`
                  : isPremiumLockedRoute
                    ? `<span class="route-premium-pill" aria-label="Premium"><img src="assets/icons/premium-crown-lilac.png" alt=""></span>`
                    : `<span class="route-lock-pill"><ion-icon name="lock-closed-outline"></ion-icon></span>`
                }
              </div>
            </button>
            <div class="route-modules">
              ${modulesMarkup}
            </div>
          </div>
        `;
        return roadmapEnabled
          ? `<div class="training-roadmap-item${route.id === activeRoute.id ? ' is-current' : ''}">
              <div class="training-roadmap-marker" aria-hidden="true"><span>${routeIndex + 1}</span></div>
              <div class="training-roadmap-content">${routeMarkup}</div>
            </div>`
          : routeMarkup;
        })
        .join('');

    const getExpandedJourneyState = () => {
      const currentExpandedRoute = routes.find((item) => item.id === this.expandedRouteId) || activeRoute;
      return {
        expandedRoute: currentExpandedRoute,
        accordionMarkup: buildAccordionMarkup()
      };
    };

    const bindAccordionInteractions = () => {
      const routeButtons = Array.from(this.querySelectorAll('.route-header:not(.quick-practice-route-header)'));
      routeButtons.forEach((button) => {
        button.addEventListener('click', () => {
          const routeId = button.dataset.routeId;
          if (!routeId) return;
          if (button.dataset.locked === '1') {
            const routeIndex = routes.findIndex((item) => item.id === routeId);
            showLockedRouteToast(routeIndex);
            return;
          }
          const isClosingRoute = this.expandedRouteId === routeId;
          this.expandedRouteId = isClosingRoute ? '' : routeId;
          try { localStorage.setItem(HOME_EXPANDED_ROUTE_KEY, this.expandedRouteId); } catch {}
          if (!isClosingRoute) {
            const route = routes.find((item) => item.id === routeId);
            if (!route) return;
            if (!route.modules.some((item) => item.id === this.expandedModuleId)) {
              this.expandedModuleId = route.modules[0] ? route.modules[0].id : '';
            }
            const routeModule =
              route.modules.find((item) => item.id === this.expandedModuleId) ||
              route.modules[0] ||
              null;
            const targetSession =
              routeModule &&
              Array.isArray(routeModule.sessions) &&
              routeModule.sessions.length &&
              route.id === activeRoute.id &&
              routeModule.id === activeModule.id &&
              activeSession &&
              routeModule.sessions.some((item) => item.id === activeSession.id)
                ? activeSession
                : routeModule && Array.isArray(routeModule.sessions) && routeModule.sessions.length
                  ? routeModule.sessions[0]
                  : null;
            this.queueRoutesCenterScroll({
              routeId,
              moduleId: routeModule ? routeModule.id : '',
              sessionId: targetSession ? targetSession.id : ''
            });
          }
          updateJourneyUi();
        });
      });

      const moduleButtons = Array.from(this.querySelectorAll('.module-header'));
      moduleButtons.forEach((button) => {
        button.addEventListener('click', () => {
          const routeId = button.dataset.routeId;
          const moduleId = button.dataset.moduleId;
          if (!routeId || !moduleId) return;
          if (button.dataset.locked === '1') {
            const routeIndex = routes.findIndex((item) => item.id === routeId);
            showLockedRouteToast(routeIndex);
            return;
          }
          const route = routes.find((item) => item.id === routeId);
          const module =
            route && Array.isArray(route.modules)
              ? route.modules.find((item) => item.id === moduleId)
              : null;
          const isClosing = this.expandedModuleId === moduleId;
          this.expandedRouteId = routeId;
          this.expandedModuleId = isClosing ? '' : moduleId;
          if (isClosing) {
            this.queueRoutesCenterScroll({
              routeId,
              moduleId,
              sessionId: '',
              fallback: 'module'
            });
          } else {
            const targetSession =
              module &&
              Array.isArray(module.sessions) &&
              module.sessions.length &&
              routeId === activeRoute.id &&
              moduleId === activeModule.id &&
              activeSession &&
              module.sessions.some((item) => item.id === activeSession.id)
                ? activeSession
                : module && Array.isArray(module.sessions) && module.sessions.length
                  ? module.sessions[0]
                  : null;
            this.queueRoutesCenterScroll({
              routeId,
              moduleId,
              sessionId: targetSession ? targetSession.id : ''
            });
          }
          updateJourneyUi();
        });
      });

      const sessionRows = Array.from(this.querySelectorAll('.module-sessions .training-row'));
      sessionRows.forEach((row) => {
        row.addEventListener('click', () => {
          if (row.dataset.locked === '1') {
            const routeIndex = routes.findIndex((item) => item.id === row.dataset.routeId);
            showLockedRouteToast(routeIndex);
            return;
          }
          const routeId = row.dataset.routeId;
          const moduleId = row.dataset.moduleId;
          const sessionId = row.dataset.sessionId;
          if (!routeId || !moduleId || !sessionId) return;
          const returnScrollTop = this.captureHomeScrollTop();
          this.setPendingHomeReturnViewState({ scrollTop: returnScrollTop });
          this._suppressNextHomeSelectionRender = true;
          setSelection({
            routeId,
            moduleId,
            sessionId
          });
          this.cancelRoutesCentering().catch(() => {});
          goToSpeak('forward');
        });
      });
    };

    const updateJourneyUi = () => {
      const state = getExpandedJourneyState();
      const accordionEl = this.querySelector('.journey-accordion');
      if (accordionEl) {
        accordionEl.innerHTML = state.accordionMarkup;
      }
      bindAccordionInteractions();
      this.syncJourneyShellHeightToViewport();
      this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
      this.applyJourneySheetState({ animate: false, force: true });
      this.scheduleLayoutSync(0);
      this.flushRoutesCenterScroll();
    };

    const initialJourneyState = getExpandedJourneyState();
    const { accordionMarkup } = initialJourneyState;
    const nextHomeHtml = `
      ${renderAppHeader({ title: tabTitle, rewardBadgesId: 'home-reward-badges', locale: uiLocale })}
      <ion-content fullscreen class="home-journey free-ride-content secret-content">
        <div class="speak-shell free-ride-shell journey-shell">
          <section class="free-ride-hero-card journey-plan-card onboarding-intro-card">
            <div class="free-ride-hero-stage journey-plan-stage">
              <span class="journey-plan-mascot-wrap free-ride-mascot-wrap" aria-hidden="true">
                <img
                  class="onboarding-intro-cat free-ride-mascot"
                  id="home-plan-mascot"
                  src="${planMascotSrc}"
                  alt=""
                >
              </span>
              <div class="journey-plan-body">
                <p class="onboarding-intro-bubble free-ride-hero-bubble journey-plan-bubble hero-playable-bubble">
                  <span class="journey-plan-bubble-text"><span class="free-ride-hero-bubble-icon" aria-hidden="true"><ion-icon name="volume-high-outline"></ion-icon></span>${planBubbleHtml}</span>
                </p>
              </div>
            </div>
          </section>
          <section class="free-ride-card journey-sheet" data-sheet-state="${this.journeySheetExpanded ? 'expanded' : 'collapsed'}">
            <button class="free-ride-card-handle journey-sheet-handle${isHandleHintSeen() ? '' : ' has-hint'}" type="button" aria-label="${this.getJourneySheetAriaLabel(this.journeySheetExpanded, uiLocale)}" aria-expanded="${this.journeySheetExpanded ? 'true' : 'false'}">
              <span class="free-ride-card-handle-pill journey-sheet-handle-pill" aria-hidden="true"></span>
              <span class="handle-hint${isHandleHintSeen() ? ' handle-hint-out' : ''}" aria-hidden="true"><ion-icon name="chevron-up-outline"></ion-icon><span class="handle-hint-label">${this.getJourneySheetHintLabel(this.journeySheetExpanded, uiLocale)}</span></span>
            </button>
            <div class="free-ride-card-main journey-sheet-main">
              ${modeSelectorMarkup}
              <div class="journey-accordion${roadmapEnabled ? ' training-roadmap' : ''}"${roadmapEnabled ? ` style="--training-roadmap-marker-size:${roadmapMarkerSize === 'tiny' ? 20 : roadmapMarkerSize === 'small' ? 24 : 28}px;--training-roadmap-column-width:${roadmapSpacing === 'tight' ? 26 : roadmapSpacing === 'compact' ? 30 : 34}px;--training-roadmap-content-gap:${roadmapSpacing === 'tight' ? 4 : roadmapSpacing === 'compact' ? 8 : 12}px;"` : ''}>
                ${this.trainingMode === 'quick' ? quickRoutesMarkup : accordionMarkup}
              </div>
            </div>
          </section>
        </div>
      </ion-content>
    `;
    const isLoadingHydration = this.dataset.homeRenderState === 'loading';
    if (isLoadingHydration) {
      const currentAccordion = this.querySelector('.journey-accordion');
      if (currentAccordion) {
        currentAccordion.innerHTML = this.trainingMode === 'quick' ? quickRoutesMarkup : accordionMarkup;
        applyTrainingModeAccordionLayout(currentAccordion);
      } else {
        this.innerHTML = nextHomeHtml;
      }
    } else {
      this.innerHTML = nextHomeHtml;
    }
    this.dataset.homeRenderState = 'ready';
    bindTrainingModeSelector();
    if (this.trainingMode === 'quick') bindQuickPracticeRouteInteractions();
    else bindAccordionInteractions();
    const journeySheetHandleEl = this.getJourneySheetHandleEl();
    if (!isLoadingHydration) {
      journeySheetHandleEl?.addEventListener('pointerdown', (event) => {
        this.startJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointermove', (event) => {
        this.moveJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointerup', (event) => {
        this.finishJourneySheetDrag(event);
      });
      journeySheetHandleEl?.addEventListener('pointercancel', () => {
        this.cancelJourneySheetDrag();
      });
      journeySheetHandleEl?.addEventListener('lostpointercapture', () => {
        this.cancelJourneySheetDrag();
      });
      journeySheetHandleEl?.addEventListener('click', (event) => {
        this.handleJourneySheetHandleClick(event);
      });
      journeySheetHandleEl?.addEventListener('keydown', (event) => {
        const key = event && event.key ? event.key : '';
        if (key !== 'Enter' && key !== ' ') return;
        event.preventDefault();
        this.toggleJourneySheet({ animate: true });
      });
    }
    this.syncJourneyShellHeightToViewport();
    this.journeySheetExpandedOffset = this.measureJourneySheetExpandedOffset();
    this.applyJourneySheetState({ animate: false, force: true });

    if (typeof this.updateHeaderRewards === 'function') {
      this.updateHeaderRewards();
    }
    this.bindPlanHeroEvents(options);
    this.flushRoutesCenterScroll();
    this.renderPlanMascotFrame(this.planMascotFrameIndex);
    this.setPlanBubbleSpeaking(this.planMascotIsTalking);
    const restoreScrollTop = Number.isFinite(Number(options.restoreScrollTop))
      ? Number(options.restoreScrollTop)
      : null;
    this.bindHomeScrollTracking().catch(() => {});
    if (restoreScrollTop !== null) {
      this.restoreHomeScrollPosition(restoreScrollTop).catch(() => {});
    }
    this.scheduleLayoutSync(0);
  }

  bindPlanHeroEvents(options = {}) {
    this.querySelector('.app-locale-btn')?.addEventListener('click', () => {
      const nextLocale = getNextLocaleCode(getActiveLocale() || 'en');
      setLocaleOverride(nextLocale);
      if (window.varGlobal && typeof window.varGlobal === 'object') {
        window.varGlobal.locale = nextLocale;
      }
      window.dispatchEvent(new CustomEvent('app:locale-change', { detail: { locale: nextLocale } }));
    });
    const planBubbleEl = this.getPlanBubbleEl();
    if (planBubbleEl) {
      const tapPlanBubble = (event) => {
        if (this.isEventInHeaderZone(event)) return;
        if (event && typeof event.preventDefault === 'function') event.preventDefault();
        if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
        this.playPlanNarration({ manual: true });
      };
      planBubbleEl.addEventListener('pointerup', tapPlanBubble);
      planBubbleEl.addEventListener('touchend', tapPlanBubble, { passive: false });
      planBubbleEl.addEventListener('click', tapPlanBubble);
    }
  }

  normalizeLocale(locale) {
    return normalizeCopyLocale(locale);
  }

  areSessionPercentagesVisible() {
    const globalValue =
      window.r34lp0w3r &&
      Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'speakSessionPercentagesVisible')
        ? window.r34lp0w3r.speakSessionPercentagesVisible
        : undefined;
    if (typeof globalValue === 'boolean') return globalValue;
    if (typeof globalValue === 'string') {
      const normalized = globalValue.trim().toLowerCase();
      if (!normalized) return true;
      return !['0', 'false', 'off'].includes(normalized);
    }
    try {
      const raw = localStorage.getItem(SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY);
      if (raw === null || raw === undefined || raw === '') return true;
      return !['0', 'false', 'off'].includes(String(raw).trim().toLowerCase());
    } catch (err) {
      return true;
    }
  }

  getBaseLocale() {
    const fromState = getActiveLocale() || (window.varGlobal && window.varGlobal.locale) || 'en';
    return this.normalizeLocale(fromState) || 'en';
  }

  getUiLocale(baseLocale = '') {
    const overrideLocale = this.normalizeLocale(this.state.localeOverride);
    if (overrideLocale) return overrideLocale;
    return this.normalizeLocale(baseLocale) || this.getBaseLocale();
  }

  getJourneySheetHintLabel(expanded, locale = this.currentUiLocale) {
    const resolvedLocale = this.normalizeLocale(locale) || 'en';
    if (resolvedLocale === 'es') return expanded ? 'contraer' : 'expandir';
    return expanded ? 'collapse' : 'expand';
  }

  getJourneySheetAriaLabel(expanded, locale = this.currentUiLocale) {
    const resolvedLocale = this.normalizeLocale(locale) || 'en';
    if (resolvedLocale === 'es') {
      return expanded ? 'Contraer panel de training' : 'Expandir panel de training';
    }
    return expanded ? 'Collapse training card' : 'Expand training card';
  }

  applyHeaderColor(color) {
    const normalized = FREE_RIDE_HEADER_COLOR_VALUES.includes(color) ? color : 'white';
    FREE_RIDE_HEADER_COLOR_VALUES.forEach((value) => this.classList.remove(`header-color-${value}`));
    this.classList.add(`header-color-${normalized}`);
  }

  getTabsEl() {
    return this.closest('ion-tabs') || document.querySelector('tabs-page ion-tabs');
  }

  isEventInHeaderZone(event) {
    if (!event) return false;
    const y = Number(event.clientY);
    if (!Number.isFinite(y)) return false;
    const headerEl = this.querySelector('ion-header');
    if (!headerEl || typeof headerEl.getBoundingClientRect !== 'function') return false;
    const rect = headerEl.getBoundingClientRect();
    return y <= rect.bottom + 2;
  }

  isTabActive(tabName = 'home') {
    const normalizedTabName = String(tabName || '')
      .trim()
      .toLowerCase();
    const tabHost = this.closest('ion-tab');
    if (tabHost) {
      const hostTab = String(tabHost.getAttribute('tab') || '')
        .trim()
        .toLowerCase();
      if (normalizedTabName && hostTab && hostTab !== normalizedTabName) return false;
      if (tabHost.getAttribute('aria-hidden') === 'true') return false;
      if (tabHost.classList.contains('tab-hidden')) return false;
      const styles = window.getComputedStyle ? window.getComputedStyle(tabHost) : null;
      if (styles && styles.display === 'none') return false;
    }
    const tabsEl = this.getTabsEl();
    if (tabsEl && normalizedTabName) {
      const selectedFromAttr = String(tabsEl.getAttribute('selected-tab') || '')
        .trim()
        .toLowerCase();
      const selectedFromProp =
        typeof tabsEl.selectedTab === 'string' ? String(tabsEl.selectedTab).trim().toLowerCase() : '';
      const selected = selectedFromAttr || selectedFromProp;
      if (selected) return selected === normalizedTabName;
      try {
        const stored = String(localStorage.getItem('appv5:active-tab') || '')
          .trim()
          .toLowerCase();
        if (stored) return stored === normalizedTabName;
      } catch (err) {
        // no-op
      }
      if (tabHost) return tabHost.classList.contains('tab-selected');
      return normalizedTabName === 'home';
    }
    return true;
  }

  getNativeTtsPlugin() {
    if (!this.isNativeRuntime()) return null;
    if (typeof window === 'undefined') return null;
    const plugins =
      window && window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins : null;
    if (!plugins) return null;
    return plugins.TextToSpeech || null;
  }

  isNativeRuntime() {
    if (typeof window === 'undefined') return false;
    const capacitor = window.Capacitor;
    if (!capacitor) return false;
    if (typeof capacitor.isNativePlatform === 'function') {
      return Boolean(capacitor.isNativePlatform());
    }
    return capacitor.platform === 'ios' || capacitor.platform === 'android';
  }

  getAutoNarrationDelay(baseMs = 90) {
    const normalized = Math.max(0, Number(baseMs) || 0);
    if (this.isNativeRuntime()) return normalized;
    return normalized + BROWSER_AUTONARRATION_EXTRA_DELAY_MS;
  }

  canWebSpeak() {
    return (
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof window.SpeechSynthesisUtterance !== 'undefined'
    );
  }

  waitForWebVoices(timeoutMs = 1200) {
    if (!this.canWebSpeak()) return Promise.resolve([]);
    const synth = window.speechSynthesis;
    const voicesNow = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
    if (voicesNow.length) return Promise.resolve(voicesNow);
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (typeof synth.removeEventListener === 'function') {
          synth.removeEventListener('voiceschanged', onVoicesChanged);
        } else {
          synth.onvoiceschanged = null;
        }
        const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
        resolve(voices);
      };
      const onVoicesChanged = () => {
        finish();
      };
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', onVoicesChanged, { once: true });
      } else {
        synth.onvoiceschanged = onVoicesChanged;
      }
      setTimeout(finish, Math.max(0, timeoutMs));
    });
  }

  waitForDocumentVisible(timeoutMs = 1600) {
    if (typeof document === 'undefined') return Promise.resolve();
    if (document.visibilityState === 'visible') return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      };
      const onChange = () => {
        if (document.visibilityState === 'visible') {
          finish();
        }
      };
      document.addEventListener('visibilitychange', onChange);
      setTimeout(finish, Math.max(0, timeoutMs));
    });
  }

  extractSpeechText(value) {
    const container = document.createElement('div');
    container.innerHTML = String(value || '');
    return String(container.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  extractNarrationLines(value) {
    const raw = String(value || '');
    if (!raw.trim()) return [];
    const normalized = raw
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/p>\s*<p>/gi, '\n')
      .replace(/<\/li>\s*<li>/gi, '\n');
    const lines = normalized
      .split(/\r?\n+/)
      .map((part) => {
        const html = String(part || '').trim();
        const text = this.extractSpeechText(html);
        if (!text) return null;
        return { text, html };
      })
      .filter(Boolean);
    if (lines.length) return lines;
    const fallback = this.extractSpeechText(raw);
    return fallback ? [{ text: fallback, html: '' }] : [];
  }

  getPlanNarrationTtsOptions(locale = this.currentUiLocale) {
    return {};
  }

  async stopNarrationPlayback() {
    if (this.narrationAudio) {
      try {
        this.narrationAudio.pause();
        this.narrationAudio.currentTime = 0;
      } catch (err) {
        // no-op
      }
      this.narrationAudio.onplaying = null;
      this.narrationAudio.onended = null;
      this.narrationAudio.onerror = null;
      this.narrationAudio = null;
    }
    const plugin = this.getNativeTtsPlugin();
    if (plugin && typeof plugin.stop === 'function') {
      try {
        await plugin.stop();
      } catch (err) {
        // no-op
      }
    }
    if (this.canWebSpeak() && typeof window.speechSynthesis.cancel === 'function') {
      if (typeof window.cancelWebSpeech === 'function') {
        window.cancelWebSpeech();
      } else {
        window.speechSynthesis.cancel();
      }
    }
    this.stopPlanMascotTalk({ settle: true });
  }

  async stopNarration() {
    this.clearNarrationTimer();
    this.narrationToken += 1;
    await this.stopNarrationPlayback();
  }

  clearNarrationTimer() {
    if (!this.narrationTimer) return;
    clearTimeout(this.narrationTimer);
    this.narrationTimer = null;
  }

  clearBrowserNarrationRetryTimer() {
    if (!this.browserNarrationRetryTimer) return;
    clearTimeout(this.browserNarrationRetryTimer);
    this.browserNarrationRetryTimer = null;
  }

  hasAutoPlanNarrationPlayed() {
    if (typeof window === 'undefined') return false;
    const appState = window.r34lp0w3r;
    if (appState && appState.homePlanAutoNarrationPlayed) return true;
    try {
      const persisted = localStorage.getItem(HOME_PLAN_AUTONARRATION_PLAYED_KEY) === '1';
      if (persisted) {
        if (!window.r34lp0w3r) window.r34lp0w3r = {};
        window.r34lp0w3r.homePlanAutoNarrationPlayed = true;
      }
      return persisted;
    } catch (err) {
      return false;
    }
  }

  markAutoPlanNarrationPlayed() {
    if (typeof window === 'undefined') return;
    if (!window.r34lp0w3r) window.r34lp0w3r = {};
    window.r34lp0w3r.homePlanAutoNarrationPlayed = true;
    try {
      localStorage.setItem(HOME_PLAN_AUTONARRATION_PLAYED_KEY, '1');
    } catch (err) {
      // no-op
    }
  }

  setupBrowserNarrationRetry() {
    if (this.browserNarrationRetryHandler || this.isNativeRuntime()) return;
    if (this.initialPlanNarrationStarted || this.hasAutoPlanNarrationPlayed()) return;
    this.browserNarrationRetryHandler = () => {
      if (!this.isConnected) return;
      if (this.initialPlanNarrationStarted) return;
      this.queueBrowserNarrationRetry(0, true);
    };
    window.addEventListener('load', this.browserNarrationRetryHandler);
    window.addEventListener('pageshow', this.browserNarrationRetryHandler);
  }

  teardownBrowserNarrationRetry() {
    this.clearBrowserNarrationRetryTimer();
    if (!this.browserNarrationRetryHandler) return;
    window.removeEventListener('load', this.browserNarrationRetryHandler);
    window.removeEventListener('pageshow', this.browserNarrationRetryHandler);
    this.browserNarrationRetryHandler = null;
  }

  queueBrowserNarrationRetry(delayMs = 0, force = false) {
    if (this.isNativeRuntime()) return;
    if (this.initialPlanNarrationStarted) return;
    if (!force && this.browserNarrationRetryAttempts >= 7) return;
    if (this.browserNarrationRetryTimer) return;
    const waitMs = Math.max(0, Number(delayMs) || 0);
    this.browserNarrationRetryTimer = setTimeout(() => {
      this.browserNarrationRetryTimer = null;
      if (!this.isConnected || this.initialPlanNarrationStarted) return;
      this.browserNarrationRetryAttempts += 1;
      this.playPlanNarration().then((started) => {
        if (started || this.initialPlanNarrationStarted) return;
        this.queueBrowserNarrationRetry(1400);
      });
    }, waitMs);
  }

  schedulePlanNarration(delayMs, forceNarration = false) {
    this.clearNarrationTimer();
    if (!forceNarration && this.initialPlanNarrationStarted) return;
    if (!forceNarration && !this.isTabActive('home')) return;
    const waitMs = Number.isFinite(delayMs) ? Math.max(0, delayMs) : 90;
    if (waitMs === 0) {
      if (!this.isConnected) return;
      if (!forceNarration && !this.isTabActive('home')) return;
      this.playPlanNarration({ manual: false, force: forceNarration });
      return;
    }
    this.narrationTimer = setTimeout(() => {
      this.narrationTimer = null;
      if (!this.isConnected) return;
      if (!forceNarration && !this.isTabActive('home')) return;
      this.playPlanNarration({ manual: false, force: forceNarration });
    }, waitMs);
  }

  playPlanNarration(options = {}) {
    const manual = Boolean(options && options.manual);
    const force = Boolean(options && options.force);
    if (!force && !this.isTabActive('home')) {
      return Promise.resolve(false);
    }
    if (this.planNarrationPromise) {
      return this.planNarrationPromise;
    }
    const lines = this.extractNarrationLines(this.currentPlanMessage);
    if (!lines.length) {
      this.stopNarration().catch(() => {});
      return Promise.resolve(false);
    }
    const locale = this.getUiLocale(this.currentUiLocale);
    const alignedTtsOptions = this.getPlanNarrationTtsOptions(locale);
    const runPromise = this.speakNarration(lines, locale, {
      bubbleEl: this.getPlanBubbleEl(),
      allowWebFallback: manual,
      alignedTtsOptions
    })
      .then((started) => {
        if (started && !this.initialPlanNarrationStarted) {
          this.initialPlanNarrationStarted = true;
          this.markAutoPlanNarrationPlayed();
        }
        return started;
      })
      .catch((err) => {
        console.warn('[home] narration error', err);
        return false;
      })
      .finally(() => {
        if (this.planNarrationPromise === runPromise) {
          this.planNarrationPromise = null;
        }
      });
    this.planNarrationPromise = runPromise;
    return runPromise;
  }

  async speakNarrationWeb(text, lang, token, voiceWaitMs = 1200, hooks = {}) {
    if (!this.canWebSpeak()) return false;
    await this.waitForDocumentVisible(1800);
    if (token !== this.narrationToken) return true;
    await this.waitForWebVoices(voiceWaitMs);
    if (token !== this.narrationToken) return true;

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;

    return new Promise((resolve) => {
      let settled = false;
      let playbackEnded = false;
      const notifyPlaybackStart = () => {
        if (typeof hooks.onPlaybackStart === 'function') {
          hooks.onPlaybackStart();
        }
      };
      const notifyPlaybackEnd = () => {
        if (playbackEnded) return;
        playbackEnded = true;
        if (typeof hooks.onPlaybackEnd === 'function') {
          hooks.onPlaybackEnd();
        }
      };
      const settle = (started) => {
        if (settled) return;
        settled = true;
        clearTimeout(startTimeout);
        resolve(started);
      };
      const startTimeout = setTimeout(() => settle(false), 1800);
      utter.onstart = () => {
        notifyPlaybackStart();
        settle(true);
      };
      utter.onend = () => {
        notifyPlaybackEnd();
      };
      utter.onerror = () => {
        notifyPlaybackEnd();
        settle(false);
      };
      try {
        const started =
          typeof window.speakWebUtterance === 'function'
            ? window.speakWebUtterance(utter)
            : (() => {
                window.speechSynthesis.speak(utter);
                return true;
              })();
        if (!started) {
          notifyPlaybackEnd();
          settle(false);
        }
      } catch (err) {
        notifyPlaybackEnd();
        settle(false);
      }
    });
  }

  async playNarrationAligned(text, lang, token, hooks = {}, ttsOptions = {}) {
    const lineText = String(text || '').trim();
    if (!lineText) return false;
    if (token !== this.narrationToken) return false;

    const payload = getAppCopyNarrationPayload(lang, lineText);
    if (!payload || token !== this.narrationToken) return false;

    const audioUrl = String(payload.audio_url || '').trim();
    if (!audioUrl) return false;

    const onPlaybackStart =
      hooks && typeof hooks.onPlaybackStart === 'function' ? hooks.onPlaybackStart : null;
    const onPlaybackEnd =
      hooks && typeof hooks.onPlaybackEnd === 'function' ? hooks.onPlaybackEnd : null;
    const audio = new Audio(audioUrl);
    audio.preload = 'auto';

    return new Promise((resolve) => {
      let started = false;
      let settled = false;
      let cancelTimer = null;
      let startTimeout = null;
      let maxTimeout = null;

      const notifyStart = () => {
        if (started) return;
        started = true;
        if (startTimeout) {
          clearTimeout(startTimeout);
          startTimeout = null;
        }
        if (onPlaybackStart) onPlaybackStart();
      };

      const cleanup = () => {
        if (cancelTimer) {
          clearInterval(cancelTimer);
          cancelTimer = null;
        }
        if (startTimeout) {
          clearTimeout(startTimeout);
          startTimeout = null;
        }
        if (maxTimeout) {
          clearTimeout(maxTimeout);
          maxTimeout = null;
        }
        audio.onplaying = null;
        audio.onended = null;
        audio.onerror = null;
        if (this.narrationAudio === audio) {
          this.narrationAudio = null;
        }
      };

      const settle = () => {
        if (settled) return;
        settled = true;
        cleanup();
        if (onPlaybackEnd) onPlaybackEnd();
        resolve(started);
      };

      cancelTimer = setInterval(() => {
        if (settled) return;
        if (token !== this.narrationToken) {
          try {
            audio.pause();
            audio.currentTime = 0;
          } catch (err) {
            // no-op
          }
          settle();
        }
      }, 80);

      startTimeout = setTimeout(() => {
        settle();
      }, 1800);

      const payloadDurationMs = Number(payload && (payload.duration_ms || payload.durationMs || 0)) || 0;
      const estimatedMs = Math.min(
        18000,
        Math.max(
          1600,
          payloadDurationMs > 0 ? payloadDurationMs + 1800 : Math.round(lineText.length * 80) + 3200
        )
      );
      maxTimeout = setTimeout(() => {
        settle();
      }, estimatedMs);

      audio.onplaying = () => {
        notifyStart();
      };
      audio.onended = () => {
        settle();
      };
      audio.onerror = () => {
        settle();
      };

      this.narrationAudio = audio;
      audio
        .play()
        .then(() => {
          if (token !== this.narrationToken) {
            try {
              audio.pause();
              audio.currentTime = 0;
            } catch (err) {
              // no-op
            }
            settle();
            return;
          }
          notifyStart();
        })
        .catch(() => {
          settle();
        });
    });
  }

  async speakNarration(linesOrText, locale, options = {}) {
    const lines = Array.isArray(linesOrText)
      ? linesOrText.filter((line) => line && typeof line.text === 'string' && line.text.trim())
      : this.extractNarrationLines(linesOrText);
    if (!lines.length) return false;
    const normalizedLocale = this.normalizeLocale(locale) || 'en';
    const lang = TTS_LANG_BY_LOCALE[normalizedLocale] || 'en-US';
    const token = ++this.narrationToken;
    const bubbleEl = options && options.bubbleEl ? options.bubbleEl : this.getPlanBubbleEl();
    const allowWebFallback = options && options.allowWebFallback !== false;
    const alignedTtsOptions =
      options && options.alignedTtsOptions ? options.alignedTtsOptions : {};
    const hasMultipleLines = lines.length > 1;
    const originalBubbleHtml = bubbleEl ? bubbleEl.innerHTML : '';
    const originalBubbleMinHeight = bubbleEl ? bubbleEl.style.minHeight : '';
    const restLine = lines[0] || null;

    await this.stopNarrationPlayback();
    if (token !== this.narrationToken) return false;

    if (bubbleEl) {
      bubbleEl.dataset.narrationToken = String(token);
    }

    const applyLine = (line) => {
      if (!bubbleEl) return;
      if (bubbleEl.dataset.narrationToken !== String(token)) return;
      const lineHtml = line && typeof line.html === 'string' ? line.html.trim() : '';
      if (lineHtml) {
        bubbleEl.innerHTML = lineHtml;
      } else {
        bubbleEl.textContent = line && line.text ? line.text : '';
      }
    };

    const measureMaxLineHeight = () => {
      if (!bubbleEl || !hasMultipleLines) return 0;
      const width =
        Math.ceil(
          bubbleEl.getBoundingClientRect().width || bubbleEl.clientWidth || bubbleEl.offsetWidth || 0
        ) || 0;
      if (!width) return 0;
      const probe = document.createElement('div');
      probe.className = bubbleEl.className;
      probe.setAttribute('aria-hidden', 'true');
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.left = '-99999px';
      probe.style.top = '0';
      probe.style.width = `${width}px`;
      probe.style.minHeight = '0';
      probe.style.height = 'auto';
      const parent = bubbleEl.parentElement || this;
      parent.appendChild(probe);
      let maxHeight = 0;
      lines.forEach((line) => {
        const html = line && typeof line.html === 'string' ? line.html.trim() : '';
        if (html) probe.innerHTML = html;
        else probe.textContent = line && line.text ? line.text : '';
        const nextHeight = Math.ceil(
          Math.max(probe.scrollHeight || 0, probe.getBoundingClientRect().height || 0)
        );
        if (nextHeight > maxHeight) maxHeight = nextHeight;
      });
      probe.remove();
      return maxHeight;
    };

    if (bubbleEl) {
      if (hasMultipleLines && restLine) applyLine(restLine);
      if (hasMultipleLines) {
        const maxHeight = measureMaxLineHeight();
        if (maxHeight > 0) {
          bubbleEl.style.minHeight = `${maxHeight}px`;
        }
      } else {
        bubbleEl.style.minHeight = originalBubbleMinHeight;
      }
    }

    const restoreBubble = () => {
      if (!bubbleEl) return;
      if (bubbleEl.dataset.narrationToken !== String(token)) return;
      if (originalBubbleHtml) {
        bubbleEl.innerHTML = originalBubbleHtml;
      } else if (restLine) {
        applyLine(restLine);
      } else {
        bubbleEl.innerHTML = originalBubbleHtml;
      }
      bubbleEl.style.minHeight = originalBubbleMinHeight;
      delete bubbleEl.dataset.narrationToken;
    };

    const waitMs = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, Math.max(0, Number(ms) || 0));
      });

    const estimateLinePlaybackMs = (lineText) => {
      const chars = String(lineText || '').trim().length;
      return Math.min(9500, Math.max(900, Math.round(chars * 72)));
    };

    const waitWebSpeechIdle = async (maxMs = 7000) => {
      if (!this.canWebSpeak() || typeof window === 'undefined' || !window.speechSynthesis) return;
      const synth = window.speechSynthesis;
      const startedAt = Date.now();
      while (token === this.narrationToken && Date.now() - startedAt < maxMs) {
        if (!synth.speaking && !synth.pending && !synth.paused) return;
        await waitMs(60);
      }
    };

    const plugin = this.getNativeTtsPlugin();
    const speakLineWithPlugin = async (lineText) => {
      if (!plugin || typeof plugin.speak !== 'function') return false;
      this.startPlanMascotTalk();
      const startedAt = Date.now();
      try {
        await plugin.speak({
          text: lineText,
          lang,
          rate: 1.0,
          pitch: 1.0,
          volume: 1.0,
          category: 'ambient',
          queueStrategy: 1
        });
        const minMs = estimateLinePlaybackMs(lineText);
        const elapsed = Date.now() - startedAt;
        if (elapsed < minMs && token === this.narrationToken) {
          await waitMs(minMs - elapsed);
        }
        return true;
      } catch (err) {
        return false;
      } finally {
        if (token === this.narrationToken) {
          this.stopPlanMascotTalk({ settle: true });
        }
      }
    };

    const speakLineWebWithRetry = async (lineText) => {
      const hooks = {
        onPlaybackStart: () => {
          if (token !== this.narrationToken) return;
          this.startPlanMascotTalk();
        },
        onPlaybackEnd: () => {
          if (token !== this.narrationToken) return;
          this.stopPlanMascotTalk({ settle: true });
        }
      };

      let started = await this.speakNarrationWeb(lineText, lang, token, 1500, hooks);
      if (started && token === this.narrationToken) {
        const maxWait = Math.min(11000, estimateLinePlaybackMs(lineText) + 2400);
        await waitWebSpeechIdle(maxWait);
      }
      if (started || token !== this.narrationToken) return started;

      await waitMs(450);
      if (token !== this.narrationToken) return false;
      await this.stopNarrationPlayback();
      if (token !== this.narrationToken) return false;
      started = await this.speakNarrationWeb(lineText, lang, token, 3200, hooks);
      if (started && token === this.narrationToken) {
        const maxWait = Math.min(12000, estimateLinePlaybackMs(lineText) + 3000);
        await waitWebSpeechIdle(maxWait);
      }
      return started;
    };

    let startedAny = false;
    try {
      for (let index = 0; index < lines.length; index += 1) {
        if (token !== this.narrationToken) return startedAny;
        const line = lines[index];
        const lineText = String(line.text || '').trim();
        if (!lineText) continue;
        if (hasMultipleLines) {
          applyLine(line);
        }

        const hooks = {
          onPlaybackStart: () => {
            if (token !== this.narrationToken) return;
            this.startPlanMascotTalk();
          },
          onPlaybackEnd: () => {
            if (token !== this.narrationToken) return;
            this.stopPlanMascotTalk({ settle: true });
          }
        };

        let started = await this.playNarrationAligned(lineText, lang, token, hooks, alignedTtsOptions);
        if (!started && token === this.narrationToken) {
          started = await speakLineWithPlugin(lineText);
        }
        if (!started && allowWebFallback && token === this.narrationToken) {
          started = await speakLineWebWithRetry(lineText);
        }
        startedAny = startedAny || started;

        if (index < lines.length - 1 && token === this.narrationToken) {
          await waitMs(220);
        }
      }
      return startedAny;
    } finally {
      if (token === this.narrationToken) {
        this.stopPlanMascotTalk({ settle: true });
      }
      restoreBubble();
    }
  }
}

customElements.define('page-home', PageHome);
