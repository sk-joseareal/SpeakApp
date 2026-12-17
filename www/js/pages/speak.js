import { recordPracticeActivity } from '../practice-activity.js';
import {
  ensureTrainingData,
  getLocalizedContentField,
  getRoutes,
  getSelection,
  resolveSelection,
  setSelection
} from '../data/training-data.js';
import {
  getLocaleMeta,
  getNextLocaleCode,
  getAppCopyNarrationPayload,
  getSpeakCopy as getSpeakCopyBundle,
  getProfileCopy,
  getSpeakFeedbackLabelScale,
  getSpeakFeedbackPhrases,
  getSpeakSummaryLabelPrefix,
  resolveLocale as resolveCopyLocale
} from '../content/copy.js';
import { getSpeakSessionAudioPayload } from '../data/speak-audio.js';
import { renderAppHeader } from '../components/app-header.js';
import { getAppLocale, setAppLocale, getActiveLocale, setLocaleOverride } from '../state.js';
import { goToHome } from '../nav.js';
import { trackAnalyticsEvent } from '../analytics.js';
import { DAILY_CHALLENGE_RESET_EVENT, isDailyChallengeEnabled, getDailyChallengeState, markDailyChallengeCompleted } from '../daily-challenge.js?v=2';
import {
  HERO_MASCOT_FRAME_COUNT,
  HERO_MASCOT_FRAME_INTERVAL_MS,
  HERO_MASCOT_REST_FRAME,
  HERO_MASCOT_TALK_FRAME_SEQUENCE,
  getHeroMascotFramePath,
  preloadHeroMascotFrames
} from '../mascot-frames.js';
import { createSheetController } from '../sheet-controller.js';
import { persistSheetState } from '../sheet-state.js';

const FREE_RIDE_HEADER_COLOR_KEY = 'appv5:free-ride-header-color';
const FREE_RIDE_HEADER_COLOR_VALUES = ['white', 'dark', 'blue'];

const getStoredHeaderColor = () => {
  try {
    const raw = String(localStorage.getItem(FREE_RIDE_HEADER_COLOR_KEY) || '')
      .trim()
      .toLowerCase();
    return FREE_RIDE_HEADER_COLOR_VALUES.includes(raw) ? raw : 'blue';
  } catch (_err) {
    return 'blue';
  }
};

const readStoredPositiveInt = (key) => {
  try {
    const parsed = parseInt(localStorage.getItem(key) || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch (_err) {
    return 0;
  }
};

class PageSpeak extends HTMLElement {
  connectedCallback() {
    const SPEAK_SHEET_EXPANDED_KEY = 'appv5:home-sheet-expanded';
    const SPEAK_SHEET_OFFSET_KEY = 'speak:sheet-expanded-offset';
    const HOME_SHEET_OFFSET_KEY = 'appv5:home-sheet-expanded-offset';
    const initialSpeakSheetController = createSheetController({
      expandedKey: SPEAK_SHEET_EXPANDED_KEY,
      offsetKey: SPEAK_SHEET_OFFSET_KEY,
      getSheetEl: () => this.querySelector('.speak-sheet'),
      getHandleEl: () => this.querySelector('#speak-sheet-handle'),
      getShellEl: () => this.querySelector('.speak-shell'),
      getTopInset: () => {
        if (document.body.classList.contains('app-titlebar-enabled')) return 0;
        const shellEl = this.querySelector('.speak-shell');
        if (!shellEl) return 0;
        const paddingTop = Number.parseFloat(window.getComputedStyle(shellEl).paddingTop || '0');
        return Number.isFinite(paddingTop) ? Math.max(0, Math.round(paddingTop)) : 0;
      },
      getExpandedLabel: () => 'Collapse practice card',
      getCollapsedLabel: () => 'Expand practice card'
    });
    const initialSpeakSheetExpanded = initialSpeakSheetController.state.expanded;
    const initialSpeakSheetOffset = initialSpeakSheetExpanded
      ? initialSpeakSheetController.state.offset || readStoredPositiveInt(HOME_SHEET_OFFSET_KEY)
      : 0;

    // Ionic can expose the entering page before ionRouteDidChange. Keep the sheet
    // transition disabled until its final geometry has been measured for this route.
    this.classList.add('ion-page', 'is-sheet-entering');
    const isSpeakCardPadded = () => {
      const cached = window.r34lp0w3r && window.r34lp0w3r.freeRideCardPadded;
      if (typeof cached === 'boolean') return cached;
      try {
        const raw = localStorage.getItem('appv5:free-ride-card-padded');
        if (raw === null || raw === undefined || raw === '') return true;
        const normalized = String(raw).trim().toLowerCase();
        return ['1', 'true', 'on', 'yes'].includes(normalized);
      } catch (_err) {
        return true;
      }
    };
    this.classList.toggle('is-card-padded', isSpeakCardPadded());
    const applyHeaderColor = (color) => {
      const normalized = FREE_RIDE_HEADER_COLOR_VALUES.includes(color) ? color : 'white';
      FREE_RIDE_HEADER_COLOR_VALUES.forEach((value) => this.classList.remove(`header-color-${value}`));
      this.classList.add(`header-color-${normalized}`);
    };
    applyHeaderColor(getStoredHeaderColor());
    preloadHeroMascotFrames();
    const appLocale = resolveCopyLocale(getActiveLocale() || getAppLocale() || 'en');
    const returnToReview = Boolean(window.r34lp0w3r && window.r34lp0w3r.speakReturnToReview);
    const reviewBackLabel = getProfileCopy(appLocale).tabReview || 'Review';
    this.innerHTML = `
      ${renderAppHeader({ title: '', showTitleSlot: true })}
      <ion-content fullscreen class="speak-content secret-content">
        <div class="speak-shell">
          <h2 class="speak-session-title secret-title" id="speak-session-title" hidden></h2>
          <section class="speak-hero-card onboarding-intro-card" id="speak-hero-card">
            <button
              class="speak-hero-debug-btn"
              id="speak-debug-toggle"
              type="button"
              aria-label="Toggle debug panel"
              aria-pressed="false"
              hidden
            >
              Debug
            </button>
            <div class="speak-hero-stage">
              <span class="speak-hero-mascot-wrap" aria-hidden="true">
                <img
                  class="onboarding-intro-cat speak-hero-cat"
                  id="speak-hero-mascot"
                  src="${getHeroMascotFramePath(HERO_MASCOT_REST_FRAME)}"
                  alt=""
                  aria-hidden="true"
                >
              </span>
              <div class="speak-hero-body">
                <p class="onboarding-intro-bubble speak-hero-bubble hero-playable-bubble" id="speak-hero-hint-display"><span class="speak-hero-bubble-icon" aria-hidden="true"><ion-icon name="volume-high-outline"></ion-icon></span><span class="journey-plan-bubble-text" id="speak-hero-hint-text"></span></p>
                <p class="speak-hero-step-title secret-title" id="speak-hero-step-title"></p>
              </div>
            </div>
            <p class="secret-title" id="speak-hero-hint" aria-hidden="true"></p>
          </section>
          <section
            class="speak-sheet"
            data-sheet-state="${initialSpeakSheetExpanded ? 'expanded' : 'collapsed'}"
            style="--sheet-lift: ${initialSpeakSheetOffset}px"
          >
            <button
              id="speak-sheet-handle"
              class="speak-sheet-handle"
              type="button"
              aria-label="${initialSpeakSheetExpanded ? 'Collapse practice card' : 'Expand practice card'}"
              aria-expanded="${initialSpeakSheetExpanded ? 'true' : 'false'}"
            >
              <span class="speak-sheet-handle-pill" aria-hidden="true"></span>
            </button>
            <div class="speak-sheet-main">
              <div class="speak-top-row">
                ${returnToReview
                  ? `<button class="speak-review-back" id="speak-review-back" type="button">
                      <ion-icon name="arrow-back-outline" aria-hidden="true"></ion-icon>
                      <span>${reviewBackLabel}</span>
                    </button>`
                  : '<div class="speak-route-banner" id="speak-route-banner" aria-hidden="true"></div>'}
                <span class="speak-step-heading-compact" id="speak-step-heading-compact" aria-hidden="true"></span>
              </div>
              <div class="speak-swipe-stage">
                <div class="speak-swipe-ghost" id="speak-ghost" aria-hidden="true"></div>
                <div id="speak-step" class="speak-swipe-active"></div>
              </div>
            </div>
          </section>
        </div>
      </ion-content>
    `;

    const stepRoot = this.querySelector('#speak-step');
    const ghostRoot = this.querySelector('#speak-ghost');
    const swipeStage = this.querySelector('.speak-swipe-stage');
    const sessionTitleEl = this.querySelector('#speak-session-title');
    const headerTitleEl = this.querySelector('.app-toolbar-title');
    const heroHintDisplayEl = this.querySelector('#speak-hero-hint-display');
    const heroHintTextEl = this.querySelector('#speak-hero-hint-text');
    const heroCardEl = this.querySelector('#speak-hero-card');
    const routeBannerEl = this.querySelector('#speak-route-banner');
    const reviewBackBtn = this.querySelector('#speak-review-back');
    const compactHeadingEl = this.querySelector('#speak-step-heading-compact');
    const heroStepTitleEl = this.querySelector('#speak-hero-step-title');
    const heroHintEl = this.querySelector('#speak-hero-hint');
    const heroFlagBtn = this.querySelector('.speak-hero-flag-btn');
    const heroFlagImgEl = heroFlagBtn
      ? heroFlagBtn.querySelector('.onboarding-intro-flag')
      : null;
    const debugToggleBtn = this.querySelector('#speak-debug-toggle');
    const sheetHandleBtn = this.querySelector('#speak-sheet-handle');

    const VIDEO_BASE = 'assets/speak/videos';
    const SENTENCE_IMAGE_BASE = 'https://s3.amazonaws.com/sk.assets/speakapp/sentence-images';
    const SENTENCE_IMAGE_ASSET_VERSION =
      String(window.SPEAK_SENTENCE_IMAGE_VERSION || '20260721-1').trim() || '20260721-1';
    const AV_SYNC_DELAY = 0.06;
    const RECORDING_TIMESLICE = 500;
    const VOSK_SAMPLE_RATE_DEFAULT = 16000;
    const SWIPE_DRAG_THRESHOLD = 8;
    const SWIPE_COMMIT_RATIO = 0.25;
    const SWIPE_COMMIT_VELOCITY = 0.6;
    const SWIPE_EDGE_GUARD = 16;
    const SWIPE_VERTICAL_RATIO = 1.2;
    const FREE_RIDE_CARD_PADDED_KEY = 'appv5:free-ride-card-padded';
    const DEBUG_PANEL_OPEN_KEY = 'appv5:speak-debug-panel-open';
    const SPEAK_SESSION_PERCENTAGES_VISIBLE_KEY = 'appv5:speak-session-percentages-visible';
    const HOME_RETURN_REVEAL_KEY = 'appv5:home-return-reveal-target';
    const MODULE_TROPHY_REWARD_QTY = 1;
    const MODULE_TROPHY_REWARD_ICON = 'trophy';
    const MAX_ROUTE_BADGE_COUNT = 5;
    const MIN_RECORDING_BLOB_BYTES = 128;
    const SPEAK_ALIGNED_CACHE_MAX_ITEMS = 36;
    const speakSheetSurface = this.querySelector('.speak-sheet');
    const swipeSurface = this.querySelector('.speak-swipe-stage');

    const stepOrder = ['sound', 'spelling', 'sentence'];
    let soundStep = null;
    let spellingStep = null;
    let sentenceStep = null;
    let focusKey = 'w';
    let sessionTitle = '';
    let currentSessionId = '';
    let currentSessionData = null;
    let activeDailyPractice = null;
    let dailyPracticeVoiceAttempted = false;
    let dailyPracticeLatestMatch = null;
    let dailyPracticeNeedsReset = false;
    let showSummary = false;
    let summaryContinuePending = false;
    let summaryState = null;
    let reviewInitialSessionPercent = null;
    let lastSummaryAudioCue = '';
    let progressUpdatedThisRun = false;
    let debugPanelOpen = false;

    const DEFAULT_SCORES = {
      sound: 68,
      spelling: 60,
      sentence: 80
    };

    let stepIndex = 0;
    let selectedWord = '';
    let mediaRecorder = null;
    let recordingStepKey = null;
    let recordingStream = null;
    let pendingRecordingStopTimer = null;
    let recordedChunks = [];
    let recordingStopPending = false;
    let recordingWaveContext = null;
    let recordingWaveAnalyser = null;
    let recordingWaveSource = null;
    let recordingWaveFrame = null;
    let recordingWaveData = null;
    let recordingWaveValues = new Array(5).fill(0);
    let nativeRecordingActive = false;
    let nativeRecordingStopPromise = null;
    let recordingStartPending = false;
    let speechRecognizer = null;
    let speechTranscript = '';
    let speechInterim = '';
    let speechFailed = false;
    let nativeSpeechActive = false;
    let nativeSpeechListeners = [];
    let activeAudio = null;
    let playbackAudio = null;
    let activePlayButton = null;
    let syllableTimeline = [];
    let currentSyllable = 0;
    let activeSyllableIndex = -1;
    let isRecording = false;
    let isTranscribing = false;
    let transcribingStepKey = null;
    let phoneticTextEl = null;
    let sentenceTextEl = null;
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swipeStartTime = 0;
    let swipeActive = false;
    let swipeDragging = false;
    let swipeDirection = 0;
    let swipeWidth = 0;
    let swipeCurrentX = 0;
    let swipeAnimating = false;
    let heroCardLockedHeight = 0;
    let lastHeroNarratedStepKey = '';
    let heroNarrationToken = 0;
    let heroNarrationTimer = null;
    let heroMascotFrameIndex = HERO_MASCOT_REST_FRAME;
    let heroMascotFrameTimer = null;
    let heroMascotIsTalking = false;
    let heroNarrationInProgress = false;
    let heroRemoteAudioEl = null;
    let sentenceImageRequestToken = 0;
    const alignedTtsCache = new Map();
    const sentenceImageSrcCache = new Map();
    const sentenceImageAvailabilityCache = new Map();
    let heroFirstRenderAt = 0;
    let hintLocaleOverride = '';
    let activeHintLocale = 'en';
    let speakSheetExpanded = initialSpeakSheetExpanded;
    let speakSheetExpandedOffset = initialSpeakSheetOffset;
    let speakSheetTranslateY = 0;
    let speakSheetDragging = false;

    let speakSheetPointerId = null;
    let speakSheetDragStartY = 0;
    let speakSheetDragStartTranslateY = 0;
    let speakSheetDragMoved = false;
    let speakSheetLastPointerUpTs = 0;

    const stepState = {
      sound: { recordingUrl: '', recordingBlob: null, transcript: '', percent: null, recordingError: '' },
      spelling: { recordingUrl: '', recordingBlob: null, transcript: '', percent: null, recordingError: '' },
      sentence: { recordingUrl: '', recordingBlob: null, transcript: '', percent: null, recordingError: '' }
    };

    const getSpeechRecognition = () => window.SpeechRecognition || window.webkitSpeechRecognition;
	    const resolveSessionVideoPath = (session) => {
	      const sessionId = String(session?.id || '').trim();
	      if (sessionId) return `${VIDEO_BASE}/${sessionId}.mp4`;
	      const titleMatch = (session?.title_en || '').match(/\bin\s+([A-Za-z]+)\s*$/i);
	      if (titleMatch) return `${VIDEO_BASE}/${titleMatch[1].toLowerCase()}.mp4`;
	      const expected = (session?.speak?.sound?.expected || '').trim().toLowerCase();
	      if (expected && /^[a-z]+$/.test(expected)) return `${VIDEO_BASE}/${expected}.mp4`;
	      return '';
	    };
    const resolveSessionPosterPath = (session) => {
      const sessionId = String(session?.id || '').trim();
      if (sessionId) return `${VIDEO_BASE}/${sessionId}.jpg`;
      const videoPath = resolveSessionVideoPath(session);
      return videoPath.replace(/\.mp4$/i, '.jpg');
    };
    const resolveSentenceImageCandidates = (sessionId = currentSessionId) => {
      const safeSessionId = String(sessionId || '').trim();
      if (!safeSessionId) return [];
      const withVersion = (url) => `${url}?v=${encodeURIComponent(SENTENCE_IMAGE_ASSET_VERSION)}`;
      const candidates = new Set([
        withVersion(`${SENTENCE_IMAGE_BASE}/${encodeURIComponent(safeSessionId)}.webp`)
      ]);
      const numericMatch = safeSessionId.match(/^session-([0-9]+)$/i);
      if (numericMatch && numericMatch[1]) {
        candidates.add(withVersion(`${SENTENCE_IMAGE_BASE}/${encodeURIComponent(numericMatch[1])}.webp`));
      }
      return Array.from(candidates);
    };
    const getCachedSentenceImageSrc = (sessionId = currentSessionId) =>
      String(sentenceImageSrcCache.get(String(sessionId || '').trim()) || '').trim();
    const getSentenceImageAvailability = (sessionId = currentSessionId) => {
      const safeSessionId = String(sessionId || '').trim();
      if (!safeSessionId) return 'missing';
      const cached = sentenceImageAvailabilityCache.get(safeSessionId);
      return cached && cached.status ? cached.status : 'unknown';
    };
    const probeSentenceImageAvailability = (sessionId = currentSessionId) => {
      const safeSessionId = String(sessionId || '').trim();
      if (!safeSessionId) return Promise.resolve(false);
      const cachedSrc = getCachedSentenceImageSrc(safeSessionId);
      if (cachedSrc) {
        sentenceImageAvailabilityCache.set(safeSessionId, { status: 'present', promise: null });
        return Promise.resolve(true);
      }
      const cached = sentenceImageAvailabilityCache.get(safeSessionId);
      if (cached && cached.status === 'present') return Promise.resolve(true);
      if (cached && cached.status === 'missing') return Promise.resolve(false);
      if (cached && cached.promise) return cached.promise;

      const candidates = resolveSentenceImageCandidates(safeSessionId);
      if (!candidates.length) {
        sentenceImageAvailabilityCache.set(safeSessionId, { status: 'missing', promise: null });
        return Promise.resolve(false);
      }

      const promise = new Promise((resolve) => {
        const tryLoad = (index) => {
          if (index >= candidates.length) {
            sentenceImageAvailabilityCache.set(safeSessionId, { status: 'missing', promise: null });
            resolve(false);
            return;
          }
          const src = candidates[index];
          const img = new Image();
          img.decoding = 'async';
          img.loading = 'eager';
          img.onload = () => {
            sentenceImageSrcCache.set(safeSessionId, img.currentSrc || img.src || src);
            sentenceImageAvailabilityCache.set(safeSessionId, { status: 'present', promise: null });
            resolve(true);
          };
          img.onerror = () => tryLoad(index + 1);
          img.src = src;
        };
        tryLoad(0);
      });

      sentenceImageAvailabilityCache.set(safeSessionId, { status: 'loading', promise });
      return promise;
    };
    const syncSentenceIllustrationLayout = () => {
      if (!stepRoot) return;
      const sentenceMainEl = stepRoot.querySelector('.speak-step-sentence .speak-step-main');
      const sentenceIllustrationHost = stepRoot.querySelector('#speak-sentence-illustration');
      const sentenceCardEl = stepRoot.querySelector('#speak-play-sentence');
      const sentenceIllustrationImg = sentenceIllustrationHost
        ? sentenceIllustrationHost.querySelector('.speak-sentence-illustration-img')
        : null;
      if (!sentenceMainEl || !sentenceIllustrationHost || !sentenceCardEl) return;

      sentenceMainEl.classList.remove('has-centered-cards');
      if (sentenceIllustrationHost.dataset.state === 'loading') {
        sentenceIllustrationHost.hidden = false;
        return;
      }
      if (
        !sentenceIllustrationImg ||
        !sentenceIllustrationImg.complete ||
        !sentenceIllustrationImg.naturalWidth ||
        !sentenceIllustrationImg.naturalHeight
      ) {
        sentenceIllustrationHost.hidden = true;
        return;
      }

      sentenceIllustrationHost.hidden = false;
      const mainHeight = Math.max(
        sentenceMainEl.clientHeight || 0,
        sentenceMainEl.getBoundingClientRect().height || 0
      );
      const phraseHeight = Math.max(
        sentenceCardEl.offsetHeight || 0,
        sentenceCardEl.getBoundingClientRect().height || 0
      );
      const imageCardHeight = Math.max(
        sentenceIllustrationHost.offsetHeight || 0,
        sentenceIllustrationHost.getBoundingClientRect().height || 0
      );
      const gap = Number.parseFloat(window.getComputedStyle(sentenceMainEl).gap || '0') || 0;
      const minImageHeight = phraseHeight;
      const requiredHeight = phraseHeight + gap + minImageHeight;
      const hasEnoughHeight = mainHeight >= requiredHeight - 1;
      const imageTallEnough = imageCardHeight >= minImageHeight - 1;

      if (!hasEnoughHeight || !imageTallEnough) {
        sentenceIllustrationHost.hidden = true;
        return;
      }

      sentenceMainEl.classList.add('has-centered-cards');
    };
    const getNativeTranscribePlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.P4w4Plugin : null;
    const getNativeAudioRecorderPlugin = () => getNativeTranscribePlugin();
    const getVoskSampleRate = () => {
      const config = window.r34lp0w3r && window.r34lp0w3r.voskSampleRate;
      const rate = Number(config);
      if (Number.isFinite(rate) && rate >= 8000 && rate <= 48000) {
        return Math.round(rate);
      }
      return VOSK_SAMPLE_RATE_DEFAULT;
    };
    const getVoskModelPath = () => {
      const config = window.r34lp0w3r && window.r34lp0w3r.voskModelPath;
      if (typeof config === 'string') {
        const trimmed = config.trim();
        if (trimmed) return trimmed;
      }
      return '';
    };
    const getFilesystemPlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.Filesystem : null;
    const isIOSPlatform = () => {
      const cap = window.Capacitor;
      if (!cap) return false;
      if (typeof cap.getPlatform === 'function') {
        return cap.getPlatform() === 'ios';
      }
      return false;
    };
    const isAndroidPlatform = () => {
      const cap = window.Capacitor;
      if (!cap) return false;
      if (typeof cap.getPlatform === 'function') {
        return cap.getPlatform() === 'android';
      }
      return false;
    };
    const canNativeFileTranscribe = () => {
      const plugin = getNativeTranscribePlugin();
      if (!plugin || typeof plugin.transcribeAudio !== 'function') return false;
      return isIOSPlatform() || isAndroidPlatform();
    };
    const isTranscribingStep = (key) =>
      isAndroidPlatform() && isTranscribing && transcribingStepKey === key;

    const getRecordMimeCandidates = () => {
      if (isIOSPlatform()) {
        return [
          'audio/mp4;codecs=mp4a.40.2',
          'audio/mp4',
          'audio/aac',
          'audio/webm;codecs=opus',
          'audio/webm'
        ];
      }
      return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'];
    };
    const getNativeSpeechPlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.SpeechRecognition : null;
    const isNativeSpeechSupported = () => {
      const cap = window.Capacitor;
      return !!(
        cap &&
        typeof cap.isNativePlatform === 'function' &&
        cap.isNativePlatform() &&
        getNativeSpeechPlugin()
      );
    };

    const extractNativeMatches = (payload) => {
      if (!payload) return [];
      if (Array.isArray(payload.matches)) return payload.matches;
      if (Array.isArray(payload.results)) return payload.results;
      if (Array.isArray(payload.value)) return payload.value;
      if (typeof payload === 'string') return [payload];
      return [];
    };

    const handleNativeSpeechResults = (payload, isFinal) => {
      const matches = extractNativeMatches(payload);
      if (!matches.length) return;
      const text = String(matches[0] || '').trim();
      if (!text) return;
      if (isFinal) {
        speechTranscript = text;
        speechInterim = '';
      } else {
        speechInterim = text;
      }
    };

    const clearNativeSpeechListeners = () => {
      nativeSpeechListeners.forEach((listener) => {
        try {
          if (listener && typeof listener.remove === 'function') {
            listener.remove();
          }
        } catch (err) {
          // no-op
        }
      });
      nativeSpeechListeners = [];
    };

    const isSpeechPermissionGranted = (status) => {
      if (!status) return false;
      if (typeof status === 'boolean') return status;
      if (typeof status.granted === 'boolean') return status.granted;
      if (typeof status.speechRecognition === 'string') {
        return status.speechRecognition === 'granted';
      }
      if (typeof status.speechRecognition === 'boolean') return status.speechRecognition;
      if (typeof status.speech === 'string') return status.speech === 'granted';
      if (typeof status.speech === 'boolean') return status.speech;
      if (typeof status.microphone === 'string') return status.microphone === 'granted';
      if (typeof status.microphone === 'boolean') return status.microphone;
      if (typeof status.audio === 'string') return status.audio === 'granted';
      if (typeof status.audio === 'boolean') return status.audio;
      if (typeof status.permission === 'string') return status.permission === 'granted';
      if (typeof status.state === 'string') return status.state === 'granted';
      const values = Object.values(status);
      if (values.some((value) => value === true)) return true;
      if (values.some((value) => value === 'granted')) return true;
      return false;
    };

    const ensureNativeSpeechPermission = async (plugin) => {
      if (!plugin) return false;
      try {
        if (typeof plugin.checkPermissions === 'function') {
          const status = await plugin.checkPermissions();
          if (isSpeechPermissionGranted(status)) return true;
        } else if (typeof plugin.hasPermission === 'function') {
          const status = await plugin.hasPermission();
          if (isSpeechPermissionGranted(status)) return true;
        }
      } catch (err) {
        // no-op
      }
      try {
        if (typeof plugin.requestPermissions === 'function') {
          const status = await plugin.requestPermissions();
          return isSpeechPermissionGranted(status);
        }
        if (typeof plugin.requestPermission === 'function') {
          const status = await plugin.requestPermission();
          return isSpeechPermissionGranted(status);
        }
      } catch (err) {
        // no-op
      }
      return false;
    };

    const startNativeSpeechRecognition = async () => {
      const plugin = getNativeSpeechPlugin();
      if (!plugin) return false;
      resetSpeechState();
      nativeSpeechActive = true;
      const allowed = await ensureNativeSpeechPermission(plugin);
      if (!allowed) {
        speechFailed = true;
        nativeSpeechActive = false;
        return false;
      }
      if (typeof plugin.available === 'function') {
        const availability = await plugin.available();
        if (!availability || availability.available === false) {
          speechFailed = true;
          nativeSpeechActive = false;
          return false;
        }
      }
      clearNativeSpeechListeners();
      if (typeof plugin.addListener === 'function') {
        const add = (event, handler) => {
          try {
            nativeSpeechListeners.push(plugin.addListener(event, handler));
          } catch (err) {
            // no-op
          }
        };
        add('partialResults', (data) => handleNativeSpeechResults(data, false));
        add('partialResult', (data) => handleNativeSpeechResults(data, false));
        add('result', (data) => handleNativeSpeechResults(data, true));
        add('results', (data) => handleNativeSpeechResults(data, true));
        add('speechResults', (data) => handleNativeSpeechResults(data, true));
        add('error', () => {
          speechFailed = true;
        });
      }
      if (typeof plugin.start === 'function') {
        await plugin.start({
          language: 'en-US',
          maxResults: 1,
          partialResults: true,
          popup: false
        });
      }
      return true;
    };

    const stopNativeSpeechRecognition = async () => {
      const plugin = getNativeSpeechPlugin();
      if (!plugin || !nativeSpeechActive) return;
      try {
        if (typeof plugin.stop === 'function') {
          const result = await plugin.stop();
          handleNativeSpeechResults(result, true);
        }
      } catch (err) {
        speechFailed = true;
      }
      clearNativeSpeechListeners();
      nativeSpeechActive = false;
    };

    const canRecord = () =>
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined';

    const canSpeak = () =>
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof window.SpeechSynthesisUtterance !== 'undefined';

    const getNativeTtsPlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.TextToSpeech : null;

    const waitMs = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, Math.max(0, Number(ms) || 0));
      });

    const waitForDocumentVisible = (timeoutMs = 1600) => {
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
          if (document.visibilityState === 'visible') finish();
        };
        document.addEventListener('visibilitychange', onChange);
        setTimeout(finish, Math.max(0, timeoutMs));
      });
    };

    const waitForWebVoices = (timeoutMs = 1200) => {
      if (!canSpeak()) return Promise.resolve([]);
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
        const onVoicesChanged = () => finish();
        if (typeof synth.addEventListener === 'function') {
          synth.addEventListener('voiceschanged', onVoicesChanged, { once: true });
        } else {
          synth.onvoiceschanged = onVoicesChanged;
        }
        setTimeout(finish, Math.max(0, timeoutMs));
      });
    };

    const waitWebSpeechIdle = async (token, maxMs = 7000) => {
      if (!canSpeak()) return;
      const synth = window.speechSynthesis;
      const startedAt = Date.now();
      while (token === heroNarrationToken && Date.now() - startedAt < maxMs) {
        if (!synth.speaking && !synth.pending && !synth.paused) return;
        await waitMs(60);
      }
    };

    const waitForHeroNarrationIdle = async (maxMs = 2400) => {
      const startedAt = Date.now();
      while (heroNarrationInProgress && Date.now() - startedAt < Math.max(0, Number(maxMs) || 0)) {
        await waitMs(60);
      }
      return !heroNarrationInProgress;
    };

    const estimateHeroLinePlaybackMs = (lineText) => {
      const chars = String(lineText || '').trim().length;
      return Math.min(9500, Math.max(900, Math.round(chars * 72)));
    };

    const normalizeHeroMascotFrameIndex = (frameIndex) => {
      const value = Number(frameIndex);
      if (!Number.isFinite(value)) return HERO_MASCOT_REST_FRAME;
      const rounded = Math.round(value);
      return Math.min(Math.max(rounded, 0), HERO_MASCOT_FRAME_COUNT - 1);
    };

    const getLocalHeroMascotFramePath = (frameIndex = HERO_MASCOT_REST_FRAME) => {
      const normalized = normalizeHeroMascotFrameIndex(frameIndex);
      return getHeroMascotFramePath(normalized);
    };

    const getHeroMascotImageEl = () => this.querySelector('#speak-hero-mascot');

    const setHeroBubbleSpeaking = (isSpeaking) => {
      heroHintEl?.classList.toggle('is-speaking', Boolean(isSpeaking));
      heroHintDisplayEl?.classList.toggle('is-speaking', Boolean(isSpeaking));
    };

    const renderHeroMascotFrame = (frameIndex) => {
      const normalized = normalizeHeroMascotFrameIndex(frameIndex);
      heroMascotFrameIndex = normalized;
      const imgEl = getHeroMascotImageEl();
      if (!imgEl) return;
      const nextSrc = getLocalHeroMascotFramePath(normalized);
      if (imgEl.getAttribute('src') !== nextSrc) {
        imgEl.setAttribute('src', nextSrc);
      }
    };

    const startHeroMascotTalk = () => {
      if (heroMascotIsTalking) return;
      heroMascotIsTalking = true;
      setHeroBubbleSpeaking(true);
      if (heroMascotFrameTimer) {
        clearInterval(heroMascotFrameTimer);
        heroMascotFrameTimer = null;
      }
      let sequenceIndex = 0;
      renderHeroMascotFrame(HERO_MASCOT_TALK_FRAME_SEQUENCE[sequenceIndex]);
      heroMascotFrameTimer = setInterval(() => {
        if (!heroMascotIsTalking) return;
        sequenceIndex = (sequenceIndex + 1) % HERO_MASCOT_TALK_FRAME_SEQUENCE.length;
        renderHeroMascotFrame(HERO_MASCOT_TALK_FRAME_SEQUENCE[sequenceIndex]);
      }, HERO_MASCOT_FRAME_INTERVAL_MS);
    };

    const stopHeroMascotTalk = (options = {}) => {
      const settle = options.settle !== false;
      heroMascotIsTalking = false;
      setHeroBubbleSpeaking(false);
      if (heroMascotFrameTimer) {
        clearInterval(heroMascotFrameTimer);
        heroMascotFrameTimer = null;
      }
      if (settle) {
        renderHeroMascotFrame(HERO_MASCOT_REST_FRAME);
      }
    };

    const clearHeroNarrationTimer = () => {
      if (!heroNarrationTimer) return;
      clearTimeout(heroNarrationTimer);
      heroNarrationTimer = null;
    };

    const extractHeroSpeechText = (value) =>
      String(value || '')
        .replace(/<\s*br\s*\/?>/gi, '\n')
        .split(/\r?\n+/)
        .map((part) => String(part || '').trim())
        .filter(Boolean)
        .join(' ');

    const extractHeroNarrationLines = (value) => {
      const raw = String(value || '');
      if (!raw.trim()) return [];
      const normalized = raw
        .replace(/<\s*br\s*\/?>/gi, '\n')
        .replace(/<\/p>\s*<p>/gi, '\n')
        .replace(/<\/li>\s*<li>/gi, '\n');
      const lines = normalized
        .split(/\r?\n+/)
        .map((part) => {
          const text = extractHeroSpeechText(part);
          return text ? { text } : null;
        })
        .filter(Boolean);
      if (lines.length) return lines;
      const fallback = extractHeroSpeechText(raw);
      return fallback ? [{ text: fallback }] : [];
    };

    const measureHeroHintMaxHeight = (lines) => {
      if (!heroHintEl || !Array.isArray(lines) || lines.length < 2) return 0;
      const width =
        Math.ceil(
          heroHintEl.getBoundingClientRect().width || heroHintEl.clientWidth || heroHintEl.offsetWidth || 0
        ) || 0;
      if (!width) return 0;
      const probe = document.createElement('div');
      probe.className = heroHintEl.className;
      probe.setAttribute('aria-hidden', 'true');
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.left = '-99999px';
      probe.style.top = '0';
      probe.style.width = `${width}px`;
      probe.style.minHeight = '0';
      probe.style.height = 'auto';
      const parent = heroHintEl.parentElement || heroCardEl || this;
      parent.appendChild(probe);
      let maxHeight = 0;
      lines.forEach((line) => {
        probe.textContent = line && line.text ? String(line.text).trim() : '';
        const nextHeight = Math.ceil(
          Math.max(probe.scrollHeight || 0, probe.getBoundingClientRect().height || 0)
        );
        if (nextHeight > maxHeight) maxHeight = nextHeight;
      });
      probe.remove();
      return maxHeight;
    };

    const stopHeroRemoteAudio = () => {
      if (!heroRemoteAudioEl) return;
      try {
        heroRemoteAudioEl.pause();
      } catch (err) {
        // no-op
      }
      heroRemoteAudioEl.src = '';
      heroRemoteAudioEl = null;
    };

    const resolveAlignedTtsEndpoint = () => {
      const cfg = window.realtimeConfig || {};
      const apiBase =
        (window.env === 'PRO' ? window.apiPRO : window.apiDEV) ||
        window.apiPRO ||
        window.apiDEV ||
        'https://api.curso-ingles.com';
    const direct = cfg.ttsAlignedEndpoint || window.REALTIME_TTS_ALIGNED_ENDPOINT;
    if (typeof direct === 'string' && direct.trim()) {
      const trimmed = direct.trim();
      if (trimmed.endsWith('/tts/aligned')) {
        return `${apiBase}/realtime/tts/aligned`;
      }
      return trimmed;
    }
      return `${apiBase}/realtime/tts/aligned`;
    };

    const buildAlignedTtsHeaders = () => {
      const headers = { 'Content-Type': 'application/json' };
      const cfg = window.realtimeConfig || {};
      const token = typeof cfg.authToken === 'string' ? cfg.authToken.trim() : '';
      if (token) headers['x-rt-token'] = token;
      return headers;
    };

    const getAlignedTtsCacheKey = (text, lang) =>
      `${String(lang || '').trim().toLowerCase()}::${String(text || '').trim()}`;

    const getAlignedTtsFromCache = (text, lang) => {
      const key = getAlignedTtsCacheKey(text, lang);
      if (!key || !alignedTtsCache.has(key)) return null;
      const cached = alignedTtsCache.get(key);
      alignedTtsCache.delete(key);
      alignedTtsCache.set(key, cached);
      return cached;
    };

    const storeAlignedTtsInCache = (text, lang, payload) => {
      const key = getAlignedTtsCacheKey(text, lang);
      if (!key || !payload) return;
      alignedTtsCache.set(key, payload);
      while (alignedTtsCache.size > SPEAK_ALIGNED_CACHE_MAX_ITEMS) {
        const oldest = alignedTtsCache.keys().next();
        if (oldest && !oldest.done) alignedTtsCache.delete(oldest.value);
        else break;
      }
    };

    const fetchAlignedTts = async (text, lang) => {
      const expected = String(text || '').trim();
      const locale = String(lang || '').trim() || 'en-US';
      if (!expected) return null;
      const cached = getAlignedTtsFromCache(expected, locale);
      if (cached) return cached;
      const endpoint = resolveAlignedTtsEndpoint();
      if (!endpoint) return null;
      const body = { text: expected, locale };
      const user = window.user;
      if (user && user.id !== undefined && user.id !== null && String(user.id).trim()) {
        body.user_id = String(user.id).trim();
      }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: buildAlignedTtsHeaders(),
        body: JSON.stringify(body)
      });
      if (!response.ok) return null;
      const payload = await response.json();
      if (!payload || payload.ok !== true) return null;
      if (typeof payload.audio_url !== 'string' || !payload.audio_url.trim()) return null;
      storeAlignedTtsInCache(expected, locale, payload);
      return payload;
    };

    const normalizeSpeechComparable = (value) =>
      extractHeroSpeechText(value)
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

    const resolveHeroRemoteAudioEntry = (source, locale, lineNumber, lineText) => {
      if (!source || typeof source !== 'object') return null;
      const ttsMap = source.tts && typeof source.tts === 'object' ? source.tts : {};
      if (!Object.keys(ttsMap).length) return null;
      const normalizedLocale = normalizeHintLocale(locale) || 'en';
      const localeCandidates =
        normalizedLocale === 'es'
          ? ['es', 'es-ES', 'es_es', 'es-es']
          : ['en', 'en-US', 'en_us', 'en-us'];
      let localeNode = null;
      for (let i = 0; i < localeCandidates.length; i += 1) {
        const key = localeCandidates[i];
        if (ttsMap[key] && typeof ttsMap[key] === 'object') {
          localeNode = ttsMap[key];
          break;
        }
      }
      if (!localeNode) return null;
      const lineKey = Number(lineNumber) === 2 ? 'line2' : 'line1';
      const rawEntry = localeNode[lineKey] || localeNode[String(Number(lineNumber) === 2 ? 2 : 1)];
      if (!rawEntry || typeof rawEntry !== 'object') return null;
      const audioUrl = String(rawEntry.audio_url || rawEntry.audioUrl || '').trim();
      if (!audioUrl) return null;
      const expectedText = normalizeSpeechComparable(lineText);
      const entryText = normalizeSpeechComparable(rawEntry.text || '');
      if (entryText && expectedText && entryText !== expectedText) return null;
      return {
        text: String(rawEntry.text || lineText || ''),
        audio_url: audioUrl,
        words_url: String(rawEntry.words_url || rawEntry.wordsUrl || '').trim(),
        duration_ms: Number(rawEntry.duration_ms || rawEntry.durationMs || 0) || 0,
        hash: String(rawEntry.hash || '').trim(),
        voice: String(rawEntry.voice || '').trim(),
        engine: String(rawEntry.engine || '').trim()
      };
    };

    const playHeroRemoteAudioLine = async (entry, token) => {
      const audioUrl = entry && typeof entry.audio_url === 'string' ? entry.audio_url.trim() : '';
      if (!audioUrl) return false;
      if (token !== heroNarrationToken) return false;
      await waitForDocumentVisible(1800);
      if (token !== heroNarrationToken) return false;

      return new Promise((resolve) => {
        let settled = false;
        let started = false;
        let audio = null;
        const text = entry && entry.text ? String(entry.text) : '';
        const expectedMs = Number(entry && entry.duration_ms ? entry.duration_ms : 0);
        const maxMs = Math.min(
          18000,
          Math.max(2600, (Number.isFinite(expectedMs) && expectedMs > 0
            ? expectedMs + 1800
            : estimateHeroLinePlaybackMs(text) + 2600))
        );
        const startTimer = setTimeout(() => {
          if (!started) finish(false);
        }, 2200);
        const safetyTimer = setTimeout(() => finish(started), maxMs);

        const cleanup = () => {
          clearTimeout(startTimer);
          clearTimeout(safetyTimer);
          if (audio) {
            audio.removeEventListener('playing', onPlaying);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
            audio.removeEventListener('pause', onPause);
          }
          if (heroRemoteAudioEl === audio) {
            heroRemoteAudioEl = null;
          }
        };

        const finish = (ok) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (token === heroNarrationToken) {
            stopHeroMascotTalk({ settle: true });
          }
          resolve(Boolean(ok));
        };

        const onPlaying = () => {
          if (token !== heroNarrationToken) {
            finish(false);
            return;
          }
          started = true;
          startHeroMascotTalk();
        };
        const onEnded = () => finish(started || true);
        const onError = () => finish(false);
        const onPause = () => {
          if (audio.ended) return;
          finish(started);
        };

        try {
          audio = new Audio(audioUrl);
        } catch (err) {
          finish(false);
          return;
        }
        heroRemoteAudioEl = audio;
        audio.preload = 'auto';
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);
        audio.addEventListener('pause', onPause);

        let playPromise = null;
        try {
          playPromise = audio.play();
        } catch (err) {
          finish(false);
          return;
        }
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.catch(() => {
            finish(false);
          });
        }
      });
    };

    const stopHeroNarrationPlayback = async () => {
      stopHeroRemoteAudio();
      const plugin = getNativeTtsPlugin();
      if (plugin && typeof plugin.stop === 'function') {
        try {
          await plugin.stop();
        } catch (err) {
          // no-op
        }
      }
      if (canSpeak()) {
        if (typeof window.cancelWebSpeech === 'function') {
          window.cancelWebSpeech();
        } else {
          window.speechSynthesis.cancel();
        }
      }
      stopHeroMascotTalk({ settle: true });
    };

    const stopHeroNarration = async () => {
      clearHeroNarrationTimer();
      heroNarrationToken += 1;
      if (heroHintEl && heroHintEl.dataset) {
        delete heroHintEl.dataset.narrationToken;
      }
      await stopHeroNarrationPlayback();
    };

    const speakHeroLineWebWithRetry = async (lineText, token, locale = 'en') => {
      if (!canSpeak()) return false;
      await waitForDocumentVisible(1800);
      if (token !== heroNarrationToken) return false;
      await waitForWebVoices(1500);
      if (token !== heroNarrationToken) return false;

      const run = async () => {
        const utter = new SpeechSynthesisUtterance(lineText);
        utter.lang = getHintSpeechLocale(locale);
        return new Promise((resolve) => {
          let settled = false;
          const settle = (started) => {
            if (settled) return;
            settled = true;
            clearTimeout(startTimeout);
            resolve(started);
          };
          const startTimeout = setTimeout(() => settle(false), 1800);
          utter.onstart = () => {
            if (token !== heroNarrationToken) return;
            startHeroMascotTalk();
            settle(true);
          };
          utter.onend = () => {
            if (token !== heroNarrationToken) return;
            stopHeroMascotTalk({ settle: true });
          };
          utter.onerror = () => {
            if (token !== heroNarrationToken) return;
            stopHeroMascotTalk({ settle: true });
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
              stopHeroMascotTalk({ settle: true });
              settle(false);
            }
          } catch (err) {
            stopHeroMascotTalk({ settle: true });
            settle(false);
          }
        });
      };

      let started = await run();
      if (started && token === heroNarrationToken) {
        const maxWait = Math.min(11000, estimateHeroLinePlaybackMs(lineText) + 2400);
        await waitWebSpeechIdle(token, maxWait);
      }
      if (started || token !== heroNarrationToken) return started;

      await waitMs(450);
      if (token !== heroNarrationToken) return false;
      await stopHeroNarrationPlayback();
      if (token !== heroNarrationToken) return false;
      started = await run();
      if (started && token === heroNarrationToken) {
        const maxWait = Math.min(12000, estimateHeroLinePlaybackMs(lineText) + 3000);
        await waitWebSpeechIdle(token, maxWait);
      }
      return started;
    };

    const speakHeroNarrationFromSource = async (source, options = {}) => {
      if (heroNarrationInProgress) {
        await waitForHeroNarrationIdle(2600);
        if (heroNarrationInProgress) return false;
      }
      const locale = normalizeHintLocale(options.locale) || activeHintLocale || getHintUiLocale();
      const allowWebFallback = Boolean(options && options.manual === true);
      const speakCopy = getSpeakCopyBundle(locale);
      const hint = (speakCopy && speakCopy.heroNarration) || "Let's keep practicing!";
      const lines = extractHeroNarrationLines(hint);
      if (!lines.length || !heroHintEl || showSummary) {
        await stopHeroNarration().catch(() => {});
        return false;
      }

      const token = ++heroNarrationToken;
      const hasMultipleLines = lines.length > 1;
      const restLineText = String(lines[0] && lines[0].text ? lines[0].text : '').trim();
      const originalHintText = hint;
      const originalHintMinHeight = heroHintEl.style.minHeight;
      const plugin = getNativeTtsPlugin();

      await stopHeroNarrationPlayback();
      if (token !== heroNarrationToken) return false;

      heroHintEl.dataset.narrationToken = String(token);
      if (restLineText) {
        heroHintEl.textContent = restLineText;
      }
      if (hasMultipleLines) {
        const maxHeight = measureHeroHintMaxHeight(lines);
        if (maxHeight > 0) {
          heroHintEl.style.minHeight = `${maxHeight}px`;
        }
      } else {
        heroHintEl.style.minHeight = originalHintMinHeight;
      }
      const renderLine = (lineText) => {
        if (!hasMultipleLines) return;
        if (heroHintEl.dataset.narrationToken !== String(token)) return;
        heroHintEl.textContent = lineText;
      };
      const restoreHint = () => {
        if (heroHintEl.dataset.narrationToken !== String(token)) return;
        heroHintEl.textContent = restLineText || originalHintText;
        if (!hasMultipleLines) {
          heroHintEl.style.minHeight = originalHintMinHeight;
        }
        delete heroHintEl.dataset.narrationToken;
      };

      let startedAny = false;
      heroNarrationInProgress = true;
      try {
        for (let index = 0; index < lines.length; index += 1) {
          if (token !== heroNarrationToken) return startedAny;
          const lineText = String(lines[index].text || '').trim();
          if (!lineText) continue;
          renderLine(lineText);

          let started = false;
          const remoteEntry = resolveHeroRemoteAudioEntry(source, locale, index + 1, lineText);
          if (remoteEntry && token === heroNarrationToken) {
            started = await playHeroRemoteAudioLine(remoteEntry, token);
          }
          if (!started && plugin && typeof plugin.speak === 'function') {
            startHeroMascotTalk();
            const startedAt = Date.now();
            try {
              await plugin.speak({
                text: lineText,
                lang: getHintSpeechLocale(locale),
                rate: 1.0,
                pitch: 1.0,
                volume: 1.0,
                category: 'ambient',
                queueStrategy: 1
              });
              const minMs = estimateHeroLinePlaybackMs(lineText);
              const elapsed = Date.now() - startedAt;
              if (elapsed < minMs && token === heroNarrationToken) {
                await waitMs(minMs - elapsed);
              }
              started = true;
            } catch (err) {
              started = false;
            } finally {
              if (token === heroNarrationToken) {
                stopHeroMascotTalk({ settle: true });
              }
            }
          }
          if (!started && allowWebFallback && token === heroNarrationToken) {
            started = await speakHeroLineWebWithRetry(lineText, token, locale);
          }
          startedAny = startedAny || started;

          if (index < lines.length - 1 && token === heroNarrationToken) {
            await waitMs(130);
          }
        }
        return startedAny;
      } finally {
        heroNarrationInProgress = false;
        if (token === heroNarrationToken) {
          stopHeroMascotTalk({ settle: true });
        }
        restoreHint();
      }
    };

    const scheduleHeroNarration = (source, delayMs = 90, options = {}) => {
      clearHeroNarrationTimer();
      const locale = normalizeHintLocale(options.locale) || activeHintLocale || getHintUiLocale();
      if (!source || showSummary) return;

      const scheduleStart = Date.now();
      const run = async () => {
        heroNarrationTimer = null;
        if (!this.isConnected || showSummary) return;
        if (heroNarrationInProgress) {
          if (Date.now() - scheduleStart < 2600) {
            heroNarrationTimer = setTimeout(run, 120);
          }
          return;
        }
        const started = await speakHeroNarrationFromSource(source, {
          locale,
          manual: false
        }).catch(() => false);
        if (!started && this.isConnected && !showSummary && Date.now() - scheduleStart < 2600) {
          heroNarrationTimer = setTimeout(run, 160);
        }
      };

      heroNarrationTimer = setTimeout(run, Math.max(0, Number(delayMs) || 0));
    };

    const normalizeText = (value) =>
      String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const CONTRACTION_EXPANSIONS = {
      "i'm": 'i am',
      "i'd": 'i would',
      "i'll": 'i will',
      "i've": 'i have',
      "you're": 'you are',
      "you'd": 'you would',
      "you'll": 'you will',
      "you've": 'you have',
      "we're": 'we are',
      "we'd": 'we would',
      "we'll": 'we will',
      "we've": 'we have',
      "they're": 'they are',
      "they'd": 'they would',
      "they'll": 'they will',
      "they've": 'they have',
      "it's": 'it is',
      "that's": 'that is',
      "can't": 'cannot',
      "won't": 'will not',
      "don't": 'do not',
      "isn't": 'is not',
      "aren't": 'are not',
      "wasn't": 'was not',
      "weren't": 'were not'
    };

    const CONTRACTION_MERGES = Object.entries(CONTRACTION_EXPANSIONS)
      .map(([contraction, expanded]) => ({
        contraction,
        expandedTokens: expanded.split(' ')
      }))
      .sort((a, b) => b.expandedTokens.length - a.expandedTokens.length);

    const normalizeMfaKey = (value) =>
      String(value || '')
        .toLowerCase()
        .replace(/[\u2019\u2018]/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/[.,!?]+$/g, '')
        .trim();

    const escapeHtml = (value) =>
      String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const levenshtein = (a, b) => {
      const alen = a.length;
      const blen = b.length;
      if (!alen) return blen;
      if (!blen) return alen;
      const matrix = Array.from({ length: alen + 1 }, () => new Array(blen + 1).fill(0));
      for (let i = 0; i <= alen; i += 1) matrix[i][0] = i;
      for (let j = 0; j <= blen; j += 1) matrix[0][j] = j;
      for (let i = 1; i <= alen; i += 1) {
        for (let j = 1; j <= blen; j += 1) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j - 1] + cost
          );
        }
      }
      return matrix[alen][blen];
    };

    const scoreSimilarity = (expected, actual) => {
      const normalizedExpected = normalizeText(expected);
      const normalizedActual = normalizeText(actual);
      if (!normalizedExpected || !normalizedActual) return 0;
      const distance = levenshtein(normalizedExpected, normalizedActual);
      const maxLen = Math.max(normalizedExpected.length, normalizedActual.length);
      const ratio = maxLen === 0 ? 1 : 1 - distance / maxLen;
      return Math.max(0, Math.min(100, Math.round(ratio * 100)));
    };

    const DEFAULT_TONE_SCALE = [
      { min: 80, tone: 'good' },
      { min: 60, tone: 'okay' },
      { min: 0, tone: 'bad' }
    ];

    const getDefaultTonePhrases = (locale = getHintUiLocale()) => {
      const tonePhrases = getSpeakFeedbackPhrases(locale);
      return {
        good: Array.isArray(tonePhrases.good) ? tonePhrases.good.slice() : [],
        okay: Array.isArray(tonePhrases.okay) ? tonePhrases.okay.slice() : [],
        bad: Array.isArray(tonePhrases.bad) ? tonePhrases.bad.slice() : []
      };
    };

    const getDefaultLabelScale = (locale = getHintUiLocale()) =>
      getSpeakFeedbackLabelScale(locale).map((item) => ({ ...item }));

    const getDefaultSummaryPhrases = (locale = getHintUiLocale()) => {
      const tonePhrases = getSpeakFeedbackPhrases(locale);
      return {
        good: Array.isArray(tonePhrases.good) ? tonePhrases.good.slice() : [],
        okay: Array.isArray(tonePhrases.okay) ? tonePhrases.okay.slice() : [],
        bad: Array.isArray(tonePhrases.bad) ? tonePhrases.bad.slice() : []
      };
    };

    const blobToBase64 = (blob) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result;
          if (typeof result !== 'string') {
            reject(new Error('reader result not string'));
            return;
          }
          const base64 = result.split(',')[1] || '';
          resolve(base64);
        };
        reader.onerror = () => reject(new Error('reader error'));
        reader.readAsDataURL(blob);
      });

    const decodeAudioBlob = async (blob) => {
      const arrayBuffer = await blob.arrayBuffer();
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('AudioContext not available');
      const audioContext = new AudioContext();
      try {
        return await audioContext.decodeAudioData(arrayBuffer.slice(0));
      } finally {
        if (typeof audioContext.close === 'function') {
          await audioContext.close().catch(() => {});
        }
      }
    };

    const resampleAudioBuffer = async (audioBuffer, targetRate) => {
      if (!audioBuffer || !targetRate) return audioBuffer;
      if (audioBuffer.sampleRate === targetRate) return audioBuffer;
      const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineContext) return audioBuffer;
      const duration = audioBuffer.duration || audioBuffer.length / audioBuffer.sampleRate;
      const targetLength = Math.max(1, Math.ceil(duration * targetRate));
      const offline = new OfflineContext(1, targetLength, targetRate);
      const source = offline.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(offline.destination);
      source.start(0);
      return offline.startRendering();
    };

    const writeWavString = (view, offset, value) => {
      for (let i = 0; i < value.length; i += 1) {
        view.setUint8(offset + i, value.charCodeAt(i));
      }
    };

    const audioBufferToWav = (audioBuffer, sampleRate) => {
      const numChannels = 1;
      const channelData = audioBuffer.getChannelData(0);
      const bytesPerSample = 2;
      const blockAlign = numChannels * bytesPerSample;
      const dataSize = channelData.length * bytesPerSample;
      const buffer = new ArrayBuffer(44 + dataSize);
      const view = new DataView(buffer);
      writeWavString(view, 0, 'RIFF');
      view.setUint32(4, 36 + dataSize, true);
      writeWavString(view, 8, 'WAVE');
      writeWavString(view, 12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, numChannels, true);
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * blockAlign, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, 16, true);
      writeWavString(view, 36, 'data');
      view.setUint32(40, dataSize, true);
      let offset = 44;
      for (let i = 0; i < channelData.length; i += 1) {
        let sample = channelData[i];
        sample = Math.max(-1, Math.min(1, sample));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
      return new Blob([view], { type: 'audio/wav' });
    };

    const prepareTranscriptionBlob = async (blob, targetRate) => {
      if (!isAndroidPlatform()) return blob;
      const decoded = await decodeAudioBlob(blob);
      const rate = targetRate || getVoskSampleRate();
      const resampled = await resampleAudioBuffer(decoded, rate);
      const buffer = resampled || decoded;
      if (!buffer || buffer.sampleRate !== rate) {
        throw new Error(`No se pudo remuestrear audio a ${rate} Hz`);
      }
      return audioBufferToWav(buffer, rate);
    };

    const getAudioExtension = (mimeType) => {
      const type = String(mimeType || '').toLowerCase();
      if (type.includes('mp4') || type.includes('aac') || type.includes('m4a')) return 'm4a';
      if (type.includes('wav')) return 'wav';
      if (type.includes('ogg')) return 'ogg';
      if (type.includes('webm')) return 'webm';
      return 'm4a';
    };

    const writeBlobForTranscription = async (blob, prefix) => {
      const fs = getFilesystemPlugin();
      if (!fs) return null;
      const ext = getAudioExtension(blob.type);
      const dir = 'CACHE';
      const folder = 'speech';
      const filename = `${prefix}-${Date.now()}.${ext}`;
      try {
        await fs.mkdir({ path: folder, directory: dir, recursive: true });
      } catch (err) {
        // ignore
      }
      const data = await blobToBase64(blob);
      const path = `${folder}/${filename}`;
      const result = await fs.writeFile({ path, data, directory: dir });
      return { uri: result && result.uri ? result.uri : '', path, directory: dir };
    };

    const transcribeNativeAudioBlob = async (blob) => {
      const plugin = getNativeTranscribePlugin();
      if (!plugin || !canNativeFileTranscribe()) return '';
      const sampleRate = getVoskSampleRate();
      let stored = null;
      try {
        const prepared = await prepareTranscriptionBlob(blob, sampleRate);
        stored = await writeBlobForTranscription(prepared, 'speak');
        if (!stored || !stored.uri) {
          speechFailed = true;
          return '';
        }
        const modelPath = getVoskModelPath();
        const payload = {
          path: stored.uri,
          language: 'en-US',
          sampleRate
        };
        if (modelPath) payload.modelPath = modelPath;
        const result = await plugin.transcribeAudio(payload);
        return result && typeof result.text === 'string' ? result.text : '';
      } catch (err) {
        speechFailed = true;
        return '';
      } finally {
        try {
          const fs = getFilesystemPlugin();
          if (fs && stored && stored.path) {
            await fs.deleteFile({ path: stored.path, directory: stored.directory });
          }
        } catch (err) {
          // no-op
        }
      }
    };

    const transcribeNativeAudioPath = async (path, sampleRate = VOSK_SAMPLE_RATE_DEFAULT) => {
      const plugin = getNativeTranscribePlugin();
      if (!plugin || typeof plugin.transcribeAudio !== 'function' || !path) return '';
      const modelPath = getVoskModelPath();
      const payload = { path, language: 'en-US', sampleRate };
      if (modelPath) payload.modelPath = modelPath;
      const result = await plugin.transcribeAudio(payload);
      return result && typeof result.text === 'string' ? result.text : '';
    };

    const readNativeRecordingBlob = async (path) => {
      const fs = getFilesystemPlugin();
      if (!fs || typeof fs.readFile !== 'function' || !path) return null;
      const relativePath = String(path).split('/').pop();
      const result = await fs.readFile({ path: relativePath, directory: 'CACHE' });
      const base64 = result && typeof result.data === 'string' ? result.data : '';
      if (!base64) return null;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      return new Blob([bytes], { type: 'audio/wav' });
    };

    const resolveToneListMap = (source, fallback) => {
      const tones = ['good', 'okay', 'bad'];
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

    const getSpeakUiCopy = (locale = getHintUiLocale()) => {
      const normalized = normalizeHintLocale(locale) || 'en';
      return getSpeakCopyBundle(normalized) || getSpeakCopyBundle('en') || {};
    };

    const getSpeakUiText = (key, locale = getHintUiLocale(), fallback = '') => {
      const copy = getSpeakUiCopy(locale);
      const value = copy && Object.prototype.hasOwnProperty.call(copy, key) ? copy[key] : '';
      if (typeof value === 'string' && value.trim()) return value;
      return fallback;
    };

    const resolveLocaleConfigBlock = (value, locale) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
      const normalized = normalizeHintLocale(locale) || 'en';
      const scoped = value[normalized];
      if (scoped && typeof scoped === 'object' && !Array.isArray(scoped)) return scoped;
      return value;
    };

    const resolveLabelScaleFromConfig = (config, locale) => {
      if (!config || typeof config !== 'object') return null;
      const normalized = normalizeHintLocale(locale) || 'en';
      if (
        config.labelScaleByLocale &&
        typeof config.labelScaleByLocale === 'object' &&
        Array.isArray(config.labelScaleByLocale[normalized])
      ) {
        return config.labelScaleByLocale[normalized];
      }
      if (
        config.labelScale_i18n &&
        typeof config.labelScale_i18n === 'object' &&
        Array.isArray(config.labelScale_i18n[normalized])
      ) {
        return config.labelScale_i18n[normalized];
      }
      if (Array.isArray(config.labelScale) && normalized === 'en') {
        return config.labelScale;
      }
      return null;
    };

    const resolveTonePhrasesFromConfig = (config, locale) => {
      if (!config || typeof config !== 'object') return null;
      return (
        resolveLocaleConfigBlock(config.tonePhrasesByLocale, locale) ||
        resolveLocaleConfigBlock(config.labelPhrasesByLocale, locale) ||
        resolveLocaleConfigBlock(config.tonePhrases_i18n, locale) ||
        resolveLocaleConfigBlock(config.tonePhrases, locale)
      );
    };

    const getFeedbackConfig = (locale = getHintUiLocale()) => {
      const config = window.r34lp0w3r && window.r34lp0w3r.speakFeedback;
      const toneScale =
        config && Array.isArray(config.toneScale) ? config.toneScale : DEFAULT_TONE_SCALE;
      const fallbackTonePhrases = getDefaultTonePhrases(locale);
      const labelScaleFromConfig = resolveLabelScaleFromConfig(config, locale);
      const labelScale = Array.isArray(labelScaleFromConfig) ? labelScaleFromConfig : getDefaultLabelScale(locale);
      const configuredTonePhrases = resolveTonePhrasesFromConfig(config, locale);
      const tonePhrases = resolveToneListMap(
        configuredTonePhrases,
        deriveTonePhrasesFromLabelScale(labelScale, toneScale, fallbackTonePhrases)
      );
      return { toneScale, tonePhrases };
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

    const pickStableTonePhrase = (items, seed, fallback = '') => {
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

    const getSummaryConfig = (locale = getHintUiLocale()) => {
      const config = window.speakSummaryConfig || {};
      const { tonePhrases } = getFeedbackConfig(locale);
      const fallbackPhrases = resolveToneListMap(tonePhrases, getDefaultSummaryPhrases(locale));
      const configuredPhrases = resolveLocaleConfigBlock(config.phrases, locale);
      const phrases = resolveToneListMap(configuredPhrases, fallbackPhrases);
      let labelPrefix = '';
      if (typeof config.labelPrefix === 'string' && config.labelPrefix.trim()) {
        labelPrefix = config.labelPrefix.trim();
      } else if (config.labelPrefix && typeof config.labelPrefix === 'object') {
        const normalized = normalizeHintLocale(locale) || 'en';
        const localized = String(
          config.labelPrefix[normalized] || config.labelPrefix.en || config.labelPrefix.es || ''
        ).trim();
        if (localized) labelPrefix = localized;
      }
      if (!labelPrefix) {
        labelPrefix = getSpeakSummaryLabelPrefix(locale);
      }
      return {
        phrases,
        labelPrefix
      };
    };

    const applySessionToken = (template, sessionName = '') =>
      String(template || '')
        .replace(/\{\{\s*session\s*\}\}/gi, sessionName || '')
        .replace(/\{session\}/gi, sessionName || '')
        .replace(/\s+/g, ' ')
        .trim();

    const getSummaryHeadline = (tone, locale = getHintUiLocale()) => {
      const normalizedTone = String(tone || 'okay').toLowerCase().trim();
      const key =
        normalizedTone === 'good'
          ? 'summaryHeadlineGood'
          : normalizedTone === 'bad'
            ? 'summaryHeadlineBad'
            : 'summaryHeadlineOkay';
      const fallback =
        locale === 'es'
          ? normalizedTone === 'good'
            ? 'Excelente'
            : normalizedTone === 'bad'
              ? 'Sigue practicando'
              : 'Buen trabajo'
          : normalizedTone === 'good'
            ? 'Excellent'
            : normalizedTone === 'bad'
              ? 'Keep practicing'
              : 'Good work';
      return getSpeakUiText(key, locale, fallback);
    };

    const getSummarySubline = (tone, sessionName, locale = getHintUiLocale()) => {
      const normalizedTone = String(tone || 'okay').toLowerCase().trim();
      const key =
        normalizedTone === 'good'
          ? 'summarySublineGood'
          : normalizedTone === 'bad'
            ? 'summarySublineBad'
            : 'summarySublineOkay';
      const fallbackTemplate =
        locale === 'es'
          ? normalizedTone === 'good'
            ? 'Has completado {{session}}.'
            : normalizedTone === 'bad'
              ? 'Vuelve a intentarlo con {{session}}.'
              : 'Sigue practicando {{session}}.'
          : normalizedTone === 'good'
            ? 'You completed {{session}}.'
            : normalizedTone === 'bad'
              ? 'Try again with {{session}}.'
              : 'Keep practicing {{session}}.';
      const template = getSpeakUiText(key, locale, fallbackTemplate);
      return applySessionToken(template, sessionName);
    };

    const getSummaryPillText = (tone, locale = getHintUiLocale()) => {
      const normalizedTone = String(tone || 'okay').toLowerCase().trim();
      const key =
        normalizedTone === 'good'
          ? 'summaryPillGood'
          : normalizedTone === 'bad'
            ? 'summaryPillBad'
            : 'summaryPillOkay';
      const fallback =
        locale === 'es'
          ? normalizedTone === 'good'
            ? '¡Muy bien!'
            : normalizedTone === 'bad'
              ? 'A mejorar'
              : 'Vas bien'
          : normalizedTone === 'good'
            ? 'Great!'
            : normalizedTone === 'bad'
              ? 'Needs work'
              : 'Good';
      return getSpeakUiText(key, locale, fallback);
    };

    const getSummaryHintText = (tone, locale = getHintUiLocale()) => {
      const normalizedTone = String(tone || 'okay').toLowerCase().trim();
      const key =
        normalizedTone === 'good'
          ? 'summaryHintGood'
          : normalizedTone === 'bad'
            ? 'summaryHintBad'
            : 'summaryHintOkay';
      const fallback =
        locale === 'es'
          ? normalizedTone === 'good'
            ? 'Sigue practicando y mejorarás aún más.'
            : normalizedTone === 'bad'
              ? 'Sigue practicando: cada intento cuenta.'
              : 'Sigue practicando y lo clavarás pronto.'
          : normalizedTone === 'good'
            ? 'Keep practicing and you will improve even more.'
            : normalizedTone === 'bad'
              ? 'Keep practicing, every try helps.'
              : 'Keep practicing and you will nail it soon.';
      return getSpeakUiText(key, locale, fallback);
    };

    const clampPercent = (value) => Math.max(0, Math.min(100, value));

    const pickRandom = (items) => {
      if (!items || !items.length) return '';
      const idx = Math.floor(Math.random() * items.length);
      return items[idx];
    };

    const rollSummaryOutcome = (locale = getHintUiLocale()) => {
      const { phrases, labelPrefix } = getSummaryConfig(locale);
      const percent = clampPercent(getSessionPercent());
      const tone = getScoreTone(percent, locale);
      const phraseList = phrases && phrases[tone] ? phrases[tone] : [];
      const phraseFallback = getScoreLabel(percent, locale, `summary:${currentSessionId}:${percent}`);
      const phrase = pickRandom(phraseList) || phraseFallback;
      const canGrantReward = progressUpdatedThisRun === true || isSpeakDebugEnabled();
      const reward =
        tone === 'good' && canGrantReward ? awardTrophyForCurrentModuleIfEligible(locale) : null;
      const awardedBadge =
        tone === 'good' && canGrantReward ? awardBadgeForCurrentRouteIfEligible() : null;
      if (reward || awardedBadge) {
        syncSpeakAwardsNow('summary-awards');
      }
      progressUpdatedThisRun = false;
      return {
        percent,
        tone,
        phrase,
        rewardQty: reward ? reward.rewardQty : 0,
        rewardLabel: reward ? reward.rewardLabel : '',
        rewardIcon: reward ? reward.rewardIcon : 'trophy',
        labelPrefix,
        awardedBadge
      };
    };

    const localizeExistingSummaryState = (state, locale = getHintUiLocale()) => {
      if (!state || typeof state !== 'object') return state;
      const { phrases, labelPrefix } = getSummaryConfig(locale);
      const tone = String(state.tone || '').toLowerCase().trim();
      const phraseList = phrases && Array.isArray(phrases[tone]) ? phrases[tone] : [];
      const percent =
        typeof state.percent === 'number' && Number.isFinite(state.percent) ? state.percent : 0;
      const phrase = pickRandom(phraseList) || getScoreLabel(percent, locale, `summary:${tone}:${percent}`);
      return {
        ...state,
        phrase,
        labelPrefix
      };
    };

    const playSummaryToneSound = (summary) => {
      if (!summary || typeof summary !== 'object') return;
      const tone = String(summary.tone || '').toLowerCase().trim();
      const soundKey = tone === 'good' ? 'green' : tone === 'okay' ? 'yellow' : tone === 'bad' ? 'red' : '';
      if (!soundKey) return;
      const cueKey = `${currentSessionId}:${tone}:${Math.round(Number(summary.percent) || 0)}`;
      if (cueKey === lastSummaryAudioCue) return;
      lastSummaryAudioCue = cueKey;
      if (typeof window.playSpeakUiSound === 'function') {
        window.playSpeakUiSound(soundKey, { minGapMs: 150, forceRestart: true }).catch(() => {});
      }
    };

    const isSpeakDebugEnabled = () => {
      if (window.r34lp0w3r && typeof window.r34lp0w3r.speakDebug === 'boolean') {
        return window.r34lp0w3r.speakDebug;
      }
      try {
        return localStorage.getItem('appv5:speak-debug') === '1';
      } catch (err) {
        return false;
      }
    };

    const shouldReplayOwnedSpeakAwardsInDebug = () => isSpeakDebugEnabled();

    const areSpeakSessionPercentagesVisible = () => {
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
    };

    const readPersistedDebugPanelOpen = () => {
      try {
        return localStorage.getItem(DEBUG_PANEL_OPEN_KEY) === '1';
      } catch (err) {
        return false;
      }
    };

    const persistDebugPanelOpen = (value) => {
      try {
        localStorage.setItem(DEBUG_PANEL_OPEN_KEY, value ? '1' : '0');
      } catch (err) {
        // no-op
      }
    };

    debugPanelOpen = readPersistedDebugPanelOpen();

    const getWordScoreStore = () => {
      if (!window.r34lp0w3r) window.r34lp0w3r = {};
      if (!window.r34lp0w3r.speakWordScores) window.r34lp0w3r.speakWordScores = {};
      return window.r34lp0w3r.speakWordScores;
    };

    const getPhraseScoreStore = () => {
      if (!window.r34lp0w3r) window.r34lp0w3r = {};
      if (!window.r34lp0w3r.speakPhraseScores) window.r34lp0w3r.speakPhraseScores = {};
      return window.r34lp0w3r.speakPhraseScores;
    };

    const getSessionRewardStore = () => {
      if (!window.r34lp0w3r) window.r34lp0w3r = {};
      if (!window.r34lp0w3r.speakSessionRewards) window.r34lp0w3r.speakSessionRewards = {};
      return window.r34lp0w3r.speakSessionRewards;
    };

    const persistSpeakStores = () => {
      if (typeof window.persistSpeakStores === 'function') {
        window.persistSpeakStores();
      } else {
        try {
          localStorage.setItem(
            'appv5:speak-word-scores',
            JSON.stringify(window.r34lp0w3r && window.r34lp0w3r.speakWordScores ? window.r34lp0w3r.speakWordScores : {})
          );
          localStorage.setItem(
            'appv5:speak-phrase-scores',
            JSON.stringify(window.r34lp0w3r && window.r34lp0w3r.speakPhraseScores ? window.r34lp0w3r.speakPhraseScores : {})
          );
          localStorage.setItem(
            'appv5:speak-session-rewards',
            JSON.stringify(window.r34lp0w3r && window.r34lp0w3r.speakSessionRewards ? window.r34lp0w3r.speakSessionRewards : {})
          );
          localStorage.setItem(
            'appv5:speak-badges',
            JSON.stringify(window.r34lp0w3r && window.r34lp0w3r.speakBadges ? window.r34lp0w3r.speakBadges : {})
          );
        } catch (err) {
          console.error('[speak] error guardando stores', err);
        }
      }
      if (typeof window.notifySpeakStoresChange === 'function') {
        window.notifySpeakStoresChange();
      } else {
        window.dispatchEvent(new CustomEvent('app:speak-stores-change'));
      }
    };

    const getSessionWordScores = (sessionId) => {
      const store = getWordScoreStore();
      if (!sessionId) return null;
      if (!store[sessionId]) store[sessionId] = {};
      return store[sessionId];
    };

    const getStoredWordResult = (sessionId, word) => {
      if (!sessionId || !word) return null;
      const sessionScores = getSessionWordScores(sessionId);
      if (!sessionScores) return null;
      return sessionScores[word] || null;
    };

    const setStoredWordResult = (sessionId, word, payload) => {
      if (!sessionId || !word) return;
      const sessionScores = getSessionWordScores(sessionId);
      if (!sessionScores) return;
      const now = Date.now();
      const prev = sessionScores[word];
      const next = { ...payload, ts: now };
      progressUpdatedThisRun = true;
      if (prev && prev.percent === next.percent && prev.transcript === next.transcript) return;
      sessionScores[word] = next;
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'word_score',
          session_id: sessionId,
          word,
          percent: next.percent,
          transcript: next.transcript,
          ts: now
        });
      }
    };

    const clearStoredWordResult = (sessionId, word) => {
      if (!sessionId || !word) return;
      const sessionScores = getSessionWordScores(sessionId);
      if (!sessionScores || !Object.prototype.hasOwnProperty.call(sessionScores, word)) return;
      const now = Date.now();
      delete sessionScores[word];
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'word_score_cleared',
          session_id: sessionId,
          word,
          ts: now
        });
      }
    };

    const getStoredPhraseResult = (sessionId) => {
      if (!sessionId) return null;
      const store = getPhraseScoreStore();
      return store[sessionId] || null;
    };

    const setStoredPhraseResult = (sessionId, payload) => {
      if (!sessionId) return;
      const store = getPhraseScoreStore();
      const now = Date.now();
      const prev = store[sessionId];
      const next = { ...payload, ts: now };
      progressUpdatedThisRun = true;
      if (prev && prev.percent === next.percent && prev.transcript === next.transcript) return;
      store[sessionId] = next;
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'phrase_score',
          session_id: sessionId,
          percent: next.percent,
          transcript: next.transcript,
          ts: now
        });
      }
    };

    const clearStoredPhraseResult = (sessionId) => {
      if (!sessionId) return;
      const store = getPhraseScoreStore();
      if (!Object.prototype.hasOwnProperty.call(store, sessionId)) return;
      const now = Date.now();
      delete store[sessionId];
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'phrase_score_cleared',
          session_id: sessionId,
          ts: now
        });
      }
    };

    const getStoredSessionReward = (sessionId) => {
      if (!sessionId) return null;
      const store = getSessionRewardStore();
      return store[sessionId] || null;
    };

    const setStoredSessionReward = (sessionId, payload) => {
      if (!sessionId) return;
      const store = getSessionRewardStore();
      const now = Date.now();
      const prev = store[sessionId];
      const next = { ...payload, ts: now };
      if (
        prev &&
        prev.rewardQty === next.rewardQty &&
        prev.rewardLabel === next.rewardLabel &&
        prev.rewardIcon === next.rewardIcon
      ) {
        return;
      }
      store[sessionId] = next;
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'session_reward',
          session_id: sessionId,
          rewardQty: next.rewardQty,
          rewardLabel: next.rewardLabel,
          rewardIcon: next.rewardIcon,
          ts: now
        });
      }
    };

    const getBadgeStore = () => {
      if (!window.r34lp0w3r) window.r34lp0w3r = {};
      if (!window.r34lp0w3r.speakBadges || typeof window.r34lp0w3r.speakBadges !== 'object') {
        window.r34lp0w3r.speakBadges = {};
      }
      return window.r34lp0w3r.speakBadges;
    };

    const getSessionPercentForRouteChecks = (session) => {
      if (!session || !session.id) return 0;
      const words =
        session && session.speak && session.speak.spelling && Array.isArray(session.speak.spelling.words)
          ? session.speak.spelling.words
          : [];
      const wordStore = getWordScoreStore();
      const phraseStore = getPhraseScoreStore();
      const sessionWordScores =
        wordStore && session.id && wordStore[session.id] && typeof wordStore[session.id] === 'object'
          ? wordStore[session.id]
          : {};
      const wordsPercent = words.length
        ? Math.round(
            words.reduce((sum, word) => {
              const stored = sessionWordScores[word];
              const value = stored && typeof stored.percent === 'number' ? stored.percent : 0;
              return sum + value;
            }, 0) / words.length
          )
        : 0;
      const phrase = phraseStore && session.id ? phraseStore[session.id] : null;
      const phrasePercent = phrase && typeof phrase.percent === 'number' ? phrase.percent : 0;
      return Math.round((wordsPercent + phrasePercent) / 2);
    };

    const hasSessionAttemptsForRouteChecks = (session) => {
      if (!session || !session.id) return false;
      const wordStore = getWordScoreStore();
      const phraseStore = getPhraseScoreStore();
      const wordScores =
        wordStore && session.id && wordStore[session.id] && typeof wordStore[session.id] === 'object'
          ? wordStore[session.id]
          : {};
      const hasWord = Object.values(wordScores).some(
        (entry) => entry && typeof entry.percent === 'number'
      );
      if (hasWord) return true;
      const phrase = phraseStore && session.id ? phraseStore[session.id] : null;
      return Boolean(phrase && typeof phrase.percent === 'number');
    };

    const getRouteProgressForBadges = (route) => {
      const modules = route && Array.isArray(route.modules) ? route.modules : [];
      if (!modules.length) return { started: false, percent: 0, tone: 'neutral' };
      const moduleProgress = modules.map((module) => {
        const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
        if (!sessions.length) return { started: false, percent: 0 };
        const started = sessions.some((session) => hasSessionAttemptsForRouteChecks(session));
        if (!started) return { started: false, percent: 0 };
        const total = sessions.reduce(
          (sum, session) => sum + getSessionPercentForRouteChecks(session),
          0
        );
        const percent = Math.round(total / sessions.length);
        return { started: true, percent };
      });
      const started = moduleProgress.some((entry) => entry.started);
      if (!started) return { started: false, percent: 0, tone: 'neutral' };
      const total = moduleProgress.reduce((sum, entry) => sum + (entry.started ? entry.percent : 0), 0);
      const percent = Math.round(total / modules.length);
      return { started: true, percent, tone: getScoreTone(percent) };
    };

    const getModuleProgressForRewards = (module) => {
      const sessions = module && Array.isArray(module.sessions) ? module.sessions : [];
      if (!sessions.length) return { started: false, percent: 0, tone: 'neutral' };
      const started = sessions.some((session) => hasSessionAttemptsForRouteChecks(session));
      if (!started) return { started: false, percent: 0, tone: 'neutral' };
      const total = sessions.reduce(
        (sum, session) => sum + getSessionPercentForRouteChecks(session),
        0
      );
      const percent = Math.round(total / sessions.length);
      return { started: true, percent, tone: getScoreTone(percent) };
    };

    const getModuleRewardLabel = (locale = getHintUiLocale()) => {
      const normalized = normalizeHintLocale(locale) || 'en';
      return normalized === 'es' ? 'copa' : 'cup';
    };

    const resolveRouteBadgeMeta = (route) => {
      if (!route || !route.id) return null;
      const routes = Array.isArray(getRoutes()) ? getRoutes() : [];
      const indexInRoutes = routes.findIndex((item) => item && item.id === route.id);
      const badgeIndex = indexInRoutes >= 0 ? indexInRoutes + 1 : 0;
      if (!badgeIndex || badgeIndex > MAX_ROUTE_BADGE_COUNT) return null;
      const routeLocale = getHintUiLocale(getBaseHintLocale());
      const routeTitleLocalized = getLocalizedContentField(route, 'title', routeLocale) || '';
      return {
        id: `route:${route.id}`,
        routeId: route.id,
        routeTitle: routeTitleLocalized,
        badgeIndex,
        image: `assets/badges/badge${badgeIndex}.png`,
        title: `Badge ${badgeIndex}`
      };
    };

    const showBadgePopupSoon = (badgeId, delayMs = 80) => {
      const id = String(badgeId || '').trim();
      if (!id) return;
      setTimeout(() => {
        if (typeof window.openSpeakBadgePopup === 'function') {
          window.openSpeakBadgePopup(id).catch(() => {});
        }
      }, Math.max(0, Number(delayMs) || 0));
    };

    const playHeroBubbleNarrationAligned = async (text, lang, token) => {
      const message = String(text || '').trim();
      if (!message || token !== heroNarrationToken) return false;
      const payload = getAppCopyNarrationPayload(lang, message);
      if (!payload || token !== heroNarrationToken) return false;
      const audioUrl = String(payload.audio_url || '').trim();
      if (!audioUrl) return false;

      const audio = new Audio(audioUrl);
      audio.preload = 'auto';

      return new Promise((resolve) => {
        let started = false;
        let settled = false;
        let cancelTimer = null;
        let startTimeout = null;

        const notifyStart = () => {
          if (started) return;
          started = true;
          if (startTimeout) {
            clearTimeout(startTimeout);
            startTimeout = null;
          }
          startHeroMascotTalk();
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
          audio.onplaying = null;
          audio.onended = null;
          audio.onerror = null;
          if (heroRemoteAudioEl === audio) {
            heroRemoteAudioEl = null;
          }
        };

        const settle = () => {
          if (settled) return;
          settled = true;
          cleanup();
          stopHeroMascotTalk({ settle: true });
          resolve(started);
        };

        cancelTimer = setInterval(() => {
          if (settled) return;
          if (token !== heroNarrationToken) {
            try {
              audio.pause();
              audio.currentTime = 0;
            } catch (_err) {
              // no-op
            }
            settle();
          }
        }, 80);

        startTimeout = setTimeout(() => {
          settle();
        }, 1800);

        audio.onplaying = () => {
          notifyStart();
        };
        audio.onended = () => {
          settle();
        };
        audio.onerror = () => {
          settle();
        };

        heroRemoteAudioEl = audio;
        audio
          .play()
          .then(() => {
            if (token !== heroNarrationToken) {
              try {
                audio.pause();
                audio.currentTime = 0;
              } catch (_err) {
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
    };

    const playHeroBubbleNarration = async (text, locale = getHintUiLocale()) => {
      const bubbleText = String(text || '').trim();
      if (!bubbleText || !heroHintDisplayEl) return false;
      const normalizedLocale = normalizeHintLocale(locale) || 'en';
      const bubbleLang = getHintSpeechLocale(normalizedLocale);
      stopPlayback();
      const requestToken = ++heroNarrationToken;

      let started = await playHeroBubbleNarrationAligned(bubbleText, bubbleLang, requestToken);
      if (!started && requestToken === heroNarrationToken) {
        const plugin = getNativeTtsPlugin();
        if (plugin && typeof plugin.speak === 'function') {
          startHeroMascotTalk();
          try {
            await Promise.resolve(
              plugin.speak({
                text: bubbleText,
                lang: bubbleLang,
                rate: 1.0,
                pitch: 1.0,
                volume: 1.0,
                category: 'ambient',
                queueStrategy: 1
              })
            );
            started = requestToken === heroNarrationToken;
          } catch (_err) {
            started = false;
          } finally {
            if (requestToken === heroNarrationToken) {
              stopHeroMascotTalk({ settle: true });
            }
          }
        }
      }
      if (!started && requestToken === heroNarrationToken) {
        started = await speakHeroLineWebWithRetry(bubbleText, requestToken, normalizedLocale);
      }
      if (!started && requestToken === heroNarrationToken) {
        await waitMs(450);
        if (requestToken !== heroNarrationToken) return false;
        stopPlayback();
        await speakHeroLineWebWithRetry(bubbleText, requestToken, normalizedLocale);
      }
      return started;
    };

    const pickFirstText = (...values) => {
      for (let idx = 0; idx < values.length; idx += 1) {
        const value = String(values[idx] || '').trim();
        if (value) return value;
      }
      return '';
    };

    const clearPendingHomeReturnRevealTarget = () => {
      try {
        sessionStorage.removeItem(HOME_RETURN_REVEAL_KEY);
      } catch (err) {
        // no-op
      }
    };

    const setPendingHomeReturnRevealTarget = (target) => {
      if (!target || !target.routeId || !target.moduleId || !target.sessionId) {
        clearPendingHomeReturnRevealTarget();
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
    };

    const getNextSessionRevealTarget = () => {
      const { route, module, session } = resolveSelection(getSelection());
      if (!route || !module || !session) return null;
      const routes = Array.isArray(getRoutes()) ? getRoutes() : [];
      const routeIndex = routes.findIndex((item) => item && item.id === route.id);
      if (routeIndex < 0) return null;
      const modules = Array.isArray(route.modules) ? route.modules : [];
      const moduleIndex = modules.findIndex((item) => item && item.id === module.id);
      if (moduleIndex < 0) return null;
      const sessions = Array.isArray(module.sessions) ? module.sessions : [];
      const currentIndex = sessions.findIndex((item) => item && item.id === session.id);
      if (currentIndex < 0) return null;
      if (currentIndex < sessions.length - 1) {
        const nextSession = sessions[currentIndex + 1];
        if (!nextSession || !nextSession.id) return null;
        return {
          routeId: route.id,
          moduleId: module.id,
          sessionId: nextSession.id
        };
      }
      if (moduleIndex < modules.length - 1) {
        const nextModule = modules[moduleIndex + 1];
        const nextModuleSessions = nextModule && Array.isArray(nextModule.sessions) ? nextModule.sessions : [];
        const nextSession = nextModuleSessions[0];
        if (!nextModule || !nextModule.id || !nextSession || !nextSession.id) return null;
        return {
          routeId: route.id,
          moduleId: nextModule.id,
          sessionId: nextSession.id
        };
      }
      if (routeIndex < routes.length - 1) {
        const nextRoute = routes[routeIndex + 1];
        const nextRouteModules = nextRoute && Array.isArray(nextRoute.modules) ? nextRoute.modules : [];
        const nextModule = nextRouteModules[0];
        const nextModuleSessions = nextModule && Array.isArray(nextModule.sessions) ? nextModule.sessions : [];
        const nextSession = nextModuleSessions[0];
        if (!nextRoute || !nextRoute.id || !nextModule || !nextModule.id || !nextSession || !nextSession.id) {
          return null;
        }
        return {
          routeId: nextRoute.id,
          moduleId: nextModule.id,
          sessionId: nextSession.id
        };
      }
      return null;
    };

    const addBadgeNotification = (badgeEntry) => {
      if (!badgeEntry || !badgeEntry.id) return;
      // Badge unlocks remain internal progress state; no notification is emitted.
    };

    const syncSpeakAwardsNow = (reason) => {
      if (typeof window.flushSpeakSync === 'function') {
        window.flushSpeakSync(reason || 'speak-award');
      } else if (typeof window.syncSpeakProgress === 'function') {
        window.syncSpeakProgress({ reason: reason || 'speak-award', force: true, includeSnapshot: true }).catch(() => {});
      }
    };

    const awardTrophyForCurrentModuleIfEligible = (locale = getHintUiLocale()) => {
      const { module } = resolveSelection(getSelection());
      if (!module || !module.id) return null;
      const moduleProgress = getModuleProgressForRewards(module);
      if (!moduleProgress.started || moduleProgress.tone !== 'good') return null;
      const rewardLabel = getModuleRewardLabel(locale);
      const rewardId = `module:${module.id}`;
      if (getStoredSessionReward(rewardId)) {
        if (!shouldReplayOwnedSpeakAwardsInDebug()) return null;
        return {
          rewardQty: MODULE_TROPHY_REWARD_QTY,
          totalQty: MODULE_TROPHY_REWARD_QTY,
          rewardLabel,
          rewardIcon: MODULE_TROPHY_REWARD_ICON,
          simulated: true,
          alreadyOwned: true
        };
      }
      setStoredSessionReward(rewardId, {
        rewardQty: MODULE_TROPHY_REWARD_QTY,
        rewardLabel,
        rewardIcon: MODULE_TROPHY_REWARD_ICON
      });
      return {
        rewardQty: MODULE_TROPHY_REWARD_QTY,
        totalQty: MODULE_TROPHY_REWARD_QTY,
        rewardLabel,
        rewardIcon: MODULE_TROPHY_REWARD_ICON
      };
    };

    const awardBadgeForCurrentRouteIfEligible = () => {
      const { route } = resolveSelection(getSelection());
      if (!route) return null;
      const routeProgress = getRouteProgressForBadges(route);
      if (!routeProgress.started || routeProgress.tone !== 'good') return null;
      const meta = resolveRouteBadgeMeta(route);
      if (!meta) return null;
      const badgeStore = getBadgeStore();
      if (badgeStore[meta.id]) return null;
      const now = Date.now();
      const entry = {
        routeId: meta.routeId,
        routeTitle: meta.routeTitle,
        badgeIndex: meta.badgeIndex,
        image: meta.image,
        title: meta.title,
        ts: now
      };
      badgeStore[meta.id] = entry;
      persistSpeakStores();
      if (typeof window.queueSpeakEvent === 'function') {
        window.queueSpeakEvent({
          type: 'badge_awarded',
          badge_id: meta.id,
          route_id: meta.routeId,
          route_title: meta.routeTitle,
          badgeIndex: meta.badgeIndex,
          badge_image: meta.image,
          badge_title: meta.title,
          ts: now
        });
      }
      addBadgeNotification({ id: meta.id, ...entry });
      return { id: meta.id, ...entry };
    };

    const syncSpellingStateFromStore = (word) => {
      const stored = getStoredWordResult(currentSessionId, word);
      if (stored && typeof stored.percent === 'number') {
        stepState.spelling.percent = stored.percent;
        stepState.spelling.transcript = stored.transcript || '';
      } else {
        stepState.spelling.percent = null;
        stepState.spelling.transcript = '';
      }
    };

    const syncSentenceStateFromStore = () => {
      const stored = getStoredPhraseResult(currentSessionId);
      if (stored && typeof stored.percent === 'number') {
        stepState.sentence.percent = stored.percent;
        stepState.sentence.transcript = stored.transcript || '';
      } else {
        stepState.sentence.percent = null;
        stepState.sentence.transcript = '';
      }
    };

    const getWordsPhasePercent = () => {
      const words = spellingStep && Array.isArray(spellingStep.words) ? spellingStep.words : [];
      if (!words.length) return 0;
      const sessionScores = getSessionWordScores(currentSessionId) || {};
      const total = words.reduce((sum, word) => {
        const stored = sessionScores[word];
        const value = stored && typeof stored.percent === 'number' ? stored.percent : 0;
        return sum + value;
      }, 0);
      return Math.round(total / words.length);
    };

    const getPhrasePhasePercent = () => {
      const stored = getStoredPhraseResult(currentSessionId);
      if (stored && typeof stored.percent === 'number') return stored.percent;
      return 0;
    };

    const getSessionPercent = () => {
      const wordsPercent = getWordsPhasePercent();
      const phrasePercent = getPhrasePhasePercent();
      return Math.round((wordsPercent + phrasePercent) / 2);
    };

    const getToneMaxValues = () => {
      const { toneScale } = getFeedbackConfig();
      const normalized = normalizeScale(toneScale, 'tone');
      if (!normalized.length) {
        return { good: 100, okay: 79, bad: 59 };
      }
      const maxByTone = {};
      normalized.forEach((entry, idx) => {
        const prev = normalized[idx - 1];
        let max = idx === 0 ? 100 : prev.min - 1;
        if (typeof max !== 'number' || Number.isNaN(max)) max = entry.min;
        max = Math.max(entry.min, max);
        maxByTone[entry.tone] = Math.max(0, Math.min(100, Math.round(max)));
      });
      if (maxByTone.good === undefined) maxByTone.good = 100;
      if (maxByTone.okay === undefined) maxByTone.okay = Math.max(0, maxByTone.good - 1);
      if (maxByTone.bad === undefined) maxByTone.bad = Math.max(0, maxByTone.okay - 1);
      return maxByTone;
    };

    const renderDebugBox = (key, options = {}) => {
      if (!isSpeakDebugEnabled()) return '';
      const inline = Boolean(options.inline);
      const expected = getExpectedText(key);
      const state = stepState[key] || {};
      const transcript = state.transcript || '';
      const expectedText = expected ? expected : 'n/d';
      const transcriptText = transcript ? transcript : 'n/d';
      const wordsPercent = getWordsPhasePercent();
      const phrasePercent = getPhrasePhasePercent();
      const sessionPercent = getSessionPercent();
      const toneMax = getToneMaxValues();
      const showTonePicker = key !== 'sound';
      const inlineNav = inline
        ? `
          <div class="speak-debug-inline-nav">
            <button class="speak-debug-nav-btn" id="speak-debug-prev" type="button" aria-label="Previous step">&lt;</button>
            <button class="speak-debug-nav-btn" id="speak-debug-next" type="button" aria-label="Next step">&gt;</button>
          </div>
        `
        : '';
      return `
        <div class="speak-debug ${inline ? 'speak-debug-inline' : ''}">
          <div class="speak-debug-row">
            <span class="speak-debug-label">Esperado</span>
            <span class="speak-debug-value">${escapeHtml(expectedText)}</span>
          </div>
          <div class="speak-debug-row">
            <span class="speak-debug-label">Transcrito</span>
            <span class="speak-debug-value">${escapeHtml(transcriptText)}</span>
          </div>
          ${
            showTonePicker
              ? `<div class="speak-debug-row">
            <span class="speak-debug-label">Forzar</span>
            <div class="speak-debug-tones">
              <button
                class="speak-debug-tone tone-bad"
                type="button"
                data-tone="bad"
                aria-label="Forzar rojo ${toneMax.bad}%"
                title="Rojo ${toneMax.bad}%"
              ></button>
              <button
                class="speak-debug-tone tone-okay"
                type="button"
                data-tone="okay"
                aria-label="Forzar amarillo ${toneMax.okay}%"
                title="Amarillo ${toneMax.okay}%"
              ></button>
              <button
                class="speak-debug-tone tone-good"
                type="button"
                data-tone="good"
                aria-label="Forzar verde ${toneMax.good}%"
                title="Verde ${toneMax.good}%"
              ></button>
              <button
                class="speak-debug-tone tone-reset"
                type="button"
                data-tone="reset"
                aria-label="Desasignar porcentaje"
                title="Desasignar %"
              ></button>
            </div>
          </div>`
              : ''
          }
          <div class="speak-debug-row speak-debug-metrics-row">
            <span class="speak-debug-label">Score</span>
            <div class="speak-debug-metrics">
              <span class="speak-debug-metric"><b>Words</b> ${wordsPercent}%</span>
              <span class="speak-debug-metric"><b>Phrase</b> ${phrasePercent}%</span>
              <span class="speak-debug-metric"><b>Session</b> ${sessionPercent}%</span>
            </div>
          </div>
          ${inlineNav}
        </div>
      `;
    };

    const renderBottomPanel = (key, options = {}) => {
      const hasVoiceRecording = Boolean(options.hasVoiceRecording);
      const voiceToneRaw = String(options.voiceTone || '').toLowerCase().trim();
      const voiceTone = ['good', 'okay', 'bad'].includes(voiceToneRaw) ? voiceToneRaw : '';
      const locale = activeHintLocale || getHintUiLocale();
      const speakCopy = getSpeakCopyBundle(locale) || {};
      const listenLabel = speakCopy.listen || 'Listen';
      const returnToReview = Boolean(window.r34lp0w3r && window.r34lp0w3r.speakReturnToReview);
      const yourVoiceLabel =
        speakCopy.yourVoiceLabel || (locale === 'es' ? 'Tu voz' : 'Your voice');
      if (isSpeakDebugEnabled() && debugPanelOpen) {
        return `
          <div class="speak-step-bottom">
            <div class="speak-voice-nav speak-voice-nav-debug">
              ${renderDebugBox(key, { inline: true })}
            </div>
          </div>
        `;
      }
      const dotsHtml = stepOrder.map((_, i) =>
        `<span class="speak-step-dot${i === stepIndex ? ' is-active' : ''}"></span>`
      ).join('');
      const scoreHtml = options.scoreHtml || '';
      return `
        <div class="speak-step-bottom">
          <div class="speak-voice-actions speak-practice-voice-actions">
            <div class="speak-practice-voice-action speak-practice-voice-action--side">
              <button
                class="speak-practice-audio-btn speak-practice-audio-btn--play"
                id="speak-play-control"
                type="button"
                data-play-kind="${key}"
                aria-label="${listenLabel}"
              >
                <ion-icon name="volume-high-outline"></ion-icon>
              </button>
              <span class="speak-practice-voice-action-label">${listenLabel}</span>
            </div>
            <div class="speak-practice-voice-action speak-practice-voice-action--record">
      <button class="speak-circle-btn speak-record-btn speak-practice-record-btn ${isRecording && !recordingStopPending ? 'is-recording' : ''}" id="speak-record" type="button" aria-pressed="${isRecording}">
                <span class="record-visual" aria-hidden="true">
                  <ion-icon class="record-mic-icon" name="mic"></ion-icon>
                  <span class="record-live-wave" id="speak-record-wave">
                    <span></span><span></span><span></span><span></span><span></span>
                  </span>
                </span>
                <span class="record-label speak-practice-record-btn-label">${isRecording ? 'End' : 'Say'}</span>
              </button>
            </div>
            <div class="speak-practice-voice-action speak-practice-voice-action--side">
              <button
                class="speak-practice-audio-btn speak-practice-audio-btn--voice speak-voice-btn${voiceTone ? ` tone-${voiceTone}` : ''}"
                id="speak-voice"
                type="button"
                ${hasVoiceRecording ? '' : 'disabled'}
              >
                <ion-icon class="speak-voice-icon" name="play-outline"></ion-icon>
                <span class="speak-voice-icon-wave" aria-hidden="true">
                  <span></span><span></span><span></span><span></span><span></span>
                </span>
              </button>
              <span class="speak-practice-voice-action-label">${yourVoiceLabel}</span>
            </div>
          </div>
          ${scoreHtml}
      ${returnToReview || activeDailyPractice ? '' : `
            <div class="speak-voice-nav">
              <button class="speak-step-arrow-btn" id="speak-prev-inline" type="button" aria-label="Previous step">
                <ion-icon name="chevron-back"></ion-icon>
              </button>
              <div class="speak-step-dots">${dotsHtml}</div>
              <button class="speak-step-arrow-btn" id="speak-next-inline" type="button" aria-label="Next step">
                <ion-icon name="chevron-forward"></ion-icon>
              </button>
            </div>
          `}
        </div>
      `;
    };

    const getScoreTone = (percent, locale = getHintUiLocale()) => {
      const value = typeof percent === 'number' ? percent : 0;
      const { toneScale } = getFeedbackConfig(locale);
      const normalized = normalizeScale(toneScale, 'tone');
      return resolveFromScale(normalized, value, 'tone', 'bad');
    };

    const getScoreLabel = (percent, locale = getHintUiLocale(), seed = '') => {
      const value = typeof percent === 'number' ? percent : 0;
      const tone = getScoreTone(value, locale);
      const { tonePhrases } = getFeedbackConfig(locale);
      const fallbackTonePhrases = getDefaultTonePhrases(locale);
      const fallbackList =
        fallbackTonePhrases && Array.isArray(fallbackTonePhrases[tone])
          ? fallbackTonePhrases[tone]
          : [];
      return pickStableTonePhrase(
        tonePhrases && Array.isArray(tonePhrases[tone]) ? tonePhrases[tone] : [],
        seed || `${locale}:${tone}:${value}`,
        fallbackList[0] || getSpeakUiText('feedbackKeep', locale, 'Keep practicing')
      );
    };

    const getResultToneTitle = (tone, locale = getHintUiLocale()) => {
      const normalizedTone = String(tone || '').trim().toLowerCase();
      if (normalizedTone === 'good') {
        return {
          key: 'resultExcellent',
          fallback: locale === 'es' ? 'Excelente' : 'Excellent'
        };
      }
      if (normalizedTone === 'okay') {
        return {
          key: 'resultRegular',
          fallback: locale === 'es' ? 'Bien' : 'Good'
        };
      }
      return {
        key: 'resultIncorrect',
        fallback: locale === 'es' ? 'Repite' : 'Try again'
      };
    };

    const getResultToneIcon = (tone) => {
      const normalizedTone = String(tone || '').trim().toLowerCase();
      if (normalizedTone === 'good') return 'checkmark';
      if (normalizedTone === 'okay') return 'alert';
      return 'close';
    };

    const renderMatchResultCard = (options = {}) => {
      const locale = options.locale || getHintUiLocale();
      const tone = String(options.tone || 'hint').trim().toLowerCase();
      const hasScore = Boolean(options.hasScore);
      const label = String(options.label || '').trim();
      if (!hasScore) {
        return `
          <div class="speak-score-line hint">
            <div class="speak-result-icon-wrap">
              <div class="speak-result-icon">
                <div class="speak-result-icon-inner">
                  <ion-icon name="ellipsis-horizontal"></ion-icon>
                </div>
              </div>
            </div>
            <div class="speak-result-copy">
              <div class="speak-score-line-text">${escapeHtml(label || getSpeakUiText('practicePhrase', locale, 'Practice'))}</div>
              <div class="speak-score-line-value"></div>
            </div>
            <div class="speak-result-meter" hidden aria-hidden="true">
              <span class="speak-result-meter-segment"><span class="speak-result-meter-fill" style="width:0%"></span></span>
              <span class="speak-result-meter-segment"><span class="speak-result-meter-fill" style="width:0%"></span></span>
              <span class="speak-result-meter-segment"><span class="speak-result-meter-fill" style="width:0%"></span></span>
            </div>
          </div>
        `;
      }
      const percent = Math.max(0, Math.min(100, Math.round(Number(options.percent) || 0)));
      const titleMeta = getResultToneTitle(tone, locale);
      const title = getSpeakUiText(titleMeta.key, locale, titleMeta.fallback);
      const matchLabel = getSpeakUiText('resultMatchLabel', locale, 'match');
      const segmentSize = 100 / 3;
      const fills = [0, 1, 2].map((index) => {
        const start = index * segmentSize;
        const end = start + segmentSize;
        const fillPercent = Math.max(0, Math.min(100, ((percent - start) / (end - start)) * 100));
        return `<span class="speak-result-meter-segment"><span class="speak-result-meter-fill" style="width:${fillPercent}%"></span></span>`;
      }).join('');
      return `
        <div class="speak-score-line ${tone}">
          <div class="speak-result-icon-wrap">
            <div class="speak-result-icon">
              <div class="speak-result-icon-inner">
                <ion-icon name="${getResultToneIcon(tone)}"></ion-icon>
              </div>
            </div>
          </div>
          <div class="speak-result-copy">
            <div class="speak-score-line-text">${escapeHtml(title)}</div>
            <div class="speak-score-line-value">${percent}% ${escapeHtml(matchLabel)}</div>
          </div>
          <div class="speak-result-meter" aria-hidden="true">
            ${fills}
          </div>
        </div>
      `;
    };

    const getStepKey = () => stepOrder[stepIndex];

    const updateRecordUi = () => {
      if (!stepRoot) return;
      const recordBtn = stepRoot.querySelector('#speak-record');
      if (!recordBtn) return;
      const recordingVisualActive = isRecording && !recordingStopPending;
      recordBtn.classList.toggle('is-recording', recordingVisualActive);
      recordBtn.classList.toggle('is-reactive-feedback', recordingVisualActive);
      recordBtn.setAttribute('aria-pressed', isRecording ? 'true' : 'false');
      const label = recordBtn.querySelector('.record-label');
      if (label) label.textContent = isRecording ? 'End' : 'Say';
      applyRecordingWaveValues();
    };

    const setRecordingState = (nextState) => {
      if (isRecording === nextState) return;
      isRecording = nextState;
      updateRecordUi();
    };

    const setTranscribingState = (nextState, stepKey) => {
      const nextKey = nextState ? stepKey || getStepKey() : null;
      if (isTranscribing === nextState && transcribingStepKey === nextKey) return;
      isTranscribing = nextState;
      transcribingStepKey = nextKey;
      if (stepRoot) renderStep();
    };

    const stopPlayback = () => {
      const shouldResetSyllables = playbackAudio === activeAudio;
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
        activeAudio = null;
      }
      if (canSpeak()) {
        if (typeof window.cancelWebSpeech === 'function') {
          window.cancelWebSpeech();
        } else {
          window.speechSynthesis.cancel();
        }
      }
      if (activePlayButton) {
        activePlayButton.classList.remove('is-playing');
        activePlayButton = null;
      }
      setSpellingPlaybackState(false);
      setSentencePlaybackState(false);
      // Cancel full hero narration task (token/timer + playback) to avoid overlap/race
      // when changing steps while the blue-card audio is still running.
      stopHeroNarration().catch(() => {});
      if (shouldResetSyllables) {
        playbackAudio = null;
        resetSyllables();
      }
    };

    const stopAvatarPlayback = () => {
      stopPlayback();
    };

    const setActivePlayButton = (buttonEl) => {
      if (activePlayButton && activePlayButton !== buttonEl) {
        activePlayButton.classList.remove('is-playing');
      }
      activePlayButton = buttonEl || null;
      if (activePlayButton) {
        activePlayButton.classList.add('is-playing');
      }
    };

    const clearActivePlayButton = () => {
      if (!activePlayButton) return;
      activePlayButton.classList.remove('is-playing');
      activePlayButton = null;
    };

    const setSpellingPlaybackState = (isPlaying) => {
      if (!stepRoot) return;
      const activeWordButton = Array.from(stepRoot.querySelectorAll('.speak-word')).find(
        (btn) => String(btn.dataset.word || '') === String(selectedWord || '')
      );
      if (activeWordButton) {
        activeWordButton.classList.toggle('is-playing', Boolean(isPlaying));
      }
    };

    const setSentencePlaybackState = (isPlaying) => {
      if (!stepRoot) return;
      const sentenceButton = stepRoot.querySelector('#speak-play-sentence');
      if (sentenceButton) {
        sentenceButton.classList.toggle('is-playing', Boolean(isPlaying));
      }
    };

    const applyRecordingWaveValues = () => {
      if (!stepRoot) return;
      const recordWaveEl = stepRoot.querySelector('#speak-record-wave');
      if (!recordWaveEl) return;
      recordWaveEl.classList.toggle('is-reactive', isRecording && !recordingStopPending);
      const bars = Array.from(recordWaveEl.querySelectorAll('span'));
      bars.forEach((bar, index) => {
        const value = Number.isFinite(recordingWaveValues[index]) ? recordingWaveValues[index] : 0;
        bar.style.setProperty('--record-wave-scale', String(Math.max(0.12, Math.min(1.32, value))));
      });
    };

    const stopRecordingWaveMonitor = () => {
      if (recordingWaveFrame) {
        cancelAnimationFrame(recordingWaveFrame);
        recordingWaveFrame = null;
      }
      if (recordingWaveSource) {
        try {
          recordingWaveSource.disconnect();
        } catch (err) {
          // no-op
        }
        recordingWaveSource = null;
      }
      recordingWaveAnalyser = null;
      recordingWaveData = null;
      if (recordingWaveContext) {
        try {
          if (typeof recordingWaveContext.close === 'function') {
            recordingWaveContext.close().catch(() => {});
          }
        } catch (err) {
          // no-op
        }
        recordingWaveContext = null;
      }
      recordingWaveValues = new Array(5).fill(0);
      applyRecordingWaveValues();
    };

    const startRecordingWaveMonitor = (stream) => {
      stopRecordingWaveMonitor();
      if (!stream) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        recordingWaveContext = new AudioContext();
        if (typeof recordingWaveContext.resume === 'function') {
          recordingWaveContext.resume().catch(() => {});
        }
        recordingWaveAnalyser = recordingWaveContext.createAnalyser();
        recordingWaveAnalyser.fftSize = 256;
        recordingWaveAnalyser.smoothingTimeConstant = 0.82;
        recordingWaveData = new Uint8Array(recordingWaveAnalyser.frequencyBinCount);
        recordingWaveSource = recordingWaveContext.createMediaStreamSource(stream);
        recordingWaveSource.connect(recordingWaveAnalyser);
      } catch (err) {
        stopRecordingWaveMonitor();
        return;
      }

      const update = () => {
        if (!recordingWaveAnalyser || !recordingWaveData) return;
        recordingWaveAnalyser.getByteFrequencyData(recordingWaveData);
        const bins = recordingWaveData.length || 1;
        const overallEnergy =
          recordingWaveData.reduce((sum, value) => sum + value, 0) / (bins * 255);
        const nextValues = new Array(5).fill(0);
        const bandWindows = [
          [0.00, 0.22],
          [0.12, 0.38],
          [0.24, 0.56],
          [0.42, 0.78],
          [0.62, 1.00]
        ];
        for (let i = 0; i < nextValues.length; i += 1) {
          const [startRatio, endRatio] = bandWindows[i];
          const startIdx = Math.max(0, Math.floor(startRatio * (bins - 1)));
          const endIdx = Math.max(startIdx + 1, Math.floor(endRatio * bins));
          let bandSum = 0;
          let bandCount = 0;
          for (let idx = startIdx; idx < endIdx && idx < bins; idx += 1) {
            bandSum += recordingWaveData[idx];
            bandCount += 1;
          }
          const bandEnergy = bandCount ? (bandSum / bandCount) / 255 : 0;
          const mixedEnergy = (overallEnergy * 0.76) + (bandEnergy * 0.24);
          const boostedValue = Math.pow(mixedEnergy, 0.58) * 1.95;
          nextValues[i] = Math.max(0.12, Math.min(1.32, boostedValue));
        }
        recordingWaveValues = nextValues;
        applyRecordingWaveValues();
        recordingWaveFrame = requestAnimationFrame(update);
      };

      update();
    };

    const startSpeechRecognition = () => {
      if (canNativeFileTranscribe()) {
        return false;
      }
      if (isNativeSpeechSupported()) {
        startNativeSpeechRecognition().catch(() => {
          speechFailed = true;
          nativeSpeechActive = false;
        });
        return true;
      }
      const SpeechRecognition = getSpeechRecognition();
      if (!SpeechRecognition) return false;
      resetSpeechState();
      const recognition = new SpeechRecognition();
      speechRecognizer = recognition;
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result && result[0] && result[0].transcript ? result[0].transcript : '';
          if (result.isFinal) {
            finalText += text;
          } else {
            interimText += text;
          }
        }
        speechTranscript = finalText.trim();
        speechInterim = interimText.trim();
      };
      recognition.onerror = () => {
        speechFailed = true;
      };
      recognition.onend = () => {
        speechRecognizer = null;
      };
      try {
        recognition.start();
        return true;
      } catch (err) {
        speechFailed = true;
        speechRecognizer = null;
        return false;
      }
    };

    const stopSpeechRecognition = () => {
      if (nativeSpeechActive) {
        stopNativeSpeechRecognition().catch(() => {
          // no-op
        });
        return;
      }
      if (!speechRecognizer) return;
      try {
        speechRecognizer.stop();
      } catch (err) {
        // no-op
      }
    };

    const resetSpeechState = () => {
      speechTranscript = '';
      speechInterim = '';
      speechFailed = false;
    };

    const clearRecordingAudioForStep = (key) => {
      const state = stepState[key];
      if (!state) return;
      if (state.recordingUrl) {
        URL.revokeObjectURL(state.recordingUrl);
      }
      state.recordingUrl = '';
      state.recordingBlob = null;
    };

    const clearRecordingForStep = (key) => {
      const state = stepState[key];
      clearRecordingAudioForStep(key);
      if (state) {
        state.transcript = '';
        state.percent = null;
        state.recordingError = '';
      }
    };

    const startNativeAudioRecording = async () => {
      const plugin = getNativeAudioRecorderPlugin();
      if (!plugin || typeof plugin.startAudioRecording !== 'function') return false;
      try {
        await plugin.startAudioRecording();
        nativeRecordingActive = true;
        return true;
      } catch (error) {
        // Trigger Android's normal permission prompt, then retry natively.
        if (error && error.code === 'MICROPHONE_PERMISSION_REQUIRED' && canRecord()) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
          await plugin.startAudioRecording();
          nativeRecordingActive = true;
          return true;
        }
        return false;
      }
    };

    const startRecording = async () => {
      if (isTranscribing || nativeRecordingStopPromise) return;
      stopPlayback();
      stopAvatarPlayback();
      resetSpeechState();
      recordedChunks = [];
      recordingStepKey = getStepKey();
      if (isAndroidPlatform()) {
        const started = await startNativeAudioRecording();
        if (started) {
          recordingStopPending = false;
          setRecordingState(true);
          return;
        }
      }
      if (!canRecord()) {
        setRecordingState(false);
        finalizeRecording('', getStepKey());
        return;
      }
      try {
        recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        setRecordingState(false);
        finalizeRecording('', recordingStepKey || getStepKey());
        return;
      }

      let options;
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        const candidates = getRecordMimeCandidates();
        const supported = candidates.find((type) => MediaRecorder.isTypeSupported(type));
        if (supported) options = { mimeType: supported };
      }

      try {
        mediaRecorder = options ? new MediaRecorder(recordingStream, options) : new MediaRecorder(recordingStream);
        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            recordedChunks.push(event.data);
          }
        };
        mediaRecorder.onstop = () => {
          stopRecordingWaveMonitor();
          setRecordingState(false);
          const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
          const stepKey = recordingStepKey || getStepKey();
          const hasPlayableBlob = blob && blob.size >= MIN_RECORDING_BLOB_BYTES;
          const url = hasPlayableBlob ? URL.createObjectURL(blob) : '';
          if (canNativeFileTranscribe()) {
            if (!hasPlayableBlob) {
              if (isAndroidPlatform()) {
                setTranscribingState(false, stepKey);
              }
              finalizeRecording('', stepKey, undefined, null);
            } else {
              if (isAndroidPlatform()) {
                setTranscribingState(true, stepKey);
              }
              transcribeNativeAudioBlob(blob)
                .then((text) => {
                  if (isAndroidPlatform()) {
                    setTranscribingState(false, stepKey);
                  }
                  finalizeRecording(url, stepKey, text, blob);
                })
                .catch(() => {
                  if (isAndroidPlatform()) {
                    setTranscribingState(false, stepKey);
                  }
                  finalizeRecording(url, stepKey, undefined, blob);
                });
            }
          } else if (hasPlayableBlob) {
            finalizeRecording(url, stepKey, undefined, blob);
          } else {
            finalizeRecording('', stepKey, undefined, null);
          }
          recordingStepKey = null;
          mediaRecorder = null;
          if (recordingStream) {
            recordingStream.getTracks().forEach((track) => track.stop());
            recordingStream = null;
          }
        };
        mediaRecorder.start(RECORDING_TIMESLICE);
        recordingStopPending = false;
        setRecordingState(true);
        startRecordingWaveMonitor(recordingStream);
        startSpeechRecognition();
      } catch (err) {
        stopRecordingWaveMonitor();
        setRecordingState(false);
        finalizeRecording('', recordingStepKey || getStepKey());
      }
    };

    const stopRecording = () => {
      if (pendingRecordingStopTimer) {
        clearTimeout(pendingRecordingStopTimer);
        pendingRecordingStopTimer = null;
      }
      recordingStopPending = false;
      if (nativeRecordingActive) {
        const stepKey = recordingStepKey || getStepKey();
        nativeRecordingActive = false;
        setRecordingState(false);
        setTranscribingState(true, stepKey);
        const plugin = getNativeAudioRecorderPlugin();
        nativeRecordingStopPromise = Promise.resolve()
          .then(() => plugin.stopAudioRecording())
          .then(async (result) => {
            const path = result && result.path ? String(result.path) : '';
            const text = await transcribeNativeAudioPath(path, Number(result?.sampleRate) || VOSK_SAMPLE_RATE_DEFAULT);
            const blob = await readNativeRecordingBlob(path).catch(() => null);
            setTranscribingState(false, stepKey);
            finalizeRecording(blob ? URL.createObjectURL(blob) : '', stepKey, text, blob);
            if (path) {
              const fs = getFilesystemPlugin();
              fs?.deleteFile?.({ path: path.split('/').pop(), directory: 'CACHE' }).catch?.(() => {});
            }
          })
          .catch(() => {
            setTranscribingState(false, stepKey);
            finalizeRecording('', stepKey, '', null);
          })
          .finally(() => {
            nativeRecordingStopPromise = null;
          });
        recordingStepKey = null;
        return;
      }
      if (!mediaRecorder) {
        recordingStepKey = null;
        stopRecordingWaveMonitor();
        setRecordingState(false);
        return;
      }
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        if (typeof mediaRecorder.requestData === 'function') {
          try {
            mediaRecorder.requestData();
          } catch (err) {
            // no-op
          }
        }
        mediaRecorder.stop();
      }
      setRecordingState(false);
      stopRecordingWaveMonitor();
      stopSpeechRecognition();
    };

    const finalizeRecording = (audioUrl, stepKey, forcedTranscript, recordedBlob = null) => {
      const key = stepKey || getStepKey();
      if (!stepState[key]) return;
      const expected = getExpectedText(key);
      const transcript =
        typeof forcedTranscript === 'string' ? forcedTranscript : speechTranscript || speechInterim;
      const finalTranscript = transcript || '';
      let percent;
      if (finalTranscript) {
        percent = scoreSimilarity(expected, finalTranscript);
      } else {
        percent = null;
      }
      const recordingError = finalTranscript
        ? ''
        : getSpeakUiText(
            'recordingError',
            getHintUiLocale(),
            getHintUiLocale() === 'es'
              ? 'No hemos podido reconocer tu voz. Inténtalo de nuevo.'
              : "We couldn't recognize your voice. Please try again."
          );

      clearRecordingForStep(key);
      stepState[key].recordingUrl = audioUrl || '';
      stepState[key].recordingBlob = recordedBlob instanceof Blob ? recordedBlob : null;
      stepState[key].transcript = finalTranscript;
      stepState[key].percent = percent;
      stepState[key].recordingError = recordingError;
      if (finalTranscript && Number.isFinite(percent)) {
        recordPracticeActivity(key === 'sentence' ? 'training_phrase' : 'training_word');
      }
      if (key === 'spelling' && selectedWord) {
        setStoredWordResult(currentSessionId, selectedWord, {
          percent,
          transcript: finalTranscript
        });
        if (activeDailyPractice && selectedWord === activeDailyPractice.word && finalTranscript && Number.isFinite(percent)) {
          dailyPracticeVoiceAttempted = true;
          dailyPracticeLatestMatch = percent;
          trackAnalyticsEvent('daily_practice_voice_attempt', {
            route_id: activeDailyPractice.routeId,
            session_id: currentSessionId,
            match_percent: percent
          });
          const alreadyCompletedToday = getDailyChallengeState().completedToday;
          markDailyChallengeCompleted({
            firstTry: activeDailyPractice.firstTry,
            rounds: activeDailyPractice.rounds,
            matchPercent: percent
          });
          if (!alreadyCompletedToday) {
            trackAnalyticsEvent('daily_practice_complete', {
              route_id: activeDailyPractice.routeId,
              session_id: currentSessionId,
              first_try: activeDailyPractice.firstTry,
              rounds: activeDailyPractice.rounds,
              match_percent: percent,
              duration_seconds: Math.max(0, Math.round((Date.now() - activeDailyPractice.startedAt) / 1000))
            });
          }
        }
      }
      if (key === 'sentence') {
        setStoredPhraseResult(currentSessionId, {
          percent,
          transcript: finalTranscript
        });
      }
      renderStep();
    };

    const playRecording = () => {
      const key = getStepKey();
      const state = stepState[key];
      if (!state || (!state.recordingUrl && !(state.recordingBlob instanceof Blob))) return;
      stopPlayback();
      let sourceUrl = state.recordingUrl || '';
      let temporarySourceUrl = '';
      if (state.recordingBlob instanceof Blob && state.recordingBlob.size >= MIN_RECORDING_BLOB_BYTES) {
        try {
          temporarySourceUrl = URL.createObjectURL(state.recordingBlob);
          sourceUrl = temporarySourceUrl;
        } catch (err) {
          temporarySourceUrl = '';
        }
      }
      if (!sourceUrl) return;
      activeAudio = new Audio(sourceUrl);
      const currentAudio = activeAudio;
      const voiceBtn = document.querySelector('#speak-voice');
      voiceBtn?.classList.add('is-playing');
      const release = () => {
        if (temporarySourceUrl) {
          try {
            URL.revokeObjectURL(temporarySourceUrl);
          } catch (err) {
            // no-op
          }
          temporarySourceUrl = '';
        }
        if (activeAudio === currentAudio) activeAudio = null;
        voiceBtn?.classList.remove('is-playing');
      };
      currentAudio.play().catch(() => {
        if (!temporarySourceUrl && state.recordingUrl) {
          clearRecordingAudioForStep(key);
          renderStep();
        }
        release();
      });
      currentAudio.onended = release;
      currentAudio.onerror = () => {
        if (!temporarySourceUrl && state.recordingUrl) {
          clearRecordingAudioForStep(key);
          renderStep();
        }
        release();
      };
    };

    const playAudioUrl = (audioUrl, triggerBtn, options = {}) => {
      const url = String(audioUrl || '').trim();
      if (!url) return Promise.resolve(false);
      stopPlayback();
      setActivePlayButton(triggerBtn || null);

      const onStart = typeof options.onStart === 'function' ? options.onStart : null;
      const onEnd = typeof options.onEnd === 'function' ? options.onEnd : null;
      const onError = typeof options.onError === 'function' ? options.onError : null;

      return new Promise((resolve) => {
        let settled = false;
        const currentAudio = new Audio(url);
        activeAudio = currentAudio;

        const finish = (ok) => {
          if (settled) return;
          settled = true;
          if (activeAudio === currentAudio) {
            activeAudio = null;
          }
          clearActivePlayButton();
          resolve(Boolean(ok));
        };

        currentAudio.onplaying = () => {
          if (onStart) onStart();
        };
        currentAudio.onended = () => {
          if (onEnd) onEnd();
          finish(true);
        };
        currentAudio.onerror = (err) => {
          if (onError) onError(err);
          finish(false);
        };

        Promise.resolve()
          .then(() => currentAudio.play())
          .then(() => {
            if (currentAudio !== activeAudio) {
              finish(false);
            }
          })
          .catch((err) => {
            if (onError) onError(err);
            finish(false);
          });
      });
    };

    const playSessionAudio = async (text, triggerBtn, options = {}) => {
      const expected = String(text || '').trim();
      if (!expected) return false;
      const locale = 'en';
      const localPayload = getSpeakSessionAudioPayload(locale, expected);
      if (localPayload && typeof localPayload.audio_url === 'string' && localPayload.audio_url.trim()) {
        const started = await playAudioUrl(localPayload.audio_url, triggerBtn, options);
        if (started) return true;
      }

      let remotePayload = null;
      try {
        remotePayload = await fetchAlignedTts(expected, 'en-US');
      } catch (err) {
        remotePayload = null;
      }
      if (remotePayload && typeof remotePayload.audio_url === 'string' && remotePayload.audio_url.trim()) {
        const started = await playAudioUrl(remotePayload.audio_url, triggerBtn, options);
        if (started) return true;
      }

      return playTts(expected, triggerBtn, options);
    };

    const playTts = (text, triggerBtn, options = {}) => {
      if (!text) return;
      stopPlayback();
      setActivePlayButton(triggerBtn || null);
      const lang = String(options.lang || 'en-US');
      const onStart = typeof options.onStart === 'function' ? options.onStart : null;
      const onEnd = typeof options.onEnd === 'function' ? options.onEnd : null;
      const onError = typeof options.onError === 'function' ? options.onError : null;
      const plugin = getNativeTtsPlugin();

      const speakWeb = () => {
        if (!canSpeak()) return false;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        if (onStart) {
          utter.onstart = () => {
            onStart();
          };
        }
        utter.onend = () => {
          if (onEnd) onEnd();
          clearActivePlayButton();
        };
        utter.onerror = () => {
          if (onError) onError();
          clearActivePlayButton();
        };
        const started =
          typeof window.speakWebUtterance === 'function'
            ? window.speakWebUtterance(utter)
            : (() => {
                window.speechSynthesis.speak(utter);
                return true;
              })();
        if (!started) {
          clearActivePlayButton();
        }
        return started;
      };

      const speakNative = async () => {
        if (!plugin || typeof plugin.speak !== 'function') return false;
        try {
          if (onStart) onStart();
          await Promise.resolve(
            plugin.speak({
              text,
              lang,
              rate: typeof options.rate === 'number' ? options.rate : 1,
              pitch: typeof options.pitch === 'number' ? options.pitch : 1,
              volume: typeof options.volume === 'number' ? options.volume : 1,
              category: 'ambient',
              queueStrategy: 1
            })
          );
          if (onEnd) onEnd();
          clearActivePlayButton();
          return true;
        } catch (err) {
          if (onError) onError(err);
          return false;
        }
      };

      Promise.resolve()
        .then(() => speakNative())
        .then((started) => {
          if (!started) speakWeb();
        })
        .catch(() => {
          speakWeb();
        });
    };

    const wordsToSyllables = (words) => {
      if (!Array.isArray(words)) return [];
      return words
        .map((word) => {
          const text = String(word && (word.word || word.text) ? word.word || word.text : '').trim();
          if (!text) return null;
          return {
            word: text,
            start: Number(word.start || 0) || 0,
            end: Number(word.end || 0) || 0,
            syllables: [
              {
                text,
                start: Number(word.start || 0) || 0,
                end: Number(word.end || 0) || 0,
                index: 0
              }
            ]
          };
        })
        .filter(Boolean);
    };

    const splitPhoneticText = (phonetic, expected) => {
      if (!phonetic) return null;
      if (expected) {
        const lower = phonetic.toLowerCase();
        const target = expected.toLowerCase();
        const idx = lower.indexOf(target);
        if (idx >= 0) {
          return {
            prefix: phonetic.slice(0, idx),
            suffix: phonetic.slice(idx + expected.length)
          };
        }
      }

      const arrowMatch = phonetic.match(/^(.*?)(?:->|\u2192)\s*(.+)$/);
      if (arrowMatch) {
        const arrowSymbol = phonetic.includes('\u2192') ? '\u2192' : '->';
        return {
          prefix: `${arrowMatch[1]}${arrowSymbol} `,
          suffix: ''
        };
      }

      return null;
    };

    const renderExpectedInlineHtml = (displayText, expected, highlightKey, isActive = false) => {
      const source = String(displayText || '');
      const target = String(expected || '');
      if (!source) return '';
      if (!target) return highlightLetter(source, highlightKey);
      const lower = source.toLowerCase();
      const needle = target.toLowerCase();
      const idx = lower.indexOf(needle);
      if (idx < 0) return highlightLetter(source, highlightKey);
      const prefix = source.slice(0, idx);
      const match = source.slice(idx, idx + target.length);
      const suffix = source.slice(idx + target.length);
      return `${highlightLetter(prefix, highlightKey)}<span class="speak-inline-expected${isActive ? ' is-active' : ''}">${highlightLetter(match, highlightKey)}</span>${highlightLetter(suffix, highlightKey)}`;
    };

    const renderSoundExpectedInline = (targetEl, isActive = false) => {
      if (!targetEl) return;
      const displayText = getSoundDisplayText();
      const expected = soundStep && soundStep.expected ? soundStep.expected : '';
      targetEl.innerHTML = renderExpectedInlineHtml(displayText, expected, focusKey, isActive);
    };

    const getDisplayTokenMap = (text) => {
      const tokens = String(text || '')
        .replace(/[\u2019\u2018]/g, "'")
        .split(/\s+/)
        .map((token) => token.replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, ''))
        .filter(Boolean);
      const map = {};
      tokens.forEach((token) => {
        const key = token.toLowerCase();
        if (!map[key]) map[key] = token;
      });
      return map;
    };

    const mergeSyllableDisplay = (data, displayText) => {
      if (!Array.isArray(data)) return [];
      const tokenMap = displayText ? getDisplayTokenMap(displayText) : {};
      const hasToken = (token) => Boolean(tokenMap && tokenMap[token]);
      const wordsLower = data.map((entry) => String(entry.word || '').toLowerCase());
      const result = [];
      let index = 0;

      while (index < data.length) {
        let merged = false;
        for (const merge of CONTRACTION_MERGES) {
          if (!hasToken(merge.contraction)) continue;
          const len = merge.expandedTokens.length;
          if (index + len - 1 >= data.length) continue;
          const slice = wordsLower.slice(index, index + len);
          const matches = merge.expandedTokens.every((token, idx) => token === slice[idx]);
          if (!matches) continue;
          const first = data[index];
          const last = data[index + len - 1];
          const word = tokenMap[merge.contraction] || merge.contraction;
          result.push({
            word,
            start: first.start,
            end: last.end,
            syllables: [
              {
                text: word,
                start: first.start,
                end: last.end,
                index: 0
              }
            ]
          });
          index += len;
          merged = true;
          break;
        }
        if (merged) continue;
        const entry = data[index];
        const key = String(entry.word || '').toLowerCase();
        const displayWord = tokenMap[key] || entry.word;
        result.push({
          ...entry,
          word: displayWord
        });
        index += 1;
      }
      return result;
    };

    const renderSyllables = (targetEl, data, fallbackText, highlightKey, prefix = '', suffix = '') => {
      if (!targetEl) return;
      targetEl.innerHTML = '';
      syllableTimeline = [];
      currentSyllable = 0;
      activeSyllableIndex = -1;

      if (!Array.isArray(data) || !data.length) {
        targetEl.textContent = fallbackText || '';
        return;
      }

      const displayData = mergeSyllableDisplay(data, fallbackText);
      if (!displayData.length) {
        targetEl.textContent = fallbackText || '';
        return;
      }

      if (prefix) {
        targetEl.appendChild(document.createTextNode(prefix));
      }

      displayData.forEach((wordEntry) => {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'speak-syllable-word';
        const syllables =
          Array.isArray(wordEntry.syllables) && wordEntry.syllables.length
            ? wordEntry.syllables
            : [
                {
                  text: wordEntry.word,
                  start: wordEntry.start,
                  end: wordEntry.end,
                  index: 0
                }
              ];

        syllables.forEach((syllable, idx) => {
          const sylSpan = document.createElement('span');
          sylSpan.className = 'speak-syllable';
          sylSpan.innerHTML = highlightLetter(syllable.text, highlightKey);
          wordSpan.appendChild(sylSpan);
          syllableTimeline.push({
            start: syllable.start,
            end: syllable.end,
            el: sylSpan
          });
          if (idx < syllables.length - 1) {
            const sep = document.createElement('span');
            sep.className = 'speak-syllable-sep';
            sep.textContent = '-';
            wordSpan.appendChild(sep);
          }
        });

        targetEl.appendChild(wordSpan);
        targetEl.appendChild(document.createTextNode(' '));
      });

      if (suffix) {
        targetEl.appendChild(document.createTextNode(suffix));
      }
    };

    const highlightSyllable = (index) => {
      if (activeSyllableIndex === index) return;
      if (activeSyllableIndex >= 0 && syllableTimeline[activeSyllableIndex]) {
        syllableTimeline[activeSyllableIndex].el.classList.remove('is-active');
      }
      if (index >= 0 && syllableTimeline[index]) {
        syllableTimeline[index].el.classList.add('is-active');
      }
      activeSyllableIndex = index;
    };

    const resetSyllables = () => {
      highlightSyllable(-1);
      syllableTimeline = [];
      currentSyllable = 0;
      activeSyllableIndex = -1;
    };

    const updateSyllables = (time) => {
      if (!syllableTimeline.length) return;
      while (currentSyllable < syllableTimeline.length - 1 && time > syllableTimeline[currentSyllable].end) {
        currentSyllable += 1;
      }
      const s = syllableTimeline[currentSyllable];
      const newIndex = s && time >= s.start && time <= s.end ? currentSyllable : -1;
      highlightSyllable(newIndex);
    };

    const playReferenceAudio = ({ text, targetEl, phonetic, triggerBtn, visualKind = '' }) => {
      return playReferenceAudioImpl({
        text,
        targetEl,
        phonetic,
        triggerBtn,
        visualKind
      });
    };

    const playReferenceAudioImpl = async ({ text, targetEl, phonetic, triggerBtn, visualKind = '' }) => {
      if (!text) return;
      stopPlayback();
      stopAvatarPlayback();
      const normalizedVisualKind = String(visualKind || '').trim().toLowerCase();
      const isSoundTarget = normalizedVisualKind === 'sound';
      const isSpellingTarget = normalizedVisualKind === 'spelling';
      const isSentenceTarget = normalizedVisualKind === 'sentence';

      const resetVisualState = () => {
        if (isSoundTarget && targetEl) {
          renderSoundExpectedInline(targetEl, false);
        }
        stopHeroMascotTalk({ settle: true });
        clearActivePlayButton();
        setSpellingPlaybackState(false);
        setSentencePlaybackState(false);
      };

      await playSessionAudio(text, triggerBtn || null, {
        onStart: () => {
          if (isSoundTarget && targetEl) {
            renderSoundExpectedInline(targetEl, true);
          }
          setSpellingPlaybackState(isSpellingTarget);
          setSentencePlaybackState(isSentenceTarget);
        },
        onEnd: resetVisualState,
        onError: resetVisualState
      });
    };

    const escapeRegex = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const highlightLetter = (word, letter) => {
      if (!letter) return word;
      const regex = new RegExp(escapeRegex(letter), 'gi');
      return word.replace(regex, (match) => `<span class="accent">${match}</span>`);
    };

    const highlightSentence = (sentence, letter) => {
      return highlightLetter(sentence, letter);
    };

    const usesPhoneticDisplay = (phonetic, expected) => {
      if (!phonetic) return false;
      if (/[\\/]/.test(phonetic)) return true;
      if (phonetic.includes('->') || phonetic.includes('\u2192')) return true;
      if (expected && phonetic.toLowerCase().includes(expected.toLowerCase())) return true;
      return false;
    };

    const getSoundDisplayText = () => {
      if (!soundStep) return '';
      const phonetic = soundStep.phonetic || '';
      const expected = soundStep.expected || '';
      if (usesPhoneticDisplay(phonetic, expected)) return phonetic;
      return expected || phonetic;
    };

    const getSoundTranslationText = (locale = getHintUiLocale()) => {
      if (normalizeHintLocale(locale) !== 'es' || !soundStep) return '';
      return String(soundStep.expected_es || '').trim();
    };

    const getSpellingWordTranslation = (index, locale = getHintUiLocale()) => {
      if (normalizeHintLocale(locale) !== 'es' || !spellingStep) return '';
      const wordsEs = Array.isArray(spellingStep.words_es) ? spellingStep.words_es : [];
      return String(wordsEs[index] || '').trim();
    };

    const getSentenceTranslationText = (locale = getHintUiLocale()) => {
      if (normalizeHintLocale(locale) !== 'es' || !sentenceStep) return '';
      return String(sentenceStep.sentence_es || '').trim();
    };

    const getExpectedText = (key) => {
      if (key === 'sound') return soundStep && soundStep.expected ? soundStep.expected : '';
      if (key === 'spelling') return selectedWord;
      if (key === 'sentence') return sentenceStep && sentenceStep.expected ? sentenceStep.expected : '';
      return '';
    };

    const getScoreForStep = (key, locale = getHintUiLocale()) => {
      const state = stepState[key];
      if (!state || state.percent === null) return null;
      const percent = state.percent;
      return {
        percent,
        tone: getScoreTone(percent, locale),
        label: getScoreLabel(percent, locale, `${currentSessionId}:${key}:${percent}`)
      };
    };

    const getOverallScore = () => {
      const sentenceScore = stepState.sentence && stepState.sentence.percent;
      if (sentenceScore !== null && sentenceScore !== undefined) return sentenceScore;
      const soundScore = stepState.sound && stepState.sound.percent;
      if (soundScore !== null && soundScore !== undefined) return soundScore;
      return DEFAULT_SCORES.sentence;
    };

    const resetStepState = () => {
      Object.keys(stepState).forEach((key) => clearRecordingForStep(key));
      resetSpeechState();
    };

    const resolveStartStepIndex = (value) => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        const idx = Math.round(value);
        return Math.min(Math.max(idx, 0), stepOrder.length - 1);
      }
      if (typeof value === 'string') {
        const idx = stepOrder.indexOf(value.toLowerCase());
        if (idx >= 0) return idx;
      }
      return 0;
    };

    const resolveStartWord = (value, words) => {
      if (!value || !Array.isArray(words)) return null;
      const target = String(value).toLowerCase();
      return words.find((word) => String(word).toLowerCase() === target) || null;
    };

    const normalizeHintLocale = (locale) => {
      const normalized = String(locale || '').trim().toLowerCase();
      return normalized === 'es' || normalized === 'en' ? normalized : '';
    };

    const getBaseHintLocale = () => {
      const fromState =
        getActiveLocale() || getAppLocale() || (window.varGlobal && window.varGlobal.locale) || 'en';
      return normalizeHintLocale(resolveCopyLocale(fromState)) || 'en';
    };

    const getHintUiLocale = (baseLocale = getBaseHintLocale()) => {
      const override = normalizeHintLocale(hintLocaleOverride);
      if (override) return override;
      return normalizeHintLocale(baseLocale) || 'en';
    };

    const getHintSpeechLocale = (locale = getHintUiLocale()) => {
      return normalizeHintLocale(locale) === 'es' ? 'es-ES' : 'en-US';
    };

    const getLocalizedSessionTitle = (session, locale = getHintUiLocale()) => {
      return getLocalizedContentField(session, 'title', locale) || '';
    };

    const getLocalizedStepTitle = (stepSource, locale = getHintUiLocale()) => {
      return getLocalizedContentField(stepSource, 'title', locale) || '';
    };

    const readHintLineByLocale = (source, locale, lineIndex) => {
      if (!source || typeof source !== 'object') return '';
      const safeLocale = normalizeHintLocale(locale) || 'en';
      const line = Number(lineIndex) === 2 ? '2' : '1';
      return String(source[`hint_${safeLocale}_line${line}`] || '').trim();
    };

    const getHintTextForLocale = (source, locale, options = {}) => {
      const localeCode = normalizeHintLocale(locale) || 'en';
      const fallbackLocale = localeCode === 'en' ? 'es' : 'en';
      const usePerLineFallback = options && options.perLineFallback === true;
      const line1Primary = readHintLineByLocale(source, localeCode, 1);
      const line2Primary = readHintLineByLocale(source, localeCode, 2);
      if (!usePerLineFallback) {
        const parts = [line1Primary, line2Primary].filter(Boolean);
        return parts.join('\n');
      }
      const line1Fallback = readHintLineByLocale(source, fallbackLocale, 1);
      const line2Fallback = readHintLineByLocale(source, fallbackLocale, 2);
      const line1 = line1Primary || line1Fallback;
      const line2 = line2Primary || line2Fallback;
      const parts = [line1, line2].filter(Boolean);
      return parts.join('\n');
    };

    const resolveHeroHintText = (source, locale = getHintUiLocale()) => {
      const localeCode = normalizeHintLocale(locale) || 'en';
      const primary = getHintTextForLocale(source, localeCode, { perLineFallback: true });
      if (primary) return primary;
      const fallbackLocale = localeCode === 'en' ? 'es' : 'en';
      const fallback = getHintTextForLocale(source, fallbackLocale);
      return fallback || '';
    };

    const getHeroSourceByStepKey = (stepKey) => {
      if (stepKey === 'sound') return soundStep;
      if (stepKey === 'spelling') return spellingStep;
      if (stepKey === 'sentence') return sentenceStep;
      return null;
    };

    const renderHeroFlagButton = (locale = getHintUiLocale()) => {
      if (!heroFlagBtn || !heroFlagImgEl) return;
      const currentLocale = normalizeHintLocale(locale) || getHintUiLocale();
      const currentMeta = getLocaleMeta(currentLocale);
      const nextLocaleCode = getNextLocaleCode(currentLocale);
      const nextMeta = getLocaleMeta(nextLocaleCode);
      const toggleLabel = `Switch language to ${nextMeta.label}`;
      heroFlagImgEl.setAttribute('src', currentMeta.flag);
      heroFlagImgEl.setAttribute('alt', currentMeta.alt);
      heroFlagBtn.setAttribute('aria-label', toggleLabel);
      heroFlagBtn.setAttribute('title', toggleLabel);
    };

    const toggleHintLocaleFromFlag = () => {
      const baseLocale = getBaseHintLocale();
      const currentLocale = getHintUiLocale(baseLocale);
      const nextLocale = getNextLocaleCode(currentLocale);
      hintLocaleOverride = nextLocale === baseLocale ? '' : nextLocale;
      const uiLocale = getHintUiLocale(baseLocale);
      activeHintLocale = uiLocale;
      renderHeroFlagButton(uiLocale);
      if (showSummary && summaryState) {
        summaryState = localizeExistingSummaryState(summaryState, uiLocale);
      }
      renderStep();
      clearHeroNarrationTimer();
      stopHeroNarration().catch(() => {});
    };

    const applyHeroSource = (source, options = {}) => {
      if (!heroStepTitleEl || !heroHintEl) return;
      if (heroHintEl.dataset) {
        delete heroHintEl.dataset.narrationToken;
      }
      const locale = normalizeHintLocale(options.locale) || activeHintLocale || getHintUiLocale();
      heroStepTitleEl.textContent = getLocalizedStepTitle(source, locale);
      // Display fixed narration text in the visible bubble — also used for TTS
      const speakCopy = getSpeakCopyBundle(locale);
      const heroText = (speakCopy && speakCopy.heroNarration) || "Let's keep practicing!";
      if (heroHintDisplayEl) {
        const textEl = heroHintDisplayEl.querySelector('#speak-hero-hint-text');
        if (textEl) textEl.textContent = heroText;
        else heroHintDisplayEl.textContent = heroText;
        heroHintDisplayEl.hidden = false;
      }
      // heroHintEl (hidden) carries the same text for TTS playback
      if (heroHintEl) heroHintEl.textContent = heroText;
      const lines = extractHeroNarrationLines(heroText);
      const restLineText = String(lines[0] && lines[0].text ? lines[0].text : '').trim();
      if (lines.length > 1) {
        const maxHeight = measureHeroHintMaxHeight(lines);
        heroHintEl.style.minHeight = maxHeight > 0 ? `${maxHeight}px` : '';
      } else {
        heroHintEl.style.minHeight = '';
      }
    };

    const lockHeroCardHeight = () => {
      if (!heroCardEl || !heroStepTitleEl || !heroHintEl || !heroHintDisplayEl) return;
      const sources = [soundStep, spellingStep, sentenceStep].filter(Boolean);
      if (!sources.length) return;

      const prevHidden = heroCardEl.hidden;
      const prevVisibility = heroCardEl.style.visibility;
      const prevPointerEvents = heroCardEl.style.pointerEvents;
      const prevTitle = heroStepTitleEl.textContent;
      const prevHint = heroHintEl.textContent;
      const prevHintHidden = heroHintEl.hidden;
      const prevHintMinHeight = heroHintEl.style.minHeight;
      const prevBubbleMinHeight = heroHintDisplayEl.style.minHeight;

      heroCardEl.hidden = false;
      heroCardEl.style.visibility = 'hidden';
      heroCardEl.style.pointerEvents = 'none';
      heroHintDisplayEl.style.minHeight = '';

      let maxBubbleHeight = 0;
      sources.forEach((source) => {
        applyHeroSource(source);
        const nextHeight = Math.ceil(
          Math.max(heroHintDisplayEl.scrollHeight || 0, heroHintDisplayEl.getBoundingClientRect().height || 0)
        );
        if (nextHeight > maxBubbleHeight) {
          maxBubbleHeight = nextHeight;
        }
      });

      heroStepTitleEl.textContent = prevTitle;
      heroHintEl.textContent = prevHint;
      heroHintEl.hidden = prevHintHidden;
      heroHintEl.style.minHeight = prevHintMinHeight;
      heroCardEl.hidden = prevHidden;
      heroCardEl.style.visibility = prevVisibility;
      heroCardEl.style.pointerEvents = prevPointerEvents;

      if (maxBubbleHeight > 0) {
        heroCardLockedHeight = maxBubbleHeight;
        heroHintDisplayEl.style.minHeight = `${heroCardLockedHeight}px`;
      } else {
        heroHintDisplayEl.style.minHeight = prevBubbleMinHeight;
      }
    };

    const applySessionData = (nextSelection = getSelection()) => {
      const { session } = resolveSelection(nextSelection);
      if (!session || !session.speak) return;
      speakSheetController.syncFromStorage();
      speakSheetExpanded = speakSheetController.state.expanded;
      if (speakSheetExpanded) {
        const persistedSpeakOffset = Number(speakSheetController.state.offset) || 0;
        const fallbackHomeOffset = readStoredPositiveInt(HOME_SHEET_OFFSET_KEY);
        speakSheetExpandedOffset =
          persistedSpeakOffset > 0 ? persistedSpeakOffset : fallbackHomeOffset;
      }
      heroFirstRenderAt = Date.now();
      currentSessionId = session.id;
      currentSessionData = session;
      const challenge = window.r34lp0w3r?.dailyPracticeChallenge;
      activeDailyPractice = isDailyChallengeEnabled() && challenge?.sessionId === session.id
        ? challenge : null;
      dailyPracticeVoiceAttempted = false;
      dailyPracticeLatestMatch = null;
      dailyPracticeNeedsReset = false;
      if (reviewBackBtn) reviewBackBtn.hidden = Boolean(activeDailyPractice);
      reviewInitialSessionPercent = returnToReview ? getSessionPercent() : null;
      sessionTitle = getLocalizedSessionTitle(session, getHintUiLocale(getBaseHintLocale()));
      if (sessionTitleEl) sessionTitleEl.textContent = sessionTitle;
      if (headerTitleEl) headerTitleEl.textContent = sessionTitle;
      focusKey = session.focus || (session.speak && session.speak.focus) || '';
      hintLocaleOverride = '';
      activeHintLocale = getHintUiLocale(getBaseHintLocale());
      soundStep = session.speak.sound;
      spellingStep = session.speak.spelling;
      sentenceStep = session.speak.sentence;
      const startStep = activeDailyPractice ? 'spelling' :
        window.r34lp0w3r && window.r34lp0w3r.speakStartStep !== undefined
          ? window.r34lp0w3r.speakStartStep
          : null;
      const startWord = activeDailyPractice ? activeDailyPractice.word :
        window.r34lp0w3r && window.r34lp0w3r.speakStartWord !== undefined
          ? window.r34lp0w3r.speakStartWord
          : null;
      const spellingWords =
        spellingStep && Array.isArray(spellingStep.words) ? spellingStep.words : [];
      const matchedWord = resolveStartWord(startWord, spellingWords);
      if (activeDailyPractice && !matchedWord) activeDailyPractice = null;
      selectedWord = matchedWord || (spellingWords.length ? spellingWords[0] : '');
      stepIndex = startStep !== null ? resolveStartStepIndex(startStep) : 0;
      lastHeroNarratedStepKey = '';
      showSummary = false;
      summaryState = null;
      lastSummaryAudioCue = '';
      progressUpdatedThisRun = false;
      stopHeroNarration().catch(() => {});
      resetStepState();
      syncSpellingStateFromStore(selectedWord);
      syncSentenceStateFromStore();
      if (window.r34lp0w3r) {
        window.r34lp0w3r.speakStartStep = null;
        window.r34lp0w3r.speakStartWord = null;
      }
      lockHeroCardHeight();
      probeSentenceImageAvailability(session.id).then((exists) => {
        const safeSessionId = String(session.id || '').trim();
        if (String(currentSessionId || '').trim() !== safeSessionId) return;
        if (showSummary || getStepKey() !== 'sentence' || !stepRoot) return;
        const sentenceIllustrationHost = stepRoot.querySelector('#speak-sentence-illustration');
        if (!sentenceIllustrationHost) return;
        if (exists) {
          const cachedSentenceImageSrc = getCachedSentenceImageSrc(safeSessionId);
          if (cachedSentenceImageSrc) {
            sentenceIllustrationHost.classList.remove('is-loading');
            sentenceIllustrationHost.dataset.state = 'loaded';
            sentenceIllustrationHost.innerHTML = `<img class="speak-sentence-illustration-img" src="${escapeHtml(cachedSentenceImageSrc)}" alt="${escapeHtml(sentenceStep && sentenceStep.sentence ? sentenceStep.sentence : 'Sentence illustration')}">`;
            sentenceIllustrationHost.hidden = false;
          }
        } else {
          sentenceIllustrationHost.classList.remove('is-loading');
          sentenceIllustrationHost.dataset.state = 'missing';
          sentenceIllustrationHost.hidden = true;
          sentenceIllustrationHost.innerHTML = '';
        }
        requestAnimationFrame(() => {
          syncSentenceIllustrationLayout();
          updateSwipeStageHeight();
          speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
          applySpeakSheetState({ animate: false, force: true });
        });
      });
      renderStep();
    };

    const renderSoundStep = () => {
      const locale = activeHintLocale || getHintUiLocale();
      const score = getScoreForStep('sound', locale);
      const hasRecording = Boolean(stepState.sound.recordingUrl);
      const recordingError = stepState.sound.recordingError || '';
      const transcribing = isTranscribingStep('sound');
      const percent = transcribing ? '' : score && hasRecording ? score.percent : '';
      const tone = transcribing ? 'hint' : score && hasRecording ? score.tone : 'hint';
      const voiceTone = !transcribing && score && hasRecording ? tone : '';
      const label = transcribing
        ? getSpeakUiText('transcribing', locale, 'Transcribing...')
        : recordingError
        ? recordingError
        : score && hasRecording
        ? score.label
        : getSpeakUiText('practiceSound', locale, 'Practice the sound');
      const displayText = getSoundDisplayText();
      const translationText = getSoundTranslationText(locale);

      const stepTitle = getLocalizedStepTitle(soundStep, locale) || getSpeakUiText('stepTitleSound', locale, 'Listen carefully and Say');
      const stepSubtitle = resolveHeroHintText(soundStep, locale);
      return `
        <div class="speak-step speak-step-sound">
          <div class="speak-step-scroll-body">
          <p class="speak-step-heading">${stepTitle}</p>
          <div class="speak-phonetic">
            <span class="speak-phonetic-text" id="speak-phonetic-text">
              ${renderExpectedInlineHtml(displayText, soundStep && soundStep.expected ? soundStep.expected : '', focusKey, false)}
            </span>
            ${translationText ? `<span class="speak-inline-translation">(${escapeHtml(translationText)})</span>` : ''}
          </div>
          ${stepSubtitle ? `<p class="speak-step-subtitle">${stepSubtitle}</p>` : ''}
          <div class="speak-step-main">
            <div class="speak-avatar-stage speak-avatar-stage-video">
              <div class="speak-video-wrap">
                <video
                  id="speak-session-video"
                  class="speak-session-video"
                  src="${resolveSessionVideoPath(currentSessionData)}"
                  poster="${resolveSessionPosterPath(currentSessionData)}"
                  playsinline
                ></video>
              </div>
              <button class="speak-video-play-btn" id="speak-video-play" type="button" aria-label="Play">
                <ion-icon name="play-circle-outline"></ion-icon>
              </button>
              <button class="speak-video-fullscreen-btn" id="speak-video-fullscreen" type="button" aria-label="Fullscreen">
                <ion-icon name="expand-outline"></ion-icon>
              </button>
            </div>
          </div>
          </div>

          ${renderBottomPanel('sound', {
            hasVoiceRecording: hasRecording,
            voiceTone,
            scoreHtml: renderMatchResultCard({
              locale,
              tone,
              hasScore: Boolean(score && hasRecording) && !transcribing && !recordingError,
              percent,
              label
            })
          })}
        </div>
      `;
    };

    const renderSpellingStep = () => {
      const locale = activeHintLocale || getHintUiLocale();
      const stored = getStoredWordResult(currentSessionId, selectedWord);
      const recordingError = stepState.spelling.recordingError || '';
      const hasScore = !recordingError && stored && typeof stored.percent === 'number' &&
        (!activeDailyPractice || dailyPracticeVoiceAttempted);
      const transcribing = isTranscribingStep('spelling');
      const hasRecording = Boolean(stepState.spelling.recordingUrl);
      const percent = transcribing ? null : hasScore ? stored.percent : null;
      const tone = transcribing ? 'hint' : hasScore ? getScoreTone(percent, locale) : 'hint';
      const voiceTone = !transcribing && hasRecording && hasScore ? tone : '';
      const label = transcribing
        ? getSpeakUiText('transcribing', locale, 'Transcribing...')
        : recordingError
        ? recordingError
        : hasScore
        ? getScoreLabel(percent, locale, `spelling:${selectedWord}:${percent}`)
        : getSpeakUiText('practiceWords', locale, 'Practice the words');

      const words = spellingStep.words
        .map((word, index) => {
          if (activeDailyPractice && word !== selectedWord) return '';
          const result = getStoredWordResult(currentSessionId, word);
          const wordTone = activeDailyPractice && !dailyPracticeVoiceAttempted ? '' :
            result && typeof result.percent === 'number' ? getScoreTone(result.percent, locale) : '';
          const toneClass = wordTone ? `speak-word-tone-${wordTone}` : '';
          const toneIcon = wordTone === 'good' ? '<span class="speak-word-icon">✓</span>'
            : wordTone === 'bad' ? '<span class="speak-word-icon">✕</span>'
            : wordTone === 'okay' ? '<span class="speak-word-icon">!</span>'
            : '';
          const translation = getSpellingWordTranslation(index, locale);
          return `
            <button class="speak-word ${toneClass} ${word === selectedWord ? 'is-active' : ''}" data-word="${word}" type="button">
              <span class="speak-word-copy">
                <span class="speak-word-text">${highlightLetter(word, focusKey)}</span>
                ${translation ? `<span class="speak-word-translation">${escapeHtml(translation)}</span>` : ''}
              </span>
              ${toneIcon}
            </button>
          `;
        })
        .join('');

      const spellingContentTitle = getLocalizedStepTitle(spellingStep, locale);
      const spellingFallback = getSpeakUiText('stepTitleSpelling', locale, 'Say the sound in words');
      const spellingSubtitle = getSpeakUiText(
        'stepSubtitleSpelling',
        locale,
        'Listen and repeat each word'
      );
      const stepTitle = activeDailyPractice
        ? (locale === 'es' ? 'Reto de hoy: di la palabra' : "Today's challenge: say the word")
        : spellingFallback || spellingContentTitle;
      const stepSubtitle = activeDailyPractice
        ? (locale === 'es' ? 'Escúchala y después graba tu voz.' : 'Listen to it, then record your voice.')
        : spellingSubtitle;
      return `
        <div class="speak-step speak-step-spelling">
          ${activeDailyPractice ? `<div class="daily-practice-voice-kicker">${locale === 'es' ? 'Paso 2 de 2 · Pronuncia' : 'Step 2 of 2 · Speak'}</div>` : ''}
          <p class="speak-step-heading">${stepTitle}</p>
          <p class="speak-step-subtitle">${stepSubtitle}</p>
          <div class="speak-step-main">
            <div class="speak-word-grid speak-word-grid--single">${words}</div>
          </div>

          ${renderBottomPanel('spelling', {
            hasVoiceRecording: hasRecording,
            voiceTone,
            scoreHtml: renderMatchResultCard({
              locale,
              tone,
              hasScore: hasScore && !transcribing,
              percent,
              label
            })
          })}
          ${activeDailyPractice ? `<div class="daily-practice-voice-footer">
            <p>${dailyPracticeVoiceAttempted
              ? `<strong>${locale === 'es' ? 'Reto completado' : 'Challenge complete'}</strong><span>${locale === 'es' ? 'Escucha' : 'Listening'} ${activeDailyPractice.firstTry}/${activeDailyPractice.rounds} · ${locale === 'es' ? 'Coincidencia' : 'Match'} ${Math.round(dailyPracticeLatestMatch)}%. ${locale === 'es' ? 'Puedes repetir para mejorar.' : 'You can try again to improve.'}</span>`
              : (locale === 'es' ? 'Pulsa el micrófono para decir la palabra.' : 'Tap the microphone to say the word.')}</p>
            <button type="button" data-daily-practice-return>${dailyPracticeVoiceAttempted
              ? (locale === 'es' ? 'Terminar reto' : 'Finish challenge')
              : (locale === 'es' ? 'Volver a Entrenar' : 'Back to Training')}</button>
          </div>` : ''}
        </div>
      `;
    };

    const renderSentenceStep = () => {
      const locale = activeHintLocale || getHintUiLocale();
      const score = getScoreForStep('sentence', locale);
      const hasScore = score && typeof score.percent === 'number';
      const transcribing = isTranscribingStep('sentence');
      const hasRecordingUrl = Boolean(stepState.sentence.recordingUrl);
      const recordingError = stepState.sentence.recordingError || '';
      const percent = transcribing ? '' : hasScore ? score.percent : '';
      const tone = transcribing ? 'hint' : hasScore ? score.tone : 'hint';
      const voiceTone = !transcribing && hasRecordingUrl && hasScore ? tone : '';
      const label = transcribing
        ? getSpeakUiText('transcribing', locale, 'Transcribing...')
        : recordingError
        ? recordingError
        : hasScore
        ? score.label
        : getSpeakUiText('practicePhrase', locale, 'Practice the phrase');
      const sentenceContentTitle = getLocalizedStepTitle(sentenceStep, locale);
      const sentenceFallback = getSpeakUiText('stepTitleSentence', locale, 'Say a whole sentence');
      const sentenceTranslation = getSentenceTranslationText(locale);
      const sentenceImageSrc = getCachedSentenceImageSrc();
      const sentenceImageState = getSentenceImageAvailability();
      const showSentenceImageSlot = sentenceImageState !== 'missing';
      const sentenceImageLoading = showSentenceImageSlot && !sentenceImageSrc;
      const stepTitle = sentenceFallback;
      return `
        <div class="speak-step speak-step-sentence">
          <p class="speak-step-heading">${stepTitle}</p>
          ${sentenceContentTitle ? `<p class="speak-step-subtitle">${sentenceContentTitle}</p>` : ''}
          <div class="speak-step-main">
            <div class="speak-sentence-illustration${sentenceImageLoading ? ' is-loading' : ''}" id="speak-sentence-illustration" data-state="${sentenceImageLoading ? 'loading' : sentenceImageSrc ? 'loaded' : 'missing'}"${showSentenceImageSlot ? '' : ' hidden'}>
              ${sentenceImageSrc ? `<img class="speak-sentence-illustration-img" src="${escapeHtml(sentenceImageSrc)}" alt="${escapeHtml(sentenceStep && sentenceStep.sentence ? sentenceStep.sentence : 'Sentence illustration')}">` : ''}
              ${sentenceImageLoading ? '<span class="speak-sentence-illustration-placeholder" aria-hidden="true"></span>' : ''}
            </div>
            <button class="speak-sentence is-active" id="speak-play-sentence" type="button">
              <span class="speak-sentence-main" id="speak-sentence-text">${highlightSentence(sentenceStep.sentence, focusKey)}</span>
              ${sentenceTranslation ? `<span class="speak-sentence-translation">${escapeHtml(sentenceTranslation)}</span>` : ''}
            </button>
          </div>

          ${renderBottomPanel('sentence', {
            hasVoiceRecording: hasRecordingUrl,
            voiceTone,
            scoreHtml: renderMatchResultCard({
              locale,
              tone,
              hasScore: hasScore && !transcribing && !recordingError,
              percent,
              label
            })
          })}
        </div>
      `;
    };

    const buildSummaryConfettiHtml = (count = 34) => {
      const palette = ['#22c55e', '#3b82f6', '#f59e0b', '#fb7185', '#a855f7', '#0ea5e9', '#14b8a6'];
      return Array.from({ length: count }, (_, index) => {
        const left = 3 + Math.random() * 94;
        const drift = -54 + Math.random() * 108;
        const delay = Math.random() * 380;
        const duration = 720 + Math.random() * 720;
        const size = 6 + Math.random() * 7;
        const angleStart = -34 + Math.random() * 68;
        const angleEnd = angleStart + (-180 + Math.random() * 360);
        const color = palette[index % palette.length];
        return `<span class="summary-confetti-piece" style="--left:${left.toFixed(
          2
        )}%;--dx:${drift.toFixed(1)}px;--delay:${delay.toFixed(0)}ms;--dur:${duration.toFixed(
          0
        )}ms;--size:${size.toFixed(1)}px;--rot0:${angleStart.toFixed(1)}deg;--rot1:${angleEnd.toFixed(
          1
        )}deg;--h:${color};"></span>`;
      }).join('');
    };

    const renderSummaryStep = () => {
      const locale = activeHintLocale || getHintUiLocale();
      const summary = summaryState || rollSummaryOutcome(locale);
      summaryState = summary;
      playSummaryToneSound(summary);
      const percent = summary.percent;
      const tone = summary.tone;
      const showPercentages = areSpeakSessionPercentagesVisible();
      const words = spellingStep && Array.isArray(spellingStep.words) ? spellingStep.words : [];
      const sessionWordScores = getSessionWordScores(currentSessionId) || {};
      const wordsPercent = getWordsPhasePercent();
      const wordsHasScore = words.some((word) => {
        const stored = sessionWordScores[word];
        return stored && typeof stored.percent === 'number';
      });
      const wordsTone = getScoreTone(wordsPercent, locale);
      const wordsLabel = wordsHasScore
        ? getScoreLabel(wordsPercent, locale, `summary-words:${currentSessionId}:${wordsPercent}`)
        : getSpeakUiText('practiceWords', locale, 'Practice the words');

      const phraseStored = getStoredPhraseResult(currentSessionId);
      const phrasePercent = getPhrasePhasePercent();
      const phraseHasScore = Boolean(
        phraseStored && typeof phraseStored.percent === 'number'
      );
      const phraseTone = getScoreTone(phrasePercent, locale);
      const phraseLabel = phraseHasScore
        ? getScoreLabel(phrasePercent, locale, `summary-phrase:${currentSessionId}:${phrasePercent}`)
        : getSpeakUiText('practicePhrase', locale, 'Practice the phrase');

      const wordsPhaseTitle = getSpeakUiText(
        'summaryPhaseWords',
        locale,
        locale === 'es' ? 'Fase de palabras' : 'Words phase'
      );
      const phrasePhaseTitle = getSpeakUiText(
        'summaryPhasePhrase',
        locale,
        locale === 'es' ? 'Fase de frase' : 'Phrase phase'
      );
      const hasReward =
        typeof summary.rewardQty === 'number' &&
        summary.rewardQty > 0 &&
        typeof summary.rewardLabel === 'string' &&
        summary.rewardLabel.trim();
      const badgeUnlockedTemplate = getSpeakUiText(
        'summaryBadgeUnlocked',
        locale,
        'Badge unlocked: {route}'
      );
      const badgeLabel =
        summary.awardedBadge && summary.awardedBadge.routeTitle
          ? badgeUnlockedTemplate.replace(/\{route\}/g, summary.awardedBadge.routeTitle)
          : '';
      const summaryHeadline = getSummaryHeadline(tone, locale);
      const summarySubline = getSummarySubline(tone, sessionTitle, locale);
      const showConfetti = tone === 'good';
      const mascotToneClass = showConfetti ? 'mascot-confetti' : '';
      const summaryPercentMarkup = showPercentages ? `${percent}%` : '--';
      const confettiMarkup = showConfetti ? buildSummaryConfettiHtml(40) : '';
      const continueLabel = getSpeakUiText('summaryContinue', locale, 'Continue');
      const resultBannerText = getSpeakUiText('resultBanner', locale, 'Result');
      const scoreLabel = getSpeakUiText(
        'summaryScoreLabel',
        locale,
        locale === 'es' ? 'Puntuación final' : 'Final score'
      );
      const tonePillText = getSummaryPillText(tone, locale);
      const hintBaseText = getSummaryHintText(tone, locale);
      const rewardInlineText = hasReward ? `+${summary.rewardQty} ${summary.rewardLabel}` : '';
      const perfIcon = hasReward ? String(summary.rewardIcon || 'trophy') : getResultToneIcon(tone);
      return `
        <div class="speak-step speak-step-summary">
          <div class="speak-step-summary-body">
          <div class="summary-stage ${showConfetti ? 'is-tone-good' : ''}">
            ${showConfetti ? `<div class="summary-confetti" aria-hidden="true">${confettiMarkup}</div>` : ''}
            <div class="summary-result-label summary-result-label--floating">${resultBannerText}</div>
            <div class="summary-panel summary-panel-${tone}">
              <div class="summary-panel-inner">
                <div class="mascot-cat mascot-large ${mascotToneClass}"></div>
                <div class="summary-title">${escapeHtml(summaryHeadline)}</div>
                <div class="summary-subtitle">${escapeHtml(summarySubline)}</div>
                <div class="summary-phase-cards">
                  <div class="speak-step-bottom summary-phase-card-wrap">
                    <div class="summary-phase-card-head">
                      <span class="summary-phase-title">${escapeHtml(wordsPhaseTitle)}</span>
                    </div>
                    ${renderMatchResultCard({
                      locale,
                      tone: wordsTone,
                      hasScore: wordsHasScore,
                      percent: wordsPercent,
                      label: wordsLabel
                    })}
                  </div>
                  <div class="speak-step-bottom summary-phase-card-wrap">
                    <div class="summary-phase-card-head">
                      <span class="summary-phase-title">${escapeHtml(phrasePhaseTitle)}</span>
                    </div>
                    ${renderMatchResultCard({
                      locale,
                      tone: phraseTone,
                      hasScore: phraseHasScore,
                      percent: phrasePercent,
                      label: phraseLabel
                    })}
                  </div>
                </div>
                <div class="summary-performance-card summary-performance-card-${tone}">
                  <div class="summary-performance-icon-wrap">
                    <div class="summary-performance-icon">
                      <ion-icon name="${escapeHtml(perfIcon)}"></ion-icon>
                    </div>
                  </div>
                  <div class="summary-performance-copy">
                    <div class="summary-performance-label">${escapeHtml(scoreLabel)}</div>
                    <div class="summary-performance-score-row">
                      <span class="summary-performance-percent">${escapeHtml(summaryPercentMarkup)}</span>
                      <span class="summary-performance-pill summary-performance-pill-${tone}">${escapeHtml(tonePillText)}</span>
                    </div>
                    <div class="summary-performance-note">
                      ${escapeHtml(hintBaseText)}
                      ${rewardInlineText ? `<span class="summary-performance-reward-inline">${escapeHtml(rewardInlineText)}</span>` : ''}
                    </div>
                  </div>
                </div>
                ${badgeLabel ? `<div class="summary-badge-earned">${badgeLabel}</div>` : ''}
                <button class="speak-next-btn speak-next-btn--summary" id="speak-next-step" type="button">${continueLabel}</button>
              </div>
            </div>
          </div>
          </div>
        </div>
      `;
    };

    const renderStepMarkup = (key) => {
      if (key === 'sound') return renderSoundStep();
      if (key === 'spelling') return renderSpellingStep();
      if (key === 'sentence') return renderSentenceStep();
      return '';
    };

    const updateHeroCard = (stepKey) => {
      if (!heroCardEl || !heroStepTitleEl || !heroHintEl) return;
      if (showSummary) {
        const restoreExpanded = speakSheetExpanded;
        speakSheetExpanded = false;
        applySpeakSheetState({ animate: false, force: true });
        speakSheetExpanded = restoreExpanded;
        heroCardEl.hidden = true;
        if (routeBannerEl) routeBannerEl.hidden = true;
        speakSheetSurface?.classList.add('has-summary');
        lastHeroNarratedStepKey = '';
        stopHeroNarration().catch(() => {});
        if (debugToggleBtn) {
          debugToggleBtn.hidden = true;
          debugToggleBtn.classList.remove('is-active');
          debugToggleBtn.setAttribute('aria-pressed', 'false');
        }
        return;
      }
      if (routeBannerEl) routeBannerEl.hidden = false;
      speakSheetSurface?.classList.remove('has-summary');
      heroCardEl.hidden = false;
      const uiLocale = getHintUiLocale(getBaseHintLocale());
      activeHintLocale = uiLocale;
      renderHeroFlagButton(uiLocale);
      const source = getHeroSourceByStepKey(stepKey);
      const debugEnabled = isSpeakDebugEnabled();
      if (debugToggleBtn) {
        debugToggleBtn.hidden = !debugEnabled;
        debugToggleBtn.classList.toggle('is-active', debugEnabled && debugPanelOpen);
        debugToggleBtn.setAttribute('aria-pressed', debugEnabled && debugPanelOpen ? 'true' : 'false');
      }
      applyHeroSource(source, { locale: uiLocale });
      sessionTitle = getLocalizedSessionTitle(currentSessionData, uiLocale);
      if (sessionTitleEl) sessionTitleEl.textContent = sessionTitle || '';
      if (headerTitleEl) headerTitleEl.textContent = sessionTitle || '';
      if (routeBannerEl) {
        const speakCopy = getSpeakCopyBundle(uiLocale);
        const bannerPrefix = `Step ${stepIndex + 1}/${stepOrder.length}`;
        routeBannerEl.textContent = bannerPrefix;
      }
      if (stepKey !== lastHeroNarratedStepKey) {
        lastHeroNarratedStepKey = stepKey;
      }
    };

    const sanitizeGhostMarkup = (markup) => {
      if (!markup) return '';
      const container = document.createElement('div');
      container.innerHTML = markup;
      container.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      return container.innerHTML;
    };

    const resetSwipeStageHeight = () => {
      if (swipeStage) {
        swipeStage.style.minHeight = '';
      }
    };

    const updateSwipeStageHeight = () => {
      if (!swipeStage) return;
      const activeHeight = stepRoot
        ? Math.max(stepRoot.scrollHeight || 0, stepRoot.getBoundingClientRect().height || 0)
        : 0;
      const ghostContent = ghostRoot ? ghostRoot.firstElementChild : null;
      const ghostTarget = ghostContent || ghostRoot;
      const ghostHeight = ghostTarget
        ? Math.max(ghostTarget.scrollHeight || 0, ghostTarget.getBoundingClientRect().height || 0)
        : 0;
      const target = Math.max(activeHeight, ghostHeight);
      if (target) {
        swipeStage.style.minHeight = `${Math.ceil(target)}px`;
      }
    };

    const getSpeakSheetEl = () => this.querySelector('.speak-sheet');
    const getSpeakSheetHandleEl = () => this.querySelector('#speak-sheet-handle');
    const getSpeakShellEl = () => this.querySelector('.speak-shell');

    const getSpeakSheetTopInset = () => {
      if (document.body.classList.contains('app-titlebar-enabled')) return 0;
      const shellEl = getSpeakShellEl();
      if (!shellEl) return 0;
      const paddingTop = Number.parseFloat(window.getComputedStyle(shellEl).paddingTop || '0');
      return Number.isFinite(paddingTop) ? Math.max(0, Math.round(paddingTop)) : 0;
    };

    const speakSheetController = createSheetController({
      expandedKey: SPEAK_SHEET_EXPANDED_KEY,
      offsetKey: SPEAK_SHEET_OFFSET_KEY,
      getSheetEl: () => getSpeakSheetEl(),
      getHandleEl: () => getSpeakSheetHandleEl(),
      getShellEl: () => getSpeakShellEl(),
      getTopInset: () => getSpeakSheetTopInset(),
      getExpandedLabel: () => 'Collapse practice card',
      getCollapsedLabel: () => 'Expand practice card',
      canInteract: () => !(showSummary || isRecording || isTranscribing)
    });

    const syncSpeakSheetVarsFromController = () => {
      speakSheetExpanded = speakSheetController.state.expanded;
      speakSheetExpandedOffset = speakSheetController.state.offset;
      speakSheetTranslateY = speakSheetController.state.translateY;
      speakSheetDragging = speakSheetController.state.dragging;
      speakSheetLastPointerUpTs = speakSheetController.state.lastPointerUpTs;
    };

    const measureSpeakSheetExpandedOffset = () => {
      speakSheetController.state.expanded = speakSheetExpanded;
      speakSheetController.state.offset = speakSheetExpandedOffset;
      speakSheetController.state.translateY = speakSheetTranslateY;
      const offset = speakSheetController.measureOffset();
      syncSpeakSheetVarsFromController();
      return offset;
    };

    const applySpeakSheetState = (options = {}) => {
      speakSheetController.state.expanded = speakSheetExpanded;
      speakSheetController.state.offset = speakSheetExpandedOffset;
      speakSheetController.state.translateY = speakSheetTranslateY;
      speakSheetController.state.dragging = speakSheetDragging;
      speakSheetController.applyState(options);
      syncSpeakSheetVarsFromController();
    };

    const persistCurrentSpeakSheetOffset = () => {
      if (!speakSheetExpanded || speakSheetExpandedOffset <= 0) return;
      persistSheetState(
        SPEAK_SHEET_EXPANDED_KEY,
        SPEAK_SHEET_OFFSET_KEY,
        true,
        speakSheetExpandedOffset
      );
    };

    const setSpeakSheetExpanded = (nextExpanded, options = {}) => {
      const expanded = Boolean(nextExpanded);
      if (speakSheetExpanded === expanded && !options.force) {
        applySpeakSheetState(options);
        return;
      }
      speakSheetExpanded = expanded;
      speakSheetController.state.expanded = speakSheetExpanded;
      speakSheetController.state.offset = speakSheetExpandedOffset;
      speakSheetController.setExpanded(expanded, options);
      syncSpeakSheetVarsFromController();
      applySpeakSheetState(options);
    };

    const toggleSpeakSheet = (options = {}) => {
      setSpeakSheetExpanded(!speakSheetExpanded, options);
    };

    const startSpeakSheetDrag = (event) => {
      speakSheetController.state.expanded = speakSheetExpanded;
      speakSheetController.state.offset = speakSheetExpandedOffset;
      speakSheetController.startDrag(event);
      syncSpeakSheetVarsFromController();
    };

    const moveSpeakSheetDrag = (event) => {
      speakSheetController.moveDrag(event);
      syncSpeakSheetVarsFromController();
    };

    const finishSpeakSheetDrag = (event) => {
      speakSheetController.finishDrag(event);
      syncSpeakSheetVarsFromController();
      applySpeakSheetState({ animate: true });
    };

    const cancelSpeakSheetDrag = () => {
      speakSheetController.cancelDrag();
      syncSpeakSheetVarsFromController();
      applySpeakSheetState({ animate: true, force: true });
    };

    const renderStep = () => {
      const key = getStepKey();
      if (swipeStage) {
        swipeStage.classList.remove('is-swiping');
        swipeStage.style.minHeight = '';
      }
      if (ghostRoot) {
        ghostRoot.innerHTML = '';
        ghostRoot.style.opacity = '0';
        ghostRoot.style.transform = '';
        ghostRoot.style.transition = '';
      }
      if (stepRoot) {
        stepRoot.style.transition = '';
      }
      updateHeroCard(key);
      if (!stepRoot) return;
      if (showSummary) {
        stepRoot.innerHTML = renderSummaryStep();
        if (compactHeadingEl) compactHeadingEl.textContent = '';
      } else if (key === 'sound') {
        stepRoot.innerHTML = renderSoundStep();
        if (compactHeadingEl) {
          const h = stepRoot.querySelector('.speak-step-heading');
          compactHeadingEl.textContent = h ? h.textContent : '';
        }
      } else if (key === 'spelling') {
        stepRoot.innerHTML = renderSpellingStep();
        if (compactHeadingEl) compactHeadingEl.textContent = '';
      } else if (key === 'sentence') {
        stepRoot.innerHTML = renderSentenceStep();
        if (compactHeadingEl) compactHeadingEl.textContent = '';
      } else {
        stepRoot.innerHTML = renderSummaryStep();
        if (compactHeadingEl) compactHeadingEl.textContent = '';
      }
      stepRoot.style.transform = '';

      bindStepControls();
      speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
      applySpeakSheetState({ animate: false, force: true });
      persistCurrentSpeakSheetOffset();
    };

    const bindStepControls = () => {
      const playRefBtn = stepRoot.querySelector('#speak-play-ref');
      const playControlBtn = stepRoot.querySelector('#speak-play-control');
      const playWordBtn = stepRoot.querySelector('#speak-play-word');
      const playSentenceBtn = stepRoot.querySelector('#speak-play-sentence');
      const recordBtn = stepRoot.querySelector('#speak-record');
      const dailyReturnBtn = stepRoot.querySelector('[data-daily-practice-return]');
      const voiceBtn = stepRoot.querySelector('#speak-voice');
      const nextStepBtn = stepRoot.querySelector('#speak-next-step');
      const prevInlineBtn = stepRoot.querySelector('#speak-prev-inline');
      const nextInlineBtn = stepRoot.querySelector('#speak-next-inline');
      const debugPrevBtn = stepRoot.querySelector('#speak-debug-prev');
      const debugNextBtn = stepRoot.querySelector('#speak-debug-next');
      const wordButtons = Array.from(stepRoot.querySelectorAll('.speak-word'));
      dailyReturnBtn?.addEventListener('click', () => goBackToRoutes());
      const sessionVideoEl = stepRoot.querySelector('#speak-session-video');
      const sessionVideoPlayBtn = stepRoot.querySelector('#speak-video-play');
      const sessionVideoFsBtn = stepRoot.querySelector('#speak-video-fullscreen');
      if (sessionVideoEl) {
        const originalVideoSrc = sessionVideoEl.getAttribute('src') || '';
        const resetVideo = () => {
          sessionVideoEl.pause();
          sessionVideoEl.currentTime = 0;
          sessionVideoPlayBtn?.classList.remove('is-playing');
        };
        sessionVideoPlayBtn?.addEventListener('click', () => {
          if (sessionVideoEl.paused) {
            sessionVideoEl.play();
            sessionVideoPlayBtn.classList.add('is-playing');
          } else {
            resetVideo();
          }
        });
        sessionVideoEl.addEventListener('error', () => {
          resetVideo();
          sessionVideoEl.dataset.loadError = '1';
          if (sessionVideoPlayBtn) {
            sessionVideoPlayBtn.classList.remove('is-playing');
            sessionVideoPlayBtn.setAttribute('aria-label', 'Video unavailable');
            sessionVideoPlayBtn.disabled = true;
          }
          if (sessionVideoFsBtn) {
            sessionVideoFsBtn.disabled = true;
          }
          console.warn('[speak] session video failed to load or decode', {
            src: originalVideoSrc || sessionVideoEl.currentSrc || sessionVideoEl.src || '',
            sessionId: currentSessionData && currentSessionData.id ? currentSessionData.id : ''
          });
        });
        sessionVideoFsBtn?.addEventListener('click', () => {
          if (!document.fullscreenElement) {
            sessionVideoEl.requestFullscreen?.();
          } else {
            document.exitFullscreen?.();
          }
        });
        sessionVideoEl.addEventListener('fullscreenchange', () => {
          const icon = sessionVideoFsBtn?.querySelector('ion-icon');
          if (icon) {
            icon.setAttribute('name', document.fullscreenElement ? 'contract-outline' : 'expand-outline');
          }
        });
        sessionVideoEl.addEventListener('ended', resetVideo);
        sessionVideoEl.addEventListener('timeupdate', () => {
          if (
            sessionVideoEl.duration &&
            sessionVideoEl.currentTime >= sessionVideoEl.duration - 0.5
          ) {
            resetVideo();
          }
        });
      }

      phoneticTextEl = stepRoot.querySelector('#speak-phonetic-text');
      sentenceTextEl = stepRoot.querySelector('#speak-sentence-text');

      const sentenceIllustrationHost = stepRoot.querySelector('#speak-sentence-illustration');
      if (sentenceIllustrationHost) {
        sentenceImageRequestToken += 1;
        const requestToken = sentenceImageRequestToken;
        const availability = getSentenceImageAvailability();
        const cachedSentenceImageSrc = getCachedSentenceImageSrc();
        const hasRenderedSentenceImage = Boolean(sentenceIllustrationHost.querySelector('.speak-sentence-illustration-img'));
        if (cachedSentenceImageSrc && hasRenderedSentenceImage) {
          sentenceIllustrationHost.hidden = false;
        }

        const showLoadedSentenceImage = (img) => {
          if (requestToken !== sentenceImageRequestToken) return;
          const safeSessionId = String(currentSessionId || '').trim();
          if (safeSessionId) {
            sentenceImageSrcCache.set(safeSessionId, img.currentSrc || img.src || '');
          }
          sentenceIllustrationHost.innerHTML = '';
          sentenceIllustrationHost.appendChild(img);
          sentenceIllustrationHost.hidden = false;
          requestAnimationFrame(() => {
            syncSentenceIllustrationLayout();
            updateSwipeStageHeight();
            speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
            applySpeakSheetState({ animate: false, force: true });
          });
        };

        const tryLoadSentenceImage = (index) => {
          if (requestToken !== sentenceImageRequestToken) return;
          const candidates = resolveSentenceImageCandidates();
          if (!Array.isArray(candidates) || index >= candidates.length) {
            sentenceImageAvailabilityCache.set(String(currentSessionId || '').trim(), { status: 'missing', promise: null });
            sentenceIllustrationHost.hidden = true;
            sentenceIllustrationHost.dataset.state = 'missing';
            sentenceIllustrationHost.classList.remove('is-loading');
            sentenceIllustrationHost.innerHTML = '';
            return;
          }
          const src = candidates[index];
          const img = new Image();
          img.className = 'speak-sentence-illustration-img';
          img.alt = sentenceStep && sentenceStep.sentence ? sentenceStep.sentence : 'Sentence illustration';
          img.decoding = 'async';
          img.loading = 'eager';
          img.onload = () => showLoadedSentenceImage(img);
          img.onerror = () => tryLoadSentenceImage(index + 1);
          img.src = src;
        };

        if (!cachedSentenceImageSrc && availability !== 'missing') {
          sentenceIllustrationHost.hidden = false;
          sentenceIllustrationHost.dataset.state = 'loading';
          sentenceIllustrationHost.classList.add('is-loading');
        }
        if (!cachedSentenceImageSrc && availability === 'present') {
          tryLoadSentenceImage(0);
        }
        if (!cachedSentenceImageSrc && availability === 'loading') {
          probeSentenceImageAvailability().then((exists) => {
            if (requestToken !== sentenceImageRequestToken) return;
            if (exists) {
              const resolvedSrc = getCachedSentenceImageSrc();
              if (!resolvedSrc) return;
              const img = new Image();
              img.className = 'speak-sentence-illustration-img';
              img.alt = sentenceStep && sentenceStep.sentence ? sentenceStep.sentence : 'Sentence illustration';
              img.decoding = 'async';
              img.loading = 'eager';
              img.onload = () => showLoadedSentenceImage(img);
              img.onerror = () => {
                sentenceIllustrationHost.hidden = true;
                sentenceIllustrationHost.dataset.state = 'missing';
                sentenceIllustrationHost.classList.remove('is-loading');
                sentenceIllustrationHost.innerHTML = '';
              };
              img.src = resolvedSrc;
            } else {
              sentenceIllustrationHost.hidden = true;
              sentenceIllustrationHost.dataset.state = 'missing';
              sentenceIllustrationHost.classList.remove('is-loading');
              sentenceIllustrationHost.innerHTML = '';
            }
          });
        }
        requestAnimationFrame(() => {
          syncSentenceIllustrationLayout();
          updateSwipeStageHeight();
          speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
          applySpeakSheetState({ animate: false, force: true });
        });
      }

      playRefBtn?.addEventListener('click', () => {
        if (soundStep && soundStep.expected) {
          const phonetic =
            soundStep.phonetic && usesPhoneticDisplay(soundStep.phonetic, soundStep.expected)
              ? soundStep.phonetic
              : '';
          playReferenceAudio({
            text: soundStep.expected,
            targetEl: phoneticTextEl,
            phonetic,
            triggerBtn: playRefBtn,
            visualKind: 'sound'
          });
          return;
        }
        if (soundStep && soundStep.phonetic) {
          playReferenceAudio({
            text: soundStep.phonetic,
            triggerBtn: playRefBtn
          });
        }
      });

      playControlBtn?.addEventListener('click', () => {
        const playKind = String(playControlBtn.dataset.playKind || getStepKey());
        if (playKind === 'sound') {
          if (soundStep && soundStep.expected) {
            const phonetic =
              soundStep.phonetic && usesPhoneticDisplay(soundStep.phonetic, soundStep.expected)
                ? soundStep.phonetic
                : '';
            playReferenceAudio({
              text: soundStep.expected,
              targetEl: phoneticTextEl,
              phonetic,
              triggerBtn: playControlBtn,
              visualKind: 'sound'
            });
            return;
          }
          if (soundStep && soundStep.phonetic) {
            playReferenceAudio({
              text: soundStep.phonetic,
              triggerBtn: playControlBtn
            });
          }
          return;
        }
        if (playKind === 'spelling') {
          if (!selectedWord) return;
          playReferenceAudio({
            text: selectedWord,
            triggerBtn: playControlBtn,
            visualKind: 'spelling'
          });
          return;
        }
        if (playKind === 'sentence' && sentenceStep && sentenceStep.sentence) {
          playReferenceAudio({
            text: sentenceStep.sentence,
            triggerBtn: playControlBtn,
            visualKind: 'sentence'
          });
        }
      });

      playSentenceBtn?.addEventListener('click', () => {
        if (sentenceStep && sentenceStep.sentence) {
          playReferenceAudio({
            text: sentenceStep.sentence,
            triggerBtn: playSentenceBtn,
            visualKind: 'sentence'
          });
        }
      });

      playWordBtn?.addEventListener('click', () => {
        if (!selectedWord) return;
        playReferenceAudio({
          text: selectedWord,
          triggerBtn: playWordBtn,
          visualKind: 'spelling'
        });
      });

      recordBtn?.addEventListener('click', () => {
        if (nativeRecordingActive) {
          stopRecording();
          return;
        }
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          const delayMs = typeof window.getRecordingStopDelayMs === 'function' ? window.getRecordingStopDelayMs() : 1400;
          if (delayMs > 0) {
            if (pendingRecordingStopTimer) { clearTimeout(pendingRecordingStopTimer); }
            recordingStopPending = true;
            if (recordingWaveFrame) { cancelAnimationFrame(recordingWaveFrame); recordingWaveFrame = null; }
            recordingWaveValues = new Array(5).fill(0);
            applyRecordingWaveValues();
            updateRecordUi();
            pendingRecordingStopTimer = setTimeout(() => {
              pendingRecordingStopTimer = null;
              stopRecording();
            }, delayMs);
          } else {
            stopRecording();
          }
          return;
        }
        if (pendingRecordingStopTimer) { clearTimeout(pendingRecordingStopTimer); pendingRecordingStopTimer = null; }
        if (recordingStartPending || isTranscribing) return;
        recordingStartPending = true;
        Promise.resolve(startRecording())
          .catch(() => {})
          .finally(() => {
            recordingStartPending = false;
          });
      });

      voiceBtn?.addEventListener('click', () => {
        playRecording();
      });

      prevInlineBtn?.addEventListener('click', () => {
        prevStep();
      });

      nextInlineBtn?.addEventListener('click', () => {
        nextStep();
      });

      debugPrevBtn?.addEventListener('click', () => {
        prevStep();
      });

      debugNextBtn?.addEventListener('click', () => {
        nextStep();
      });

      nextStepBtn?.addEventListener('click', () => {
        nextStep();
      });

      wordButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const word = btn.dataset.word;
          if (!word) return;
          stopPlayback();
          stopAvatarPlayback();
          selectedWord = word;
          syncSpellingStateFromStore(word);
          const prevScrollEl = stepRoot.querySelector('.speak-step-main');
          const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;
          renderStep();
          const nextScrollEl = stepRoot.querySelector('.speak-step-main');
          if (nextScrollEl) nextScrollEl.scrollTop = prevScrollTop;
          const nextPlayWordBtn = stepRoot.querySelector('#speak-play-word');
          playReferenceAudio({
            text: selectedWord,
            triggerBtn: nextPlayWordBtn || null,
            visualKind: 'spelling'
          });
        });
      });

      const toneButtons = Array.from(stepRoot.querySelectorAll('.speak-debug-tone'));
      toneButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tone = btn.dataset.tone;
          if (!tone) return;
          const key = getStepKey();
          if (tone === 'reset') {
            if (key === 'spelling') {
              const word =
                selectedWord ||
                (spellingStep && Array.isArray(spellingStep.words) ? spellingStep.words[0] : '');
              if (word) {
                clearStoredWordResult(currentSessionId, word);
                syncSpellingStateFromStore(word);
              }
            } else if (key === 'sentence') {
              clearStoredPhraseResult(currentSessionId);
              syncSentenceStateFromStore();
            } else if (key === 'sound' && stepState.sound) {
              stepState.sound.percent = null;
              stepState.sound.transcript = '';
            }
            renderStep();
            return;
          }
          const toneMax = getToneMaxValues();
          const percent = toneMax[tone];
          if (typeof percent !== 'number') return;
          if (key === 'spelling') {
            const word =
              selectedWord ||
              (spellingStep && Array.isArray(spellingStep.words) ? spellingStep.words[0] : '');
            if (!word) return;
            setStoredWordResult(currentSessionId, word, {
              percent,
              transcript: stepState.spelling ? stepState.spelling.transcript : ''
            });
            syncSpellingStateFromStore(word);
          } else if (key === 'sentence') {
            setStoredPhraseResult(currentSessionId, {
              percent,
              transcript: stepState.sentence ? stepState.sentence.transcript : ''
            });
            syncSentenceStateFromStore();
          } else if (key === 'sound') {
            stepState.sound.percent = percent;
          }
          renderStep();
        });
      });

      updateRecordUi();
    };

    const resetSwipeState = () => {
      swipeActive = false;
      swipeDragging = false;
      swipeDirection = 0;
      swipeWidth = 0;
      swipeCurrentX = 0;
      swipeStartTime = 0;
    };

    const resolveSwipeWidth = () => {
      if (swipeStage) {
        const rect = swipeStage.getBoundingClientRect();
        if (rect && rect.width) return rect.width;
      }
      if (swipeSurface) {
        const rect = swipeSurface.getBoundingClientRect();
        if (rect && rect.width) return rect.width;
      }
      const fallback = window.innerWidth || document.documentElement.clientWidth || 0;
      return fallback || 1;
    };

    const getSwipeTargetKey = (direction) => {
      if (activeDailyPractice) return '';
      const nextIndex = stepIndex + direction;
      if (nextIndex < 0 || nextIndex >= stepOrder.length) return '';
      return stepOrder[nextIndex];
    };

    const prepareSwipeGhost = (direction) => {
      if (!ghostRoot) return false;
      const key = getSwipeTargetKey(direction);
      if (!key) return false;
      ghostRoot.innerHTML = sanitizeGhostMarkup(renderStepMarkup(key));
      ghostRoot.style.opacity = '1';
      updateSwipeStageHeight();
      return true;
    };

    const setSwipeTransition = (enabled) => {
      const value = enabled ? 'transform 240ms ease' : 'none';
      if (stepRoot) stepRoot.style.transition = value;
      if (ghostRoot) ghostRoot.style.transition = value;
    };

    const setSwipeTransforms = (dx) => {
      if (!stepRoot || !swipeWidth) return;
      stepRoot.style.transform = `translateX(${dx}px)`;
      if (ghostRoot && swipeDirection) {
        ghostRoot.style.transform = `translateX(${dx + swipeDirection * swipeWidth}px)`;
      }
    };

    const resetSwipeVisuals = () => {
      setSwipeTransition(false);
      if (stepRoot) {
        stepRoot.style.transform = '';
      }
      if (ghostRoot) {
        ghostRoot.style.transform = '';
        ghostRoot.style.opacity = '0';
        ghostRoot.innerHTML = '';
      }
      if (swipeStage) {
        swipeStage.classList.remove('is-swiping');
      }
      resetSwipeStageHeight();
    };

    const finalizeSwipe = (commit) => {
      if (swipeAnimating) return;
      swipeAnimating = true;
      const direction = swipeDirection;
      const width = swipeWidth || resolveSwipeWidth();
      const targetX = commit ? (direction === 1 ? -width : width) : 0;
      setSwipeTransition(true);
      requestAnimationFrame(() => {
        setSwipeTransforms(targetX);
      });

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        if (stepRoot) {
          stepRoot.removeEventListener('transitionend', onEnd);
        }
        swipeAnimating = false;
        if (commit) {
          if (direction === 1) {
            nextStep();
          } else {
            prevStep();
          }
        } else {
          resetSwipeVisuals();
        }
        resetSwipeState();
      };

      const onEnd = (event) => {
        if (event && event.propertyName !== 'transform') return;
        finish();
      };

      if (stepRoot) {
        stepRoot.addEventListener('transitionend', onEnd);
      }
      setTimeout(finish, 260);
    };

    const handleSwipeStart = (event) => {
      if (showSummary || swipeAnimating) return;
      if (!event.touches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const width = window.innerWidth || document.documentElement.clientWidth || 0;
      if (width && (touch.clientX <= SWIPE_EDGE_GUARD || touch.clientX >= width - SWIPE_EDGE_GUARD)) {
        return;
      }
      swipeStartX = touch.clientX;
      swipeStartY = touch.clientY;
      swipeStartTime = Date.now();
      swipeActive = true;
      swipeDragging = false;
      swipeDirection = 0;
      swipeCurrentX = 0;
      swipeWidth = resolveSwipeWidth();
      if (ghostRoot) {
        ghostRoot.innerHTML = '';
        ghostRoot.style.opacity = '0';
        ghostRoot.style.transform = '';
      }
    };

    const handleSwipeMove = (event) => {
      if (!swipeActive || showSummary || swipeAnimating) return;
      if (!event.touches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - swipeStartX;
      const dy = touch.clientY - swipeStartY;

      if (!swipeDragging) {
        if (Math.abs(dx) < SWIPE_DRAG_THRESHOLD && Math.abs(dy) < SWIPE_DRAG_THRESHOLD) {
          return;
        }
        if (Math.abs(dx) < Math.abs(dy) * SWIPE_VERTICAL_RATIO) {
          resetSwipeState();
          return;
        }
        const direction = dx < 0 ? 1 : -1;
        if (!getSwipeTargetKey(direction)) {
          resetSwipeState();
          return;
        }
        swipeDragging = true;
        swipeDirection = direction;
        if (!prepareSwipeGhost(direction)) {
          resetSwipeState();
          return;
        }
        if (swipeStage) {
          swipeStage.classList.add('is-swiping');
        }
        setSwipeTransition(false);
      }

      if (!swipeDragging) return;
      const width = swipeWidth || resolveSwipeWidth();
      let clamped = dx;
      if (clamped > width) clamped = width;
      if (clamped < -width) clamped = -width;
      swipeCurrentX = clamped;
      setSwipeTransforms(clamped);
      event.preventDefault();
    };

    const handleSwipeEnd = (event) => {
      if (!swipeActive) return;
      swipeActive = false;
      if (!swipeDragging) {
        resetSwipeState();
        return;
      }
      const touch = event.changedTouches && event.changedTouches[0];
      const dx = swipeCurrentX || (touch ? touch.clientX - swipeStartX : 0);
      const absDx = Math.abs(dx);
      const elapsed = Date.now() - swipeStartTime;
      const velocity = elapsed > 0 ? absDx / elapsed : 0;
      const width = swipeWidth || resolveSwipeWidth();
      const commit = absDx > width * SWIPE_COMMIT_RATIO || velocity > SWIPE_COMMIT_VELOCITY;
      finalizeSwipe(commit);
    };

    const handleSwipeCancel = () => {
      if (!swipeActive) return;
      swipeActive = false;
      if (swipeDragging) {
        finalizeSwipe(false);
        return;
      }
      resetSwipeState();
    };

    const nextStep = async () => {
      stopPlayback();
      stopAvatarPlayback();
      stopRecording();
      if (activeDailyPractice) {
        goBackToRoutes();
        return;
      }
      if (showSummary) {
        if (summaryContinuePending) return;
        summaryContinuePending = true;
        try {
          await window.maybeShowInterstitialAtBreak?.('training-summary-continue');
        } catch (error) {
          console.warn('[AdMob] No se pudo continuar tras el anuncio', error);
        } finally {
          summaryContinuePending = false;
        }
        const summaryBadgeId = pickFirstText(
          summaryState && summaryState.awardedBadge && summaryState.awardedBadge.id
        );
        if (goBackToReviewIfNeeded()) {
          showBadgePopupSoon(summaryBadgeId, 220);
          return;
        }
        const { route, module, session } = resolveSelection(getSelection());
        if (route && module && session) {
          setSelection({
            routeId: route.id,
            moduleId: module.id,
            sessionId: session.id
          });
        }
        clearPendingHomeReturnRevealTarget();
        showSummary = false;
        summaryState = null;
        lastSummaryAudioCue = '';
        try {
          localStorage.setItem('appv5:active-tab', 'home');
        } catch (err) {
          // no-op
        }
        if (typeof window.flushSpeakSync === 'function') {
          window.flushSpeakSync('summary-continue');
        }
        goToHome('back');
        showBadgePopupSoon(summaryBadgeId, 220);
        return;
      }
      if (stepIndex < stepOrder.length - 1) {
        stepIndex += 1;
        renderStep();
        return;
      }
      if (
        returnToReview &&
        reviewInitialSessionPercent !== null &&
        getSessionPercent() === reviewInitialSessionPercent
      ) {
        goBackToReviewIfNeeded();
        return;
      }
      showSummary = true;
      summaryState = rollSummaryOutcome(activeHintLocale || getHintUiLocale());
      lastSummaryAudioCue = '';
      renderStep();
    };

    const goBackToReviewIfNeeded = () => {
      if (!window.r34lp0w3r || !window.r34lp0w3r.speakReturnToReview) return false;
      const returnSessionId = window.r34lp0w3r.speakReturnSessionId;
      const canReturn = !returnSessionId || returnSessionId === currentSessionId;
      window.r34lp0w3r.speakReturnToReview = false;
      window.r34lp0w3r.speakReturnSessionId = null;
      if (!canReturn) return false;
      clearPendingHomeReturnRevealTarget();
      window.r34lp0w3r.profileForceTab = 'review';
      try {
        localStorage.setItem('appv5:active-tab', 'tu');
      } catch (err) {
        // no-op
      }
      if (typeof window.flushSpeakSync === 'function') {
        window.flushSpeakSync('leave-session-review');
      }
      goToHome('back');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('app:profile-review-return'));
      }, 0);
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('app:profile-review-return'));
      }, 180);
      return true;
    };

    const goBackToRoutes = () => {
      if (goBackToReviewIfNeeded()) return;
      const wasDailyPractice = Boolean(activeDailyPractice || dailyPracticeNeedsReset);
      if (activeDailyPractice) {
        if (window.r34lp0w3r) window.r34lp0w3r.dailyPracticeChallenge = null;
        activeDailyPractice = null;
        dailyPracticeNeedsReset = true;
      }
      clearPendingHomeReturnRevealTarget();
      try {
        localStorage.setItem('appv5:active-tab', 'home');
      } catch (err) {
        // no-op
      }
      if (typeof window.flushSpeakSync === 'function') {
        window.flushSpeakSync('leave-session');
      }
      const navigation = goToHome('back');
      if (wasDailyPractice) {
        Promise.resolve(navigation).then(
          () => window.dispatchEvent(new CustomEvent('app:daily-practice-return')),
          () => window.dispatchEvent(new CustomEvent('app:daily-practice-return'))
        );
      }
    };

    reviewBackBtn?.addEventListener('click', () => {
      goBackToReviewIfNeeded();
    });

    const toggleDebugPanel = () => {
      if (!isSpeakDebugEnabled() || showSummary) return;
      debugPanelOpen = !debugPanelOpen;
      persistDebugPanelOpen(debugPanelOpen);
      stopRecording();
      if (debugPanelOpen) {
        stopPlayback();
        stopAvatarPlayback();
      }
      renderStep();
    };

    const playHeroNarration = (options = {}) => {
      const bubbleText = String(heroHintTextEl?.textContent || '').trim();
      if (!bubbleText) return Promise.resolve(false);
      const locale = getHintUiLocale(getBaseHintLocale());
      return playHeroBubbleNarration(bubbleText, locale);
    };

    const handleHeroCardReplayClick = (event) => {
      if (showSummary || !heroCardEl || heroCardEl.hidden) return;
      const target = event && event.target instanceof Element ? event.target : null;
      if (!target) return;
      const bubbleTarget = target.closest('.speak-hero-bubble, .hero-playable-bubble, .journey-plan-bubble');
      if (!bubbleTarget) return;
      if (event.type === 'keydown') {
        const key = event && event.key ? event.key : '';
        if (key !== 'Enter' && key !== ' ') return;
      }
      event.preventDefault();
      playHeroNarration({ manual: true }).catch(() => {});
    };

    const prevStep = () => {
      stopPlayback();
      stopAvatarPlayback();
      stopRecording();
      if (activeDailyPractice) {
        goBackToRoutes();
        return;
      }
      if (showSummary) {
        showSummary = false;
        summaryState = null;
        lastSummaryAudioCue = '';
        renderStep();
        return;
      }
      if (stepIndex > 0) {
        stepIndex -= 1;
        renderStep();
        return;
      }
      goBackToRoutes();
    };

    if (swipeSurface) {
      swipeSurface.addEventListener('touchstart', handleSwipeStart, { passive: true });
      swipeSurface.addEventListener('touchmove', handleSwipeMove, { passive: false });
      swipeSurface.addEventListener('touchend', handleSwipeEnd, { passive: true });
      swipeSurface.addEventListener('touchcancel', handleSwipeCancel, { passive: true });
    }

    const handleSelectionChange = () => {
      ensureTrainingData().then(() => {
        const { session } = resolveSelection(getSelection());
        const startStep = window.r34lp0w3r ? window.r34lp0w3r.speakStartStep : null;
        const startWord = window.r34lp0w3r ? window.r34lp0w3r.speakStartWord : null;
        const hasStartOverride =
          (startStep !== null && startStep !== undefined) ||
          (startWord !== null && startWord !== undefined);
        if (!session || (session.id === currentSessionId && !hasStartOverride)) return;
        stopPlayback();
        stopAvatarPlayback();
        stopRecording();
        applySessionData(getSelection());
      });
    };
    this._handleSpeakSelection = handleSelectionChange;
    window.addEventListener('training:selection-change', handleSelectionChange);

    const handleDebugToggle = () => {
      renderStep();
    };
    this._handleSpeakDebug = handleDebugToggle;
    window.addEventListener('app:speak-debug', handleDebugToggle);
    this._handleDailyPracticeReset = () => {
      if (!activeDailyPractice) return;
      activeDailyPractice = null;
      dailyPracticeVoiceAttempted = false;
      dailyPracticeNeedsReset = true;
      renderStep();
    };
    window.addEventListener(DAILY_CHALLENGE_RESET_EVENT, this._handleDailyPracticeReset);

    const handleSessionPercentagesVisibilityChange = () => {
      renderStep();
    };
    this._handleSpeakSessionPercentagesVisibility = handleSessionPercentagesVisibilityChange;
    window.addEventListener(
      'app:speak-session-percentages-visible-change',
      handleSessionPercentagesVisibilityChange
    );

    const handleAppLocaleChange = () => {
      const baseLocale = getBaseHintLocale();
      if (normalizeHintLocale(hintLocaleOverride) === baseLocale) {
        hintLocaleOverride = '';
      }
      const nextLocale = getHintUiLocale(baseLocale);
      if (nextLocale === activeHintLocale) return;
      activeHintLocale = nextLocale;
      if (showSummary && summaryState) {
        summaryState = localizeExistingSummaryState(summaryState, nextLocale);
      }
      if (reviewBackBtn) {
        const nextReviewBackLabel = getProfileCopy(nextLocale).tabReview || 'Review';
        const reviewBackTextEl = reviewBackBtn.querySelector('span');
        if (reviewBackTextEl) reviewBackTextEl.textContent = nextReviewBackLabel;
        reviewBackBtn.setAttribute('aria-label', nextReviewBackLabel);
      }
      renderStep();
      clearHeroNarrationTimer();
      stopHeroNarration().catch(() => {});
    };
    this._handleSpeakLocaleChange = handleAppLocaleChange;
    window.addEventListener('app:locale-change', handleAppLocaleChange);

    const handleViewportResize = () => {
      if (!this.isConnected) return;
      lockHeroCardHeight();
      speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
      applySpeakSheetState({ animate: false, force: true });
    };
    this._handleSpeakResize = handleViewportResize;
    window.addEventListener('resize', handleViewportResize);

    const handleCardPaddedChange = (event) => {
      if (!this.isConnected) return;
      const detail = event && event.detail ? event.detail : {};
      const enabled =
        typeof detail.enabled === 'boolean'
          ? detail.enabled
          : (() => {
              const globalValue =
                window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'freeRideCardPadded')
                  ? window.r34lp0w3r.freeRideCardPadded
                  : undefined;
              if (typeof globalValue === 'boolean') return globalValue;
              try {
                const raw = localStorage.getItem(FREE_RIDE_CARD_PADDED_KEY);
                if (raw === null || raw === undefined || raw === '') return true;
                return ['1', 'true', 'on', 'yes'].includes(String(raw).trim().toLowerCase());
              } catch (_err) {
                return true;
              }
            })();
      this.classList.toggle('is-card-padded', enabled);
      speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
      applySpeakSheetState({ animate: false, force: true });
    };
    this._handleSpeakCardPadded = handleCardPaddedChange;
    window.addEventListener('app:free-ride-card-padded-change', handleCardPaddedChange);

    const handleHeaderColorChange = (event) => {
      if (!this.isConnected) return;
      const color = event?.detail?.color || getStoredHeaderColor();
      applyHeaderColor(color);
    };
    this._handleSpeakHeaderColor = handleHeaderColorChange;
    window.addEventListener('app:free-ride-header-color-change', handleHeaderColorChange);

    ensureTrainingData().then(() => {
      heroFirstRenderAt = Date.now();
      applySessionData(getSelection());
    });

    heroFlagBtn?.addEventListener('click', toggleHintLocaleFromFlag);
    heroCardEl?.addEventListener('click', handleHeroCardReplayClick);
    heroCardEl?.addEventListener('keydown', handleHeroCardReplayClick);
    debugToggleBtn?.addEventListener('click', toggleDebugPanel);

    sheetHandleBtn?.addEventListener('pointerdown', (event) => {
      startSpeakSheetDrag(event);
    });
    sheetHandleBtn?.addEventListener('pointermove', (event) => {
      moveSpeakSheetDrag(event);
    });
    sheetHandleBtn?.addEventListener('pointerup', (event) => {
      finishSpeakSheetDrag(event);
    });
    sheetHandleBtn?.addEventListener('pointercancel', () => {
      cancelSpeakSheetDrag();
    });
    sheetHandleBtn?.addEventListener('lostpointercapture', () => {
      cancelSpeakSheetDrag();
    });
    sheetHandleBtn?.addEventListener('click', (event) => {
      event.preventDefault();
    });
    sheetHandleBtn?.addEventListener('keydown', (event) => {
      if (showSummary) return;
      const key = event && event.key ? event.key : '';
      if (key !== 'Enter' && key !== ' ') return;
      event.preventDefault();
      toggleSpeakSheet({ animate: true });
    });

    applySpeakSheetState({ animate: false, force: true });
    persistCurrentSpeakSheetOffset();

    const ionRouter = document.querySelector('ion-router');
    let speakSheetEntryReleaseRaf = 0;
    let speakSheetEntryReleaseTimer = 0;
    const releaseSpeakSheetEntryLock = () => {
      if (speakSheetEntryReleaseTimer) {
        clearTimeout(speakSheetEntryReleaseTimer);
        speakSheetEntryReleaseTimer = 0;
      }
      if (speakSheetEntryReleaseRaf) cancelAnimationFrame(speakSheetEntryReleaseRaf);
      speakSheetEntryReleaseRaf = requestAnimationFrame(() => {
        speakSheetEntryReleaseRaf = requestAnimationFrame(() => {
          speakSheetEntryReleaseRaf = 0;
          if (this.isConnected) this.classList.remove('is-sheet-entering');
        });
      });
    };
    const syncSpeakSheetForRoute = (event) => {
      const to = event && event.detail ? event.detail.to : null;
      if (!to || !String(to).startsWith('/speak')) return false;
      if (!this.isConnected) return false;
      speakSheetController.syncFromStorage();
      speakSheetExpanded = speakSheetController.state.expanded;
      if (speakSheetExpanded && (!Number.isFinite(speakSheetExpandedOffset) || speakSheetExpandedOffset <= 0)) {
        const persistedSpeakOffset = Number(speakSheetController.state.offset) || 0;
        const fallbackHomeOffset = readStoredPositiveInt(HOME_SHEET_OFFSET_KEY);
        speakSheetExpandedOffset =
          persistedSpeakOffset > 0 ? persistedSpeakOffset : fallbackHomeOffset;
      }
      speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
      applySpeakSheetState({ animate: false });
      persistCurrentSpeakSheetOffset();
      return true;
    };
    const handleSpeakRouteWillChange = (event) => {
      syncSpeakSheetForRoute(event);
    };
    const handleSpeakRouteDidChange = (event) => {
      const to = String(event?.detail?.to || '');
      if (syncSpeakSheetForRoute(event)) {
        const challenge = window.r34lp0w3r?.dailyPracticeChallenge;
        if ((challenge && activeDailyPractice !== challenge) || (!challenge && dailyPracticeNeedsReset)) {
          applySessionData(getSelection());
        }
        releaseSpeakSheetEntryLock();
      } else if (to && activeDailyPractice) {
        if (window.r34lp0w3r) window.r34lp0w3r.dailyPracticeChallenge = null;
        activeDailyPractice = null;
        dailyPracticeNeedsReset = true;
      }
    };
    ionRouter?.addEventListener('ionRouteWillChange', handleSpeakRouteWillChange);
    ionRouter?.addEventListener('ionRouteDidChange', handleSpeakRouteDidChange);
    this._handleSpeakRouteWillChange = handleSpeakRouteWillChange;
    this._handleSpeakRouteDidChange = handleSpeakRouteDidChange;
    this._speakIonRouter = ionRouter;
    speakSheetEntryReleaseTimer = setTimeout(releaseSpeakSheetEntryLock, 700);
    this._speakTabsEl = document.querySelector('tabs-page');
    this._handleSpeakTabEnter = (event) => {
      const tab = event && event.detail ? String(event.detail.tab || '') : '';
      if (tab.trim().toLowerCase() !== 'speak') return;
      if (!this.isConnected) return;
      speakSheetExpandedOffset = measureSpeakSheetExpandedOffset();
      applySpeakSheetState({ animate: false });
    };
    this._speakTabsEl?.addEventListener('ionTabsDidChange', this._handleSpeakTabEnter);
    window.addEventListener('app:tab-change', this._handleSpeakTabEnter);

    const localeBtnEl = this.querySelector('.app-locale-btn');
    const handleLocaleBtn = () => {
      const nextLocale = getNextLocaleCode(getActiveLocale() || 'en');
      setLocaleOverride(nextLocale);
      if (window.varGlobal && typeof window.varGlobal === 'object') window.varGlobal.locale = nextLocale;
      window.dispatchEvent(new CustomEvent('app:locale-change', { detail: { locale: nextLocale } }));
      const localeLabelEl = localeBtnEl?.querySelector('.app-locale-label');
      if (localeLabelEl) localeLabelEl.textContent = nextLocale.toUpperCase();
    };
    localeBtnEl?.addEventListener('click', handleLocaleBtn);

    this._cleanupSpeak = () => {
      stopHeroNarration().catch(() => {});
      stopPlayback();
      stopAvatarPlayback();
      stopRecording();
      Object.keys(stepState).forEach((key) => clearRecordingForStep(key));
      if (this._handleSpeakSelection) {
        window.removeEventListener('training:selection-change', this._handleSpeakSelection);
      }
      if (this._handleSpeakDebug) {
        window.removeEventListener('app:speak-debug', this._handleSpeakDebug);
      }
      if (this._handleDailyPracticeReset) {
        window.removeEventListener(DAILY_CHALLENGE_RESET_EVENT, this._handleDailyPracticeReset);
      }
      if (this._handleSpeakSessionPercentagesVisibility) {
        window.removeEventListener(
          'app:speak-session-percentages-visible-change',
          this._handleSpeakSessionPercentagesVisibility
        );
      }
      if (this._handleSpeakLocaleChange) {
        window.removeEventListener('app:locale-change', this._handleSpeakLocaleChange);
      }
      if (this._handleSpeakResize) {
        window.removeEventListener('resize', this._handleSpeakResize);
      }
      if (this._handleSpeakCardPadded) {
        window.removeEventListener('app:free-ride-card-padded-change', this._handleSpeakCardPadded);
      }
      if (this._handleSpeakHeaderColor) {
        window.removeEventListener('app:free-ride-header-color-change', this._handleSpeakHeaderColor);
      }
      if (this._handleSpeakRouteWillChange) {
        this._speakIonRouter?.removeEventListener('ionRouteWillChange', this._handleSpeakRouteWillChange);
      }
      if (this._handleSpeakRouteDidChange) {
        this._speakIonRouter?.removeEventListener('ionRouteDidChange', this._handleSpeakRouteDidChange);
      }
      if (speakSheetEntryReleaseTimer) {
        clearTimeout(speakSheetEntryReleaseTimer);
        speakSheetEntryReleaseTimer = 0;
      }
      if (speakSheetEntryReleaseRaf) {
        cancelAnimationFrame(speakSheetEntryReleaseRaf);
        speakSheetEntryReleaseRaf = 0;
      }
      if (this._handleSpeakTabEnter) {
        this._speakTabsEl?.removeEventListener('ionTabsDidChange', this._handleSpeakTabEnter);
        window.removeEventListener('app:tab-change', this._handleSpeakTabEnter);
      }
      if (debugToggleBtn) {
        debugToggleBtn.removeEventListener('click', toggleDebugPanel);
      }
      if (heroFlagBtn) {
        heroFlagBtn.removeEventListener('click', toggleHintLocaleFromFlag);
      }
      localeBtnEl?.removeEventListener('click', handleLocaleBtn);
      if (heroCardEl) {
        heroCardEl.removeEventListener('click', handleHeroCardReplayClick);
        heroCardEl.removeEventListener('keydown', handleHeroCardReplayClick);
      }
      if (swipeSurface) {
        swipeSurface.removeEventListener('touchstart', handleSwipeStart);
        swipeSurface.removeEventListener('touchmove', handleSwipeMove);
        swipeSurface.removeEventListener('touchend', handleSwipeEnd);
        swipeSurface.removeEventListener('touchcancel', handleSwipeCancel);
      }
    };
  }

  disconnectedCallback() {
    if (this._cleanupSpeak) {
      this._cleanupSpeak();
    }
  }
}

customElements.define('page-speak', PageSpeak);
