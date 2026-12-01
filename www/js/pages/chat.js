import { getAppLocale, setAppLocale, getActiveLocale, setLocaleOverride } from '../state.js';
import { renderAppHeader, updateAppHeaderRewards } from '../components/app-header.js';
import { getAppCopyNarrationPayload, getChatCopy, getNextLocaleCode, getTabsCopy, normalizeLocale as normalizeCopyLocale } from '../content/copy.js';
import {
  HERO_MASCOT_FRAMES as JOURNEY_MASCOT_FRAMES,
  HERO_MASCOT_REST_FRAME as JOURNEY_MASCOT_REST_FRAME
} from '../mascot-frames.js';
import { createSheetController } from '../sheet-controller.js';

const CHAT_JOURNEY_MASCOT_SRC = 'assets/mascot/nena/mascota_18.png';
const TTS_LANG_BY_LOCALE = {
  es: 'es-ES',
  en: 'en-US'
};
const FREE_RIDE_HEADER_COLOR_KEY = 'appv5:free-ride-header-color';
const FREE_RIDE_CARD_PADDED_KEY = 'appv5:free-ride-card-padded';
const FREE_RIDE_HEADER_COLOR_VALUES = ['white', 'dark', 'blue'];
const CHAT_SHEET_EXPANDED_KEY = 'appv5:chat-sheet-expanded';
const CHAT_SHEET_OFFSET_KEY = 'appv5:chat-sheet-expanded-offset';

const getStoredHeaderColor = () => {
  try {
    const raw = String(localStorage.getItem(FREE_RIDE_HEADER_COLOR_KEY) || '').trim().toLowerCase();
    return FREE_RIDE_HEADER_COLOR_VALUES.includes(raw) ? raw : 'blue';
  } catch (_err) {
    return 'blue';
  }
};

const isFreeRideCardPadded = () => {
  const cached = window.r34lp0w3r && window.r34lp0w3r.freeRideCardPadded;
  if (typeof cached === 'boolean') return cached;
  try {
    const raw = localStorage.getItem(FREE_RIDE_CARD_PADDED_KEY);
    if (raw === null || raw === undefined || raw === '') return true;
    const normalized = String(raw).trim().toLowerCase();
    return ['1', 'true', 'on', 'yes'].includes(normalized);
  } catch (_err) {
    return true;
  }
};

class PageChat extends HTMLElement {
  applyHeaderColor(color) {
    const normalized = FREE_RIDE_HEADER_COLOR_VALUES.includes(color) ? color : 'white';
    FREE_RIDE_HEADER_COLOR_VALUES.forEach((value) => this.classList.remove(`header-color-${value}`));
    this.classList.add(`header-color-${normalized}`);
  }

  connectedCallback() {
    const CHAT_ALWAYS_ON_FOR_TESTING = false;
    const CHAT_MODE_TOGGLE_ALWAYS_VISIBLE_FOR_TESTING = CHAT_ALWAYS_ON_FOR_TESTING;
    const initialSheetController = createSheetController({
      expandedKey: CHAT_SHEET_EXPANDED_KEY,
      offsetKey: CHAT_SHEET_OFFSET_KEY,
      getSheetEl: () => this.querySelector('.chat-content-card.free-ride-card'),
      getHandleEl: () => this.querySelector('.chat-content-card .journey-sheet-handle'),
      getShellEl: () => this.querySelector('.chat-shell.free-ride-shell'),
      getTopInset: () => {
        const shellEl = this.querySelector('.chat-shell.free-ride-shell');
        if (document.body.classList.contains('app-titlebar-enabled') || !shellEl) return 0;
        const paddingTop = Number.parseFloat(window.getComputedStyle(shellEl).paddingTop || '0');
        return Number.isFinite(paddingTop) ? Math.max(0, Math.round(paddingTop)) : 0;
      },
      getExpandedLabel: () => 'Collapse chat card',
      getCollapsedLabel: () => 'Expand chat card'
    });
    const initialChatSheetExpanded = initialSheetController.state.expanded;
    const getRuntimeLocale = () =>
      normalizeCopyLocale(getAppLocale() || (window.varGlobal && window.varGlobal.locale) || 'en') || 'en';
    let uiLocale = getRuntimeLocale();
    let uiCopy = getChatCopy(uiLocale);
    let tokenFmt = new Intl.NumberFormat(uiLocale === 'es' ? 'es-ES' : 'en-US');
    this.classList.add('ion-page');
    this.applyHeaderColor(getStoredHeaderColor());
    this.classList.toggle('is-card-padded', isFreeRideCardPadded());
    const WAVE_BAR_COUNT = 32;
    const waveBarsMarkup = Array.from(
      { length: WAVE_BAR_COUNT },
      (_, idx) => `<span class="talk-wave-bar" style="--i:${idx}"></span>`
    ).join('');
    this.innerHTML = `
      ${renderAppHeader({ title: getTabsCopy(uiLocale).chat, locale: uiLocale, rewardBadgesId: 'chat-reward-badges' })}
      <ion-content fullscreen class="secret-content chat-content free-ride-content" scroll-y="false">
        <div class="speak-shell free-ride-shell chat-shell">
          <section class="free-ride-hero-card onboarding-intro-card chat-hero-card">
            <div class="free-ride-hero-stage">
              <span class="journey-plan-mascot-wrap free-ride-mascot-wrap coach-avatar coach-avatar-journey" id="chat-coach-avatar" aria-hidden="true">
                <img
                  class="onboarding-intro-cat free-ride-mascot"
                  id="chat-coach-avatar-mascot"
                  src="${CHAT_JOURNEY_MASCOT_SRC}"
                  alt=""
                  aria-hidden="true"
                >
              </span>
              <div class="journey-plan-body">
                <p
                  class="onboarding-intro-bubble free-ride-hero-bubble journey-plan-bubble hero-playable-bubble chat-hero-bubble"
                  id="chat-hero-bubble"
                  role="button"
                  tabindex="0"
                  aria-label="${uiCopy.listen}"
                >
                  <span class="journey-plan-bubble-text">
                    <span class="free-ride-hero-bubble-icon" aria-hidden="true"><ion-icon name="volume-high-outline"></ion-icon></span>
                    <span id="chat-coach-subtitle">${uiCopy.coachCatbotSubtitle}</span>
                  </span>
                </p>
              </div>
            </div>
          </section>
          <section class="free-ride-card journey-sheet chat-content-card" data-sheet-state="${initialChatSheetExpanded ? 'expanded' : 'collapsed'}">
            <button class="free-ride-card-handle journey-sheet-handle" type="button" aria-label="${initialChatSheetExpanded ? 'Collapse chat card' : 'Expand chat card'}" aria-expanded="${initialChatSheetExpanded ? 'true' : 'false'}">
              <span class="free-ride-card-handle-pill journey-sheet-handle-pill" aria-hidden="true"></span>
            </button>
            <div class="free-ride-card-main journey-sheet-main">
              <div class="page-shell">
                <div class="chat-card-header">
                  <div class="chat-mode-toggle profile-segmented-tabs" id="chat-mode-toggle" hidden>
                    <button type="button" class="chat-mode-btn profile-segmented-btn active" data-mode="public">${uiCopy.modePublic}</button>
                    <button type="button" class="chat-mode-btn profile-segmented-btn" data-mode="private">${uiCopy.modePrivate}</button>
                    <button type="button" class="chat-mode-btn profile-segmented-btn" data-mode="coach">${uiCopy.modeCoach}</button>
                    <button type="button" class="chat-mode-btn profile-segmented-btn" data-mode="catbot">${uiCopy.modeCatbot}</button>
                  </div>
                  <div class="chat-header-aside">
                    <div class="chat-community-presence" id="chat-community-presence" hidden></div>
                  </div>
                </div>
                <div class="chat-panel" id="chat-chat-panel">
            <div class="chat-community-lists" id="chat-community-lists" hidden>
              <section class="chat-community-list-block" id="chat-community-requests-block" hidden>
                <div class="chat-community-list-title" id="chat-community-requests-title">${uiCopy.communityRequestsTitle}</div>
                <div class="chat-community-list" id="chat-community-request-list"></div>
              </section>
              <section class="chat-community-list-block">
                <div class="chat-community-list-header">
                  <div class="chat-community-list-title" id="chat-community-rooms-title">${uiCopy.communityChatsTitle}</div>
                  <div class="chat-community-list-tools" id="chat-community-room-tools">
                    <label class="chat-community-archived-toggle" id="chat-community-archived-toggle-wrap">
                      <span class="chat-community-archived-toggle-label" id="chat-community-archived-label">${uiCopy.communityShowArchived}</span>
                      <ion-toggle id="chat-community-archived-toggle" aria-label="${uiCopy.communityShowArchived}"></ion-toggle>
                    </label>
                    <button type="button" class="chat-community-manage-btn" id="chat-community-manage-btn">${uiCopy.communityManage}</button>
                  </div>
                </div>
                <div class="chat-community-list" id="chat-community-room-list"></div>
              </section>
              <section class="chat-community-list-block">
                <div class="chat-community-list-title" id="chat-community-online-title">${uiCopy.communityOnlineUsersTitle}</div>
                <div class="chat-community-list" id="chat-community-peer-list"></div>
              </section>
            </div>
            <div class="chat-community-dm-header" id="chat-community-dm-header" hidden>
              <button type="button" class="chat-community-dm-back" id="chat-community-dm-back" aria-label="${uiCopy.communityBackToChats}">
                <ion-icon name="chevron-back"></ion-icon>
              </button>
              <div class="chat-community-dm-avatar" id="chat-community-dm-avatar" aria-hidden="true"></div>
              <div class="chat-community-dm-main">
                <div class="chat-community-dm-name" id="chat-community-dm-name">${uiCopy.communityNoPeerName}</div>
                <div class="chat-community-dm-status" id="chat-community-dm-status"></div>
              </div>
            </div>
            <div class="chat-thread" id="chat-chat-thread" role="log" aria-live="polite" aria-relevant="additions"></div>
            <div class="chat-hint" id="chat-chat-hint"></div>
          </div>
                <div class="chat-chat-card" id="chat-chat-card" hidden>
                  <div class="chat-access" id="chat-access">
                    <div class="chat-access-panel chat-loading-panel" id="chat-loading-panel" hidden>
                      <ion-spinner name="dots"></ion-spinner>
                      <span>${uiCopy.loadingUser}</span>
                    </div>
                    <div class="chat-access-panel" id="chat-login-panel" hidden>
                      <p>${uiCopy.loginRequired}</p>
                      <button class="chat-btn chat-btn-send chat-login-btn" id="chat-login-btn" type="button">
                        <ion-icon name="log-in"></ion-icon>
                        <span>${uiCopy.loginCta}</span>
                      </button>
                    </div>
                    <div class="chat-access-panel" id="chat-locked-panel" hidden>
                      <p>${uiCopy.planLocked}</p>
                      <p class="muted">${uiCopy.planUpgrade}</p>
                    </div>
                  </div>
                  <div class="chat-composer-row" id="chat-composer-row">
                <div class="chat-text-row" id="chat-text-row" hidden>
                  <input
                    type="text"
                    id="chat-text-input"
                    class="chat-text-input"
                    placeholder="${uiCopy.inputPlaceholder}"
                    autocomplete="off"
                    enterkeyhint="send"
                  />
                </div>
                <div class="chat-controls talk-controls" id="chat-chat-controls">
                  <button class="chat-btn chat-btn-record talk-record-btn" id="chat-record-btn" type="button" aria-pressed="false" aria-label="${uiCopy.record}">
                    <ion-icon name="mic"></ion-icon>
                    <span>${uiCopy.record}</span>
                  </button>
                  <div class="talk-recording" id="chat-recording-ui" hidden>
                    <div class="talk-wave talk-wave-recording" id="chat-recording-wave">
                      ${waveBarsMarkup}
                    </div>
                    <div class="talk-timer" id="chat-recording-timer">0:00</div>
                    <button class="talk-icon-btn talk-stop-btn" id="chat-stop-btn" type="button" aria-label="${uiCopy.stop}">
                      <ion-icon name="stop"></ion-icon>
                    </button>
                  </div>
                  <div class="talk-review" id="chat-review-ui" hidden>
                    <button class="talk-icon-btn talk-cancel-btn" id="chat-cancel-btn" type="button" aria-label="${uiCopy.cancel}">
                      <ion-icon name="close"></ion-icon>
                    </button>
                    <button class="chat-btn talk-play-btn" id="chat-preview-btn" type="button" aria-label="${uiCopy.play}" disabled>
                      <ion-icon name="play"></ion-icon>
                      <span>${uiCopy.listen}</span>
                    </button>
                    <div class="talk-wave talk-wave-review" id="chat-review-wave">
                      ${waveBarsMarkup}
                    </div>
                    <div class="talk-timer talk-timer-review" id="chat-review-timer">0:00</div>
                    <button class="chat-btn chat-btn-send talk-send-btn" id="chat-send-btn" type="button" aria-label="${uiCopy.send}" disabled>
                      <ion-icon name="arrow-up"></ion-icon>
                      <span>${uiCopy.send}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
              </div>
            </div>
        </section>
      </div>
      </ion-content>
    `;

    const contentEl = this.querySelector('ion-content.secret-content');
    const threadEl = this.querySelector('#chat-chat-thread');
    const chatPanel = this.querySelector('#chat-chat-panel');
    const chatCard = this.querySelector('#chat-chat-card');
    const accessPanel = this.querySelector('#chat-access');
    const loginPanel = this.querySelector('#chat-login-panel');
    const lockedPanel = this.querySelector('#chat-locked-panel');
    const loadingPanel = this.querySelector('#chat-loading-panel');
    const recordBtn = this.querySelector('#chat-record-btn');
    const previewBtn = this.querySelector('#chat-preview-btn');
    const sendBtn = this.querySelector('#chat-send-btn');
    const chatControls = this.querySelector('#chat-chat-controls');
    const recordingUi = this.querySelector('#chat-recording-ui');
    const recordingWave = this.querySelector('#chat-recording-wave');
    const recordingTimerEl = this.querySelector('#chat-recording-timer');
    const stopBtn = this.querySelector('#chat-stop-btn');
    const reviewUi = this.querySelector('#chat-review-ui');
    const reviewWave = this.querySelector('#chat-review-wave');
    const reviewTimerEl = this.querySelector('#chat-review-timer');
    const cancelBtn = this.querySelector('#chat-cancel-btn');
    const hintEl = this.querySelector('#chat-chat-hint');
    const loginBtn = this.querySelector('#chat-login-btn');
    const modeToggle = this.querySelector('#chat-mode-toggle');
    const coachAvatar = this.querySelector('#chat-coach-avatar');
    const coachAvatarMascot = this.querySelector('#chat-coach-avatar-mascot');
    const heroCardEl = this.querySelector('.chat-hero-card');
    const heroBubbleEl = this.querySelector('#chat-hero-bubble');
    const coachTitleEl = this.querySelector('#chat-coach-title');
    const coachSubtitleEl = this.querySelector('#chat-coach-subtitle');
    const communityPresenceEl = this.querySelector('#chat-community-presence');
    const communityListsEl = this.querySelector('#chat-community-lists');
    const communityRequestsBlockEl = this.querySelector('#chat-community-requests-block');
    const communityRequestsTitleEl = this.querySelector('#chat-community-requests-title');
    const communityRequestListEl = this.querySelector('#chat-community-request-list');
    const communityRoomListEl = this.querySelector('#chat-community-room-list');
    const communityManageBtn = this.querySelector('#chat-community-manage-btn');
    const communityArchivedToggleWrapEl = this.querySelector('#chat-community-archived-toggle-wrap');
    const communityArchivedToggleEl = this.querySelector('#chat-community-archived-toggle');
    const communityArchivedLabelEl = this.querySelector('#chat-community-archived-label');
    const communityPeerListEl = this.querySelector('#chat-community-peer-list');
    const communityRoomsTitleEl = this.querySelector('#chat-community-rooms-title');
    const communityOnlineTitleEl = this.querySelector('#chat-community-online-title');
    const communityDmHeaderEl = this.querySelector('#chat-community-dm-header');
    const communityDmBackBtn = this.querySelector('#chat-community-dm-back');
    const communityDmAvatarEl = this.querySelector('#chat-community-dm-avatar');
    const communityDmNameEl = this.querySelector('#chat-community-dm-name');
    const communityDmStatusEl = this.querySelector('#chat-community-dm-status');
    const composerRow = this.querySelector('#chat-composer-row');
    const textRow = this.querySelector('#chat-text-row');
    const textInput = this.querySelector('#chat-text-input');
    const chatShellEl = this.querySelector('.chat-shell.free-ride-shell');
    const chatSheetEl = this.querySelector('.chat-content-card.free-ride-card');
    const chatSheetHandleEl = this.querySelector('.chat-content-card .journey-sheet-handle');
    let defaultHint = uiCopy.hintDefault;
    const chatSheetController = createSheetController({
      expandedKey: CHAT_SHEET_EXPANDED_KEY,
      offsetKey: CHAT_SHEET_OFFSET_KEY,
      getSheetEl: () => chatSheetEl,
      getHandleEl: () => chatSheetHandleEl,
      getShellEl: () => chatShellEl,
      getTopInset: () => {
        if (document.body.classList.contains('app-titlebar-enabled')) return 0;
        if (!chatShellEl) return 0;
        const paddingTop = Number.parseFloat(window.getComputedStyle(chatShellEl).paddingTop || '0');
        return Number.isFinite(paddingTop) ? Math.max(0, Math.round(paddingTop)) : 0;
      },
      getExpandedLabel: () => 'Collapse chat card',
      getCollapsedLabel: () => 'Expand chat card'
    });
    let chatSheetDragStartY = 0;
    let chatSheetDragStartTranslateY = 0;
    let chatSheetDragMoved = false;
    let chatSheetLastPointerUpTs = 0;

    const updateComposerCardVisibility = () => {
      if (!chatCard) return;
      const hasVisibleAccess =
        Boolean(accessPanel && !accessPanel.hidden) &&
        Array.from(accessPanel.children || []).some((panel) => panel && panel.hidden !== true);
      const hasVisibleComposer = Boolean(composerRow && !composerRow.hidden);
      chatCard.hidden = !hasVisibleAccess && !hasVisibleComposer;
    };

    const measureChatSheetExpandedOffset = () => chatSheetController.measureOffset();
    const applyChatSheetState = ({ animate = true } = {}) => chatSheetController.applyState({ animate });
    const toggleChatSheet = (animate = true) => chatSheetController.toggle({ animate });
    const scheduleChatSheetLayout = (delayMs = 0) => {
      if (!this.isConnected) return;
      if (document.body?.classList?.contains('app-android-legacy-webview')) return;
      const run = () => {
        if (chatSheetLayoutRaf) cancelAnimationFrame(chatSheetLayoutRaf);
        chatSheetLayoutRaf = requestAnimationFrame(() => {
          chatSheetLayoutRaf = null;
          if (!this.isConnected) return;
          measureChatSheetExpandedOffset();
          applyChatSheetState({ animate: false });
        });
      };
      if (delayMs > 0) {
        if (chatSheetLayoutTimer) clearTimeout(chatSheetLayoutTimer);
        chatSheetLayoutTimer = setTimeout(() => { chatSheetLayoutTimer = null; run(); }, delayMs);
      } else {
        run();
      }
    };
    const startChatSheetDrag = (event) => chatSheetController.startDrag(event);
    const moveChatSheetDrag = (event) => chatSheetController.moveDrag(event);
    const finishChatSheetDrag = (event) => {
      chatSheetController.finishDrag(event);
      chatSheetLastPointerUpTs = chatSheetController.state.lastPointerUpTs;
    };
    const cancelChatSheetDrag = () => chatSheetController.cancelDrag();

    chatSheetHandleEl?.addEventListener('pointerdown', (event) => {
      startChatSheetDrag(event);
    });
    chatSheetHandleEl?.addEventListener('pointermove', (event) => {
      moveChatSheetDrag(event);
    });
    chatSheetHandleEl?.addEventListener('pointerup', (event) => {
      finishChatSheetDrag(event);
    });
    chatSheetHandleEl?.addEventListener('pointercancel', () => {
      cancelChatSheetDrag();
    });
    chatSheetHandleEl?.addEventListener('lostpointercapture', () => {
      cancelChatSheetDrag();
    });
    chatSheetHandleEl?.addEventListener('click', (event) => {
      chatSheetController.handleClick(event);
      chatSheetLastPointerUpTs = chatSheetController.state.lastPointerUpTs;
    });
    chatSheetHandleEl?.addEventListener('keydown', (event) => {
      chatSheetController.handleKeyDown(event);
      chatSheetLastPointerUpTs = chatSheetController.state.lastPointerUpTs;
    });
    measureChatSheetExpandedOffset();
    applyChatSheetState({ animate: false, force: true });

    const DEFAULT_SAMPLE_TRANSCRIPTS = [
      'I would like to order a coffee, please.',
      'Can you help me find the train station?',
      'I am practicing my pronunciation today.',
      'Could you repeat that a little slower?',
      'I have a meeting at three o clock.',
      'What do you recommend for dinner?'
    ];

    const DEFAULT_BOT_TEMPLATES = [
      'Nice! Try stressing the key words: "{text}"',
      'Good job. Now say it a bit slower: "{text}"',
      'Great start. Focus on linking the words: "{text}"',
      'Try this version with a softer "t": "{text}"',
      'Let\'s repeat with clear vowel sounds: "{text}"'
    ];

    const resolveCopyList = (value, fallback) =>
      Array.isArray(value) && value.length ? value : fallback;

    let mediaRecorder = null;
    let recordingStream = null;
    let recordedChunks = [];
    let isRecording = false;
    let draftTranscript = '';
    let draftAudioUrl = '';
    let draftSpeakText = '';
    let activeAudio = null;
    let activeMessagePlayback = { id: '', source: '' };
    let previewAudio = null;
    let isPreviewPlaying = false;
    const preparedMessageAudio = new Map();
    const retainedAudioUrls = [];
    let speechRecognizer = null;
    let speechTranscript = '';
    let speechInterim = '';
    let speechFailed = false;
    let nativeSpeechActive = false;
    let nativeSpeechListeners = [];
    let pendingAudioUrl = '';
    let finalizeTimer = null;
    let chatSheetLayoutTimer = null;
    let chatSheetLayoutRaf = null;
    let lastUserId = null;
    let lastChatEnabled = false;
    let accessLoading = true;
    let accessLoadingTimer = null;
    let pusherClient = null;
    let pusherChannel = null;
    let pusherChannelName = '';
    let pusherCommunityPublicChannel = null;
    let pusherCommunityInboxChannel = null;
    const pusherCommunityDmChannels = new Map();
    let realtimeReconnectTimer = null;
    let realtimeReconnectAttempts = 0;
    let realtimeHealthTimer = null;
    let realtimeConfigRefreshCheckedThisForeground = false;
    let realtimeConfigRefreshInFlight = null;
    let realtimePublicSubscribed = false;
    let realtimeInboxSubscribed = false;
    let realtimeMainSubscribed = false;
    const communityDmReadRequests = new Map();
    const communityDmDeliveredAcks = new Set();
    let realtimeConnected = false;
    let communityPresenceHeartbeatTimer = null;
    let communityPresenceHeartbeatInFlight = false;
    let communityPresenceRefreshDebounceTimer = null;
    let communityPresenceSessionId = '';
    let communityPresenceLastHeartbeatAt = 0;
    let communityPresenceLastHeartbeatSignature = '';
    let controlsBaseEnabled = false;
    let chatbotDailyLimitBlocked = false;
    let chatbotDailyLimitInfo = null;
    let chatMode = 'community';
    let communityPresenceCount = 0;
    let communityPresenceUsers = [];
    let communityView = 'public';
    let communityRoomsLoading = false;
    let communityRoomsLoaded = false;
    let communityRequestsLoading = false;
    let communityRequestsLoadingVisible = false;
    let communityRequestsLoaded = false;
    let communityBlocksLoading = false;
    let communityBlocksLoaded = false;
    let communityPublicUnreadCount = 0;
    let communityDmRooms = [];
    let communityDmRequests = [];
    let communityDmPendingRequestsMap = {};
    let communityDmBlockedMap = {};
    let communityDmManageMode = false;
    let communityDmShowArchived = false;
    let communityDmArchivedMap = {};
    let communityDmDeletedMap = {};
    let activeCommunityDmRoomId = '';
    let currentAppTab = (() => {
      try {
        return String(localStorage.getItem('appv5:active-tab') || '').trim().toLowerCase() || 'home';
      } catch (err) {
        return 'home';
      }
    })();
    const communityDmThreads = {};
    const TALK_STATE_IDLE = 'idle';
    const TALK_STATE_RECORDING = 'recording';
    const TALK_STATE_REVIEW = 'review';
    const COACH_MASCOT_SEQUENCES = {
      community: {
        framePaths: JOURNEY_MASCOT_FRAMES,
        restFrame: JOURNEY_MASCOT_REST_FRAME
      },
      catbot: {
        framePaths: [
          '/assets/mascot/mascota-boca-00.png',
          '/assets/mascot/mascota-boca-01.png',
          '/assets/mascot/mascota-boca-02.png',
          '/assets/mascot/mascota-boca-03.png',
          '/assets/mascot/mascota-boca-04.png',
          '/assets/mascot/mascota-boca-05.png',
          '/assets/mascot/mascota-boca-06.png',
          '/assets/mascot/mascota-boca-07.png',
          '/assets/mascot/mascota-boca-08.png'
        ],
        restFrame: 8
      },
      chatbot: {
        framePaths: [
          '/assets/mascot/robot1.png',
          '/assets/mascot/robot2.png',
          '/assets/mascot/robot3.png',
          '/assets/mascot/robot4.png',
          '/assets/mascot/robot5.png'
        ],
        restFrame: 0
      }
    };
    const COACH_MASCOT_FRAME_INTERVAL_MS = 150;
    const COACH_MASCOT_AUDIO_START_DELAY_MS = 140;
    const CHATBOT_AUDIO_RENDER_FALLBACK_MS = 1800;
    const REALTIME_EMIT_TIMEOUT_MS = 8000;
    const REALTIME_RECONNECT_BASE_MS = 1500;
    const REALTIME_RECONNECT_MAX_MS = 10000;
    const REALTIME_HEALTHCHECK_MS = 12000;
    const CHATBOT_REPLY_TIMEOUT_MS = 12000;
    const COMMUNITY_PUBLIC_ROOM_ID = 'site-wide-chat-channel';
    const COMMUNITY_PUBLIC_CHANNEL = `private-${COMMUNITY_PUBLIC_ROOM_ID}`;
    const COMMUNITY_USER_INBOX_CHANNEL_PREFIX = 'private-community-user-';
    const COMMUNITY_PRESENCE_HEARTBEAT_MS = 30000;
    const COMMUNITY_PRESENCE_IMMEDIATE_THROTTLE_MS = 3000;
    const RECORDING_TIMESLICE = 500;
    const VOSK_SAMPLE_RATE_DEFAULT = 16000;
	    const TALK_STORAGE_PREFIX = 'appv5:talk-timelines:';
	    const TALK_STORAGE_LEGACY = 'appv5:talk-timelines';
	    const CHAT_MODE_DEBUG_KEY = 'appv5:chat-debug-chat-mode';
	    const CHAT_TAB_VISIBILITY_KEY = 'appv5:tab-chat-enabled';
	    const CHAT_CATBOT_ENABLED_KEY = 'appv5:chat-catbot-enabled';
	    const CHAT_CHATBOT_ENABLED_KEY = 'appv5:chat-chatbot-enabled';
	    const COMMUNITY_PRESENCE_SESSION_KEY = 'appv5:community-presence-session-id';
	    const COMMUNITY_CHAT_UNREAD_STORAGE_PREFIX = 'appv5:chat-community-unread:';
      const COMMUNITY_DM_ROOM_PREFS_PREFIX = 'appv5:chat-community-dm-prefs:';
      const COMMUNITY_DM_PENDING_REQUESTS_PREFIX = 'appv5:chat-community-dm-pending:';
	    const APP_TAB_STORAGE_KEY = 'appv5:active-tab';
	    const SHARED_AUDIO_MODE_KEY = 'appv5:free-ride-audio-mode';
	    const SHARED_AUDIO_MODE_GENERATED = 'generated';
	    const SHARED_AUDIO_MODE_LOCAL = 'local';
	    const CHATBOT_ALIGNED_TTS_CACHE_MAX_ITEMS = 80;
	    let talkStorageKey = `${TALK_STORAGE_PREFIX}anon`;
    const replyTimers = { catbot: null, chatbot: null, community: null };
    const awaitingBot = { catbot: false, chatbot: false, community: false };
    const typingState = { catbot: false, chatbot: false, community: false };
    const chatThreads = { catbot: [], chatbot: [], community: [] };
    let talkState = TALK_STATE_IDLE;
    let communityHistoryLoading = false;
    let coachMascotFrameIndex = COACH_MASCOT_SEQUENCES.community.restFrame;
    let coachMascotFrameTimer = null;
    let coachMascotTalkRefs = 0;
    let recordingStartedAt = 0;
    let recordingDurationMs = 0;
    let recordingTimer = null;
    let recordingWaveValues = new Array(WAVE_BAR_COUNT).fill(0);
    let reviewWaveValues = new Array(WAVE_BAR_COUNT).fill(0);
    let waveContext = null;
    let waveAnalyser = null;
	    let waveSource = null;
    let waveFrame = null;
    let waveData = null;
    let playbackRequestToken = 0;
    const chatbotAlignedTtsCache = new Map();
    let chatbotAlignedTtsLimitStatus = null;
    let catbotFeatureEnabled = false;
    let chatbotFeatureEnabled = false;
    const coachMascotFramePaths = Array.from(
      new Set(
        Object.values(COACH_MASCOT_SEQUENCES).flatMap((sequence) =>
          Array.isArray(sequence.framePaths) ? sequence.framePaths : []
        )
      )
    );
    let coachMascotFramesPreloaded = false;
    const recordingBars = recordingWave
      ? Array.from(recordingWave.querySelectorAll('.talk-wave-bar'))
      : [];
    const reviewBars = reviewWave
      ? Array.from(reviewWave.querySelectorAll('.talk-wave-bar'))
      : [];

    const canSpeak = () =>
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof window.SpeechSynthesisUtterance !== 'undefined';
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
    const normalizeCatbotFeatureEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredCatbotFeatureEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'chatCatbotEnabled')
          ? window.r34lp0w3r.chatCatbotEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeCatbotFeatureEnabled(globalValue);
      try {
        return normalizeCatbotFeatureEnabled(localStorage.getItem(CHAT_CATBOT_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const isCatbotFeatureEnabled = () => catbotFeatureEnabled === true;
    const normalizeChatbotFeatureEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return ['1', 'true', 'on', 'yes'].includes(normalized);
    };
    const getStoredChatbotFeatureEnabled = () => {
      const globalValue =
        window.r34lp0w3r && Object.prototype.hasOwnProperty.call(window.r34lp0w3r, 'chatChatbotEnabled')
          ? window.r34lp0w3r.chatChatbotEnabled
          : undefined;
      if (globalValue !== undefined) return normalizeChatbotFeatureEnabled(globalValue);
      try {
        return normalizeChatbotFeatureEnabled(localStorage.getItem(CHAT_CHATBOT_ENABLED_KEY));
      } catch (err) {
        return false;
      }
    };
    const isChatbotFeatureEnabled = () => chatbotFeatureEnabled === true;
    const normalizeTabVisibilityEnabled = (value) => {
      if (typeof value === 'boolean') return value;
      const normalized = String(value || '')
        .trim()
        .toLowerCase();
      if (!normalized) return false;
      return !['0', 'false', 'off', 'no'].includes(normalized);
    };
    const isStoredChatTabEnabled = () => {
      const runtimeMap = window.r34lp0w3r && window.r34lp0w3r.tabVisibility;
      if (runtimeMap && Object.prototype.hasOwnProperty.call(runtimeMap, 'chat')) {
        return normalizeTabVisibilityEnabled(runtimeMap.chat);
      }
      try {
        const raw = localStorage.getItem(CHAT_TAB_VISIBILITY_KEY);
        if (raw === null || raw === undefined || raw === '') return false;
        return normalizeTabVisibilityEnabled(raw);
      } catch (err) {
        return false;
      }
    };
    const isCommunityFeatureEnabled = () => true;
    const isNativeRuntime = () => {
      const cap = window.Capacitor;
      if (!cap) return false;
      if (typeof cap.isNativePlatform === 'function') {
        return Boolean(cap.isNativePlatform());
      }
      const platform =
        typeof cap.getPlatform === 'function' ? cap.getPlatform() : cap.platform;
      return platform === 'ios' || platform === 'android';
    };
    const getNativeTtsPlugin = () => {
      if (!isNativeRuntime()) return null;
      return window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.TextToSpeech : null;
    };
    const canSpeechPlayback = () => {
      const nativeTts = getNativeTtsPlugin();
      return Boolean(
        (nativeTts && typeof nativeTts.speak === 'function') ||
        canSpeak()
      );
    };

    const canRecord = () =>
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined';

    const getSpeechRecognition = () =>
      window.SpeechRecognition || window.webkitSpeechRecognition;

    const getNativeSpeechPlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.SpeechRecognition : null;
    const getNativeTranscribePlugin = () =>
      window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.P4w4Plugin : null;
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
    const isNativeSpeechSupported = () => {
      const cap = window.Capacitor;
      return !!(
        cap &&
        typeof cap.isNativePlatform === 'function' &&
        cap.isNativePlatform() &&
        getNativeSpeechPlugin()
      );
    };

    const canTranscribe = () =>
      typeof getSpeechRecognition() === 'function' || isNativeSpeechSupported() || canNativeFileTranscribe();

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
      updateSpeechHint();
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
        speechRecognizer = null;
        return false;
      }
      if (typeof plugin.available === 'function') {
        const availability = await plugin.available();
        if (!availability || availability.available === false) {
          speechFailed = true;
          nativeSpeechActive = false;
          speechRecognizer = null;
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

    const stopNativeSpeechRecognition = async (options = {}) => {
      const plugin = getNativeSpeechPlugin();
      if (!plugin || !nativeSpeechActive) return;
      const { finalize = true } = options;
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
      speechRecognizer = null;
      if (finalize && pendingAudioUrl) {
        finalizePendingDraft(false);
      }
    };

    const getRealtimeConfig = () => {
      const config = window.realtimeConfig || {};
      return {
        key: config.key || '',
        cluster: config.cluster || '',
        wsHost: config.wsHost || '',
        wsPort: Number(config.wsPort || 80),
        wssPort: config.wssPort || 443,
        forceTLS: config.forceTLS !== undefined ? config.forceTLS : true,
        authEndpoint: config.authEndpoint || '',
        emitEndpoint: config.emitEndpoint || '',
        communityPublicMessagesEndpoint: config.communityPublicMessagesEndpoint || '',
        communityPublicPresenceEndpoint: config.communityPublicPresenceEndpoint || '',
        communityRoomsEndpoint: config.communityRoomsEndpoint || '',
        communityMessagesEndpoint: config.communityMessagesEndpoint || '',
        communityDmRoomEndpoint: config.communityDmRoomEndpoint || '',
        communityDmReadEndpoint: config.communityDmReadEndpoint || '',
        enabledTransports: Array.isArray(config.enabledTransports) ? config.enabledTransports : ['ws', 'wss'],
        channelType: config.channelType || 'private',
        channelPrefix: config.channelPrefix || 'coach'
      };
    };

    const getCoachId = () => (chatMode === 'chatbot' ? '2' : '1');

    const buildChannelName = (userId, config) => {
      if (chatMode === 'community') return COMMUNITY_PUBLIC_CHANNEL;
      const coachId = getCoachId();
      const base = `${config.channelPrefix}${coachId}-${userId}`;
      const type = config.channelType;
      if (!type || type === 'public') return base;
      return `${type}-${base}`;
    };

    const buildCommunityInboxChannelName = (userId) => {
      const safeUserId = userId !== undefined && userId !== null ? String(userId).trim() : '';
      return safeUserId ? `${COMMUNITY_USER_INBOX_CHANNEL_PREFIX}${safeUserId}` : '';
    };

    const pickFirstText = (...values) => {
      for (let idx = 0; idx < values.length; idx += 1) {
        const value = values[idx];
        if (value === undefined || value === null) continue;
        const text = String(value).trim();
        if (text) return text;
      }
      return '';
    };

    const normalizeRole = (value, fallbackRole) => {
      if (!value) return fallbackRole;
      const role = String(value).toLowerCase();
      if (role === 'bot' || role === 'assistant' || role === 'coach') return 'bot';
      if (role === 'user' || role === 'student' || role === 'member') return 'user';
      return fallbackRole;
    };

    const stripMarkdownSyntax = (value) => {
      if (typeof value !== 'string') return '';
      let text = value.replace(/\r/g, '');
      text = text
        .replace(/```[\s\S]*?```/g, (block) =>
          block.replace(/^```[^\n]*\n?/, '').replace(/```$/, '').trim()
        )
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '$1')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        .replace(/^\s{0,3}>\s?/gm, '')
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/^\s*\d+\.\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,!?;:])/g, '$1$2')
        .replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s).,!?;:])/g, '$1$2')
        .replace(/~~([^~]+)~~/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n');
      return text.trim();
    };

	    const normalizeChatText = (value) => {
	      if (value === undefined || value === null) return '';
	      return stripMarkdownSyntax(String(value)).trim();
	    };

	    const normalizeSharedAudioMode = (value) => {
	      const normalized = String(value || '').trim().toLowerCase();
	      return normalized === SHARED_AUDIO_MODE_LOCAL
	        ? SHARED_AUDIO_MODE_LOCAL
	        : SHARED_AUDIO_MODE_GENERATED;
	    };

	    const getSharedAudioMode = () => {
	      const stateMode =
	        window.r34lp0w3r && typeof window.r34lp0w3r.freeRideAudioMode === 'string'
	          ? window.r34lp0w3r.freeRideAudioMode
	          : '';
	      if (stateMode) return normalizeSharedAudioMode(stateMode);
	      try {
	        return normalizeSharedAudioMode(localStorage.getItem(SHARED_AUDIO_MODE_KEY));
	      } catch (err) {
	        return SHARED_AUDIO_MODE_GENERATED;
	      }
	    };

	    const getCurrentUsageDayUtc = () => new Date().toISOString().slice(0, 10);

	    const getCurrentTtsUsageUserId = () => {
	      const user = window.user;
	      if (!user || user.id === undefined || user.id === null) return '';
	      const value = String(user.id).trim();
	      return value || '';
	    };

	    const setChatbotAlignedTtsLimitStatus = (status) => {
	      if (!status || typeof status !== 'object') {
	        chatbotAlignedTtsLimitStatus = null;
	        return null;
	      }
	      const userIdRaw =
	        status.user_id !== undefined && status.user_id !== null ? String(status.user_id).trim() : '';
	      const dayRaw = status.day !== undefined && status.day !== null ? String(status.day).trim() : '';
	      const charLimit = Number(status.char_limit_day);
	      const usedChars = Number(status.used_chars_day);
	      const remainingChars = Number(status.remaining_chars_day);
	      chatbotAlignedTtsLimitStatus = {
	        user_id: userIdRaw || '',
	        day: dayRaw,
	        char_limit_day: Number.isFinite(charLimit) ? Math.max(0, Math.floor(charLimit)) : 0,
	        used_chars_day: Number.isFinite(usedChars) ? Math.max(0, Math.floor(usedChars)) : 0,
	        remaining_chars_day: Number.isFinite(remainingChars) ? Math.max(0, Math.floor(remainingChars)) : null,
	        limit_reached_today: Boolean(status.limit_reached_today)
	      };
	      return chatbotAlignedTtsLimitStatus;
	    };

	    const applyChatbotAlignedTtsLimitStatusFromPayload = (payload) => {
	      if (!payload || typeof payload !== 'object') return null;
	      if (payload.limit_status && typeof payload.limit_status === 'object') {
	        return setChatbotAlignedTtsLimitStatus(payload.limit_status);
	      }
	      if (
	        payload.char_limit_day !== undefined ||
	        payload.used_chars_day !== undefined ||
	        payload.remaining_chars_day !== undefined ||
	        payload.limit_reached_today !== undefined
	      ) {
	        return setChatbotAlignedTtsLimitStatus(payload);
	      }
	      return null;
	    };

	    const isChatbotAlignedTtsBlockedByLimit = () => {
	      const status = chatbotAlignedTtsLimitStatus;
	      if (!status || !status.limit_reached_today) return false;
	      if (status.day && status.day !== getCurrentUsageDayUtc()) return false;
	      const currentUserId = getCurrentTtsUsageUserId();
	      if (currentUserId) {
	        if (status.user_id && status.user_id !== currentUserId) return false;
	        return true;
	      }
	      if (status.user_id && status.user_id !== 'unknown') return false;
	      return true;
	    };

	    const clearChatbotAlignedTtsLimitStatus = () => {
	      chatbotAlignedTtsLimitStatus = null;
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

		    const getRealtimeStateToken = () => {
		      const cfg = window.realtimeConfig || {};
		      return typeof cfg.authToken === 'string'
		        ? cfg.authToken.trim()
		        : '';
		    };

		    const buildRealtimeStateHeaders = (base = {}) => {
		      const headers = { ...base };
		      const token = getRealtimeStateToken();
		      if (token) headers['x-rt-token'] = token;
		      return headers;
		    };

		    const buildAlignedTtsHeaders = () =>
		      buildRealtimeStateHeaders({ 'Content-Type': 'application/json' });

		    const createClientSessionId = () => {
		      try {
		        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
		          return window.crypto.randomUUID();
		        }
		      } catch (err) {
		        // no-op
		      }
		      return `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
		    };

		    const getCommunityPresenceSessionId = () => {
		      if (communityPresenceSessionId) return communityPresenceSessionId;
		      try {
		        const stored = sessionStorage.getItem(COMMUNITY_PRESENCE_SESSION_KEY);
		        if (stored && String(stored).trim()) {
		          communityPresenceSessionId = String(stored).trim();
		          return communityPresenceSessionId;
		        }
		      } catch (err) {
		        // no-op
		      }
		      communityPresenceSessionId = createClientSessionId();
		      try {
		        sessionStorage.setItem(COMMUNITY_PRESENCE_SESSION_KEY, communityPresenceSessionId);
		      } catch (err) {
		        // no-op
		      }
		      return communityPresenceSessionId;
		    };

	    const getChatbotAlignedTtsCacheKey = (text, locale) =>
	      `${String(locale || '').trim().toLowerCase()}::${String(text || '').trim()}`;

	    const getChatbotAlignedTtsFromCache = (text, locale) => {
	      const key = getChatbotAlignedTtsCacheKey(text, locale);
	      if (!key || !chatbotAlignedTtsCache.has(key)) return null;
	      const cached = chatbotAlignedTtsCache.get(key);
	      chatbotAlignedTtsCache.delete(key);
	      chatbotAlignedTtsCache.set(key, cached);
	      return cached;
	    };

	    const storeChatbotAlignedTtsInCache = (text, locale, payload) => {
	      const key = getChatbotAlignedTtsCacheKey(text, locale);
	      if (!key || !payload) return;
	      chatbotAlignedTtsCache.set(key, payload);
	      while (chatbotAlignedTtsCache.size > CHATBOT_ALIGNED_TTS_CACHE_MAX_ITEMS) {
	        const oldest = chatbotAlignedTtsCache.keys().next();
	        if (oldest && !oldest.done) {
	          chatbotAlignedTtsCache.delete(oldest.value);
	        } else {
	          break;
	        }
	      }
	    };

	    const fetchChatbotAlignedTts = async (text, locale = 'en-US') => {
	      const expected = String(text || '').trim();
	      const normalizedLocale = String(locale || '').trim() || 'en-US';
	      if (!expected) return null;

	      const cached = getChatbotAlignedTtsFromCache(expected, normalizedLocale);
	      if (cached) return cached;

	      const endpoint = resolveAlignedTtsEndpoint();
	      if (!endpoint) return null;
	      const body = {
	        text: expected,
	        locale: normalizedLocale
	      };
	      const user = window.user;
	      if (user && user.id !== undefined && user.id !== null && String(user.id).trim()) {
	        body.user_id = String(user.id).trim();
	      }
	      const userName = getUserDisplayName(user || {});
	      if (userName) {
	        body.user_name = userName;
	      }

	      const response = await fetch(endpoint, {
	        method: 'POST',
	        headers: buildAlignedTtsHeaders(),
	        body: JSON.stringify(body)
	      });

	      if (!response.ok) {
	        let errorPayload = null;
	        try {
	          errorPayload = await response.json();
	        } catch (err) {
	          errorPayload = null;
	        }
	        applyChatbotAlignedTtsLimitStatusFromPayload(errorPayload);
	        return null;
	      }

	      const data = await response.json();
	      applyChatbotAlignedTtsLimitStatusFromPayload(data);
	      if (!data || data.ok !== true) return null;
	      if (typeof data.audio_url !== 'string' || !data.audio_url.trim()) return null;
	      storeChatbotAlignedTtsInCache(expected, normalizedLocale, data);
	      return data;
	    };

    const normalizeIncoming = (data, fallbackRole, options = {}) => {
      const messageMode = options.mode || chatMode;
      const viewerId = pickFirstText(options.viewerId);
      if (!data) return null;
      if (typeof data === 'string') {
        const text = normalizeChatText(data);
        if (!text) return null;
        return {
          id: '',
          clientMessageId: '',
          role: fallbackRole,
          text,
          audioUrl: '',
          audioKind: '',
          speakText: text,
          actorId: '',
          actorName: '',
          actorAvatar: '',
          actorApp: '',
          limitReached: false,
          tokenLimitDay: 0,
          usedTokensDay: 0,
          day: ''
        };
      }
      if (typeof data !== 'object') return null;
      const text = normalizeChatText(data.text || data.message || data.body || data.content);
      if (!text) return null;
      const actor =
        data.actor && typeof data.actor === 'object' ? data.actor : {};
      const actorId = pickFirstText(actor.id, actor.user_id, actor.userId);
      const actorName = pickFirstText(
        actor.displayName,
        actor.display_name,
        actor.name,
        data.user_name,
        data.userName,
        data.nickname
      );
      const actorAvatar = pickFirstText(actor.avatar, actor.image, actor.img);
      const actorApp = pickFirstText(actor.app, data.app);
      const role =
        messageMode === 'community'
          ? actorId && viewerId && actorId === viewerId
            ? 'user'
            : 'bot'
          : normalizeRole(data.role || data.sender || data.from, fallbackRole);
      const audioUrl = messageMode === 'community' ? '' : data.audio_url || data.audioUrl || '';
      const audioKind = messageMode === 'community' ? '' : String(data.audio_kind || data.audioKind || '').trim();
      const speakText =
        messageMode === 'community'
          ? ''
          : normalizeChatText(data.speakText || data.speak_text || text) || text;
      const limitReached = Boolean(
        data.limit_reached ||
        data.limitReached ||
        data.chatbot_disabled === 'daily_token_limit'
      );
      return {
        id: pickFirstText(data.id),
        clientMessageId: pickFirstText(
          data.client_message_id,
          data.clientMessageId,
          data.message_id,
          data.messageId
        ),
        role,
        text,
        audioUrl,
        audioKind,
        speakText,
        createdAt: pickFirstText(data.created_at, data.createdAt, data.published, data.timestamp),
        deliveredAt: pickFirstText(data.delivered_at, data.deliveredAt),
        deliveredUserId: pickFirstText(data.delivered_user_id, data.deliveredUserId),
        deliveredUuid: pickFirstText(data.delivered_uuid, data.deliveredUuid),
        actorId,
        actorName,
        actorAvatar,
        actorApp,
        limitReached,
        tokenLimitDay: Number(data.token_limit_day || data.tokenLimitDay || 0),
        usedTokensDay: Number(data.used_tokens_day || data.usedTokensDay || 0),
        day: typeof data.day === 'string' ? data.day : ''
      };
    };

    const normalizeAudioKind = (value) => {
      const raw = String(value || '').trim().toLowerCase();
      if (!raw) return '';
      if (raw === 'aws-polly' || raw === 'polly' || raw === 'tts-aligned') return 'polly';
      if (raw === 'blob' || raw === 'local' || raw === 'recorded') return 'local';
      if (raw === 'native' || raw === 'speech' || raw === 'web-speech') return 'native';
      return raw;
    };

    const sanitizeStoredAudioUrl = (value) => {
      const raw = typeof value === 'string' ? value.trim() : '';
      if (!raw || raw.startsWith('blob:')) return '';
      return raw;
    };

    const inferPlaybackSource = ({ audioUrl, audioKind }) => {
      const rawUrl = typeof audioUrl === 'string' ? audioUrl.trim() : '';
      if (!rawUrl) return 'native';
      const normalizedKind = normalizeAudioKind(audioKind);
      if (normalizedKind) return normalizedKind;
      if (rawUrl.startsWith('blob:')) return 'local';
      if (/tts-aligned/i.test(rawUrl)) return 'polly';
      return 'local';
    };

    const isPremiumUser = (user) => {
      if (!user || typeof user !== 'object') return false;
      const expiresRaw = user.expires_date || user.expiresDate || '';
      if (!expiresRaw) return false;
      const expires = new Date(expiresRaw);
      if (Number.isNaN(expires.getTime())) return false;
      return expires.getTime() > Date.now();
    };

    const isChatEnabledUser = (user) => {
      if (CHAT_ALWAYS_ON_FOR_TESTING) return true;
      if (!user || user.id === undefined || user.id === null) return false;
      if (!isPremiumUser(user)) return false;
      return isStoredChatTabEnabled();
    };

    const getUserDisplayName = (user) => {
      if (!user) return '';
      return user.name || user.first_name || user.email || user.social_id || '';
    };

    const getUserAvatar = (user) => {
      if (!user) return '';
      return user.image_local || user.image || '';
    };

    const isPublicAvatarUrl = (value) => {
      const url = pickFirstText(value);
      if (!url) return false;
      if (!/^https?:\/\//i.test(url)) return false;
      return !/(localhost|127\.0\.0\.1|_capacitor_file_)/i.test(url);
    };

    const getUserPublicAvatar = (user) => {
      if (!user) return '';
      if (typeof window.getUserAvatarRemoteCandidates === 'function') {
        const candidates = window.getUserAvatarRemoteCandidates(user);
        const match = (Array.isArray(candidates) ? candidates : []).find((entry) => isPublicAvatarUrl(entry));
        if (match) return String(match).trim();
      }
      const remote = pickFirstText(user.image);
      if (isPublicAvatarUrl(remote)) return remote;
      const local = pickFirstText(user.image_local);
      if (isPublicAvatarUrl(local)) return local;
      return '';
    };

    const cancelSimulatedReply = (mode) => {
      const targetMode = mode || chatMode;
      if (!replyTimers[targetMode]) {
        awaitingBot[targetMode] = false;
        return;
      }
      clearTimeout(replyTimers[targetMode]);
      replyTimers[targetMode] = null;
      awaitingBot[targetMode] = false;
    };

    const cancelAllSimulatedReplies = () => {
      Object.keys(replyTimers).forEach((mode) => cancelSimulatedReply(mode));
    };

    const escapeHintText = (value) =>
      String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const renderHintMarkup = (text) => {
      const escaped = escapeHintText(text);
      const recordLabel = escapeHintText(uiCopy.record || 'Record');
      const stopLabel = escapeHintText(uiCopy.stop || 'Stop');
      return escaped
        .replace(
          /\[record\]/g,
          `<span class="chat-hint-icon" aria-label="${recordLabel}"><ion-icon name="mic"></ion-icon></span>`
        )
        .replace(
          /\[stop\]/g,
          `<span class="chat-hint-icon" aria-label="${stopLabel}"><ion-icon name="stop"></ion-icon></span>`
        );
    };

    const setHint = (text) => {
      if (!hintEl) return;
      const rawText = String(text == null ? '' : text);
      hintEl.dataset.rawHint = rawText;
      hintEl.innerHTML = renderHintMarkup(rawText);
    };

    setHint(defaultHint);

    const getDefaultHintForMode = (mode = chatMode) =>
      mode === 'community'
        ? (communityView === 'dm' && !activeCommunityDmRoomId
            ? uiCopy.communitySelectChat || uiCopy.introCommunityDm || ''
            : '')
        : uiCopy.hintDefault;

    const updateCommunityPresenceUi = () => {
      if (!communityPresenceEl) return;
      const currentUser = window.user;
      const currentUserId =
        currentUser && currentUser.id !== undefined && currentUser.id !== null
          ? String(currentUser.id).trim()
          : '';
      if (chatMode !== 'community' || !isChatEnabledUser(currentUser) || !currentUserId) {
        communityPresenceEl.hidden = true;
        communityPresenceEl.textContent = '';
        return;
      }
      communityPresenceEl.hidden = false;
      communityPresenceEl.textContent = uiCopy.communityPresenceCount(
        tokenFmt.format(Math.max(0, Number(communityPresenceCount) || 0))
      );
    };

    const isCommunityPublicVisible = () =>
      currentAppTab === 'chat' && chatMode === 'community' && communityView === 'public';

    const isCommunityDmVisible = () =>
      currentAppTab === 'chat' && chatMode === 'community' && communityView === 'dm';

    const updateCommunityNavUnreadUi = (count = getCommunityTotalUnreadCount()) => {
      if (!modeToggle) return;
      const publicButton = modeToggle.querySelector('[data-mode="public"]');
      const dmButton = modeToggle.querySelector('[data-mode="private"]');
      const dmUnread = Math.max(0, Math.round(Number(count) || 0));
      const publicUnread = Math.max(0, Math.round(Number(communityPublicUnreadCount) || 0));
      if (publicButton) {
        const showPublicDot = publicUnread > 0 && !isCommunityPublicVisible();
        publicButton.classList.toggle('has-unread', showPublicDot);
      }
      if (dmButton) {
        const showDmDot = dmUnread > 0 && !isCommunityDmVisible();
        dmButton.classList.toggle('has-unread', showDmDot);
      }
    };

    const getCommunityRoomsEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityRoomsEndpoint === 'string'
        ? window.realtimeConfig.communityRoomsEndpoint.trim()
        : '';

    const getCommunityMessagesEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityMessagesEndpoint === 'string'
        ? window.realtimeConfig.communityMessagesEndpoint.trim()
        : '';

    const getCommunityDmRoomEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmRoomEndpoint === 'string'
        ? window.realtimeConfig.communityDmRoomEndpoint.trim()
        : '';

    const getCommunityDmReadEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmReadEndpoint === 'string'
        ? window.realtimeConfig.communityDmReadEndpoint.trim()
        : '';

    const getCommunityDmDeliveredEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmDeliveredEndpoint === 'string'
        ? window.realtimeConfig.communityDmDeliveredEndpoint.trim()
        : '';

    const getCommunityDmRequestsEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmRequestsEndpoint === 'string'
        ? window.realtimeConfig.communityDmRequestsEndpoint.trim()
        : '';

    const getCommunityDmRequestAcceptEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmRequestAcceptEndpoint === 'string'
        ? window.realtimeConfig.communityDmRequestAcceptEndpoint.trim()
        : '';

    const getCommunityDmRequestDeclineEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmRequestDeclineEndpoint === 'string'
        ? window.realtimeConfig.communityDmRequestDeclineEndpoint.trim()
        : '';

    const getCommunityDmRequestBlockEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmRequestBlockEndpoint === 'string'
        ? window.realtimeConfig.communityDmRequestBlockEndpoint.trim()
        : '';

    const getCommunityDmBlocksEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmBlocksEndpoint === 'string'
        ? window.realtimeConfig.communityDmBlocksEndpoint.trim()
        : '';

    const getCommunityDmUnblockEndpoint = () =>
      typeof (window.realtimeConfig || {}).communityDmUnblockEndpoint === 'string'
        ? window.realtimeConfig.communityDmUnblockEndpoint.trim()
        : '';

    const getCommunityUnreadStorageKey = (userId = lastUserId) => {
      const safeUserId =
        userId !== undefined && userId !== null ? String(userId).trim() : '';
      return safeUserId ? `${COMMUNITY_CHAT_UNREAD_STORAGE_PREFIX}${safeUserId}` : '';
    };

    const getCommunityPendingIncomingRequestCount = () =>
      communityDmRequests.reduce((total, request) => {
        if (!request || pickFirstText(request.status).toLowerCase() !== 'pending') return total;
        return total + 1;
      }, 0);

    const getCommunityTotalUnreadCount = () =>
      communityDmRooms.reduce(
        (total, room) => total + Math.max(0, Number(room && room.unreadCount) || 0),
        getCommunityPendingIncomingRequestCount()
      );

    const getCommunityOtherDmUnreadCount = () => {
      const activeRoomId = pickFirstText(activeCommunityDmRoomId);
      return communityDmRooms.reduce(
        (total, room) => {
          if (!room || pickFirstText(room.roomId) === activeRoomId) return total;
          return total + Math.max(0, Number(room.unreadCount) || 0);
        },
        getCommunityPendingIncomingRequestCount()
      );
    };

    const updateCommunityDmBackUnreadUi = () => {
      if (!communityDmBackBtn) return;
      const showUnreadDot =
        currentAppTab === 'chat' &&
        chatMode === 'community' &&
        communityView === 'dm' &&
        Boolean(activeCommunityDmRoomId) &&
        getCommunityOtherDmUnreadCount() > 0;
      communityDmBackBtn.classList.toggle('has-unread', showUnreadDot);
    };

    const setCommunityPublicUnreadCount = (count, { sync = true } = {}) => {
      communityPublicUnreadCount = Math.max(0, Math.round(Number(count) || 0));
      if (sync) syncCommunityUnreadIndicators();
      return communityPublicUnreadCount;
    };

    const syncCommunityUnreadIndicators = (userId = lastUserId) => {
      if (!isCommunityFeatureEnabled()) {
        updateCommunityNavUnreadUi(0);
        updateCommunityDmBackUnreadUi();
        const storageKey = getCommunityUnreadStorageKey(userId);
        try {
          if (storageKey) {
            localStorage.setItem(
              storageKey,
              JSON.stringify({
                count: 0,
                dmUnread: 0,
                publicUnread: 0,
                showTabDot: false
              })
            );
          }
        } catch (err) {
          // no-op
        }
        window.dispatchEvent(
          new CustomEvent('app:chat-unread-change', {
            detail: {
              userId: userId !== undefined && userId !== null ? String(userId) : '',
              count: 0,
              dmUnread: 0,
              publicUnread: 0,
              showTabDot: false
            }
          })
        );
        return 0;
      }
      const dmUnread = getCommunityTotalUnreadCount();
      const publicUnread = Math.max(0, Number(communityPublicUnreadCount) || 0);
      updateCommunityNavUnreadUi(dmUnread);
      updateCommunityDmBackUnreadUi();
      const showTabDot =
        (publicUnread > 0 && !isCommunityPublicVisible()) || (dmUnread > 0 && !isCommunityDmVisible());
      const count = dmUnread + publicUnread;
      const storageKey = getCommunityUnreadStorageKey(userId);
      try {
        if (storageKey) {
          localStorage.setItem(
            storageKey,
            JSON.stringify({
              count,
              dmUnread,
              publicUnread,
              showTabDot
            })
          );
        }
      } catch (err) {
        // no-op
      }
      window.dispatchEvent(
        new CustomEvent('app:chat-unread-change', {
          detail: {
            userId: userId !== undefined && userId !== null ? String(userId) : '',
            count,
            dmUnread,
            publicUnread,
            showTabDot
          }
        })
      );
      return count;
    };

    const syncCommunityUnreadStateForCurrentView = () => {
      if (isCommunityPublicVisible()) {
        setCommunityPublicUnreadCount(0);
        return;
      }
      if (isCommunityDmVisible() && activeCommunityDmRoomId) {
        syncVisibleCommunityDmReadState(activeCommunityDmRoomId, { silent: true }).catch(() => {});
        return;
      }
      syncCommunityUnreadIndicators();
    };

    const resetCommunityUnreadIndicators = (userId = lastUserId) => {
      communityPublicUnreadCount = 0;
      communityDmRooms = communityDmRooms.map((room) => (room ? { ...room, unreadCount: 0 } : room));
      return syncCommunityUnreadIndicators(userId);
    };

    const sortCommunityDmRooms = () => {
      communityDmRooms.sort((left, right) => {
        const leftTs = Date.parse((left && left.lastMessageAt) || '');
        const rightTs = Date.parse((right && right.lastMessageAt) || '');
        const safeLeft = Number.isFinite(leftTs) ? leftTs : 0;
        const safeRight = Number.isFinite(rightTs) ? rightTs : 0;
        return safeRight - safeLeft;
      });
    };

    const resolveCommunityDmPrefsKey = (userId = lastUserId) =>
      `${COMMUNITY_DM_ROOM_PREFS_PREFIX}${pickFirstText(userId, 'anon')}`;

    const normalizeStoredRoomStateMap = (value) => {
      if (!value || typeof value !== 'object') return {};
      return Object.entries(value).reduce((out, [roomId, timestamp]) => {
        const safeRoomId = pickFirstText(roomId);
        const safeTimestamp = Math.max(0, Math.round(Number(timestamp) || 0));
        if (safeRoomId && safeTimestamp > 0) {
          out[safeRoomId] = safeTimestamp;
        }
        return out;
      }, {});
    };

    const readStoredCommunityDmPrefs = (userId = lastUserId) => {
      try {
        const raw = localStorage.getItem(resolveCommunityDmPrefsKey(userId));
        if (!raw) {
          return { archived: {}, deleted: {}, showArchived: false };
        }
        const parsed = JSON.parse(raw);
        return {
          archived: normalizeStoredRoomStateMap(parsed && parsed.archived),
          deleted: normalizeStoredRoomStateMap(parsed && parsed.deleted),
          showArchived: parsed && parsed.showArchived === true
        };
      } catch (err) {
        return { archived: {}, deleted: {}, showArchived: false };
      }
    };

    const persistCommunityDmPrefs = () => {
      try {
        localStorage.setItem(
          resolveCommunityDmPrefsKey(),
          JSON.stringify({
            archived: communityDmArchivedMap,
            deleted: communityDmDeletedMap,
            showArchived: communityDmShowArchived === true
          })
        );
      } catch (err) {
        // no-op
      }
    };

    const loadCommunityDmPrefs = (userId = lastUserId) => {
      const prefs = readStoredCommunityDmPrefs(userId);
      communityDmArchivedMap = prefs.archived;
      communityDmDeletedMap = prefs.deleted;
      communityDmShowArchived = prefs.showArchived === true;
      communityDmManageMode = false;
      if (communityArchivedToggleEl) {
        communityArchivedToggleEl.checked = communityDmShowArchived;
      }
      return prefs;
    };

    const resolveCommunityDmPendingRequestsKey = (userId = lastUserId) =>
      `${COMMUNITY_DM_PENDING_REQUESTS_PREFIX}${pickFirstText(userId, 'anon')}`;

    const normalizeStoredCommunityDmPendingRequests = (value) => {
      if (!value || typeof value !== 'object') return {};
      return Object.entries(value).reduce((out, [peerId, entry]) => {
        const safePeerId = pickFirstText(peerId, entry && entry.peerUserId, entry && entry.peer_id);
        if (!safePeerId) return out;
        out[safePeerId] = {
          peerUserId: safePeerId,
          requestId: pickFirstText(entry && entry.requestId, entry && entry.request_id),
          peerName: pickFirstText(entry && entry.peerName, entry && entry.peer_name),
          createdAt: Math.max(0, Math.round(Number((entry && entry.createdAt) || entry && entry.ts || Date.now()) || 0))
        };
        return out;
      }, {});
    };

    const readStoredCommunityDmPendingRequests = (userId = lastUserId) => {
      try {
        const raw = localStorage.getItem(resolveCommunityDmPendingRequestsKey(userId));
        if (!raw) return {};
        return normalizeStoredCommunityDmPendingRequests(JSON.parse(raw));
      } catch (err) {
        return {};
      }
    };

    const persistCommunityDmPendingRequests = () => {
      try {
        localStorage.setItem(
          resolveCommunityDmPendingRequestsKey(),
          JSON.stringify(communityDmPendingRequestsMap || {})
        );
      } catch (err) {
        // no-op
      }
    };

    const loadCommunityDmPendingRequests = (userId = lastUserId) => {
      communityDmPendingRequestsMap = readStoredCommunityDmPendingRequests(userId);
      return communityDmPendingRequestsMap;
    };

    const hasCommunityDmPendingRequest = (peerUserId) =>
      Boolean(communityDmPendingRequestsMap[pickFirstText(peerUserId)]);

    const upsertCommunityDmPendingRequest = ({ peerUserId, requestId = '', peerName = '' } = {}) => {
      const safePeerId = pickFirstText(peerUserId);
      if (!safePeerId) return null;
      const existing = communityDmPendingRequestsMap[safePeerId] || {};
      communityDmPendingRequestsMap = {
        ...communityDmPendingRequestsMap,
        [safePeerId]: {
          peerUserId: safePeerId,
          requestId: pickFirstText(requestId, existing.requestId),
          peerName: pickFirstText(peerName, existing.peerName),
          createdAt: Date.now()
        }
      };
      persistCommunityDmPendingRequests();
      return communityDmPendingRequestsMap[safePeerId];
    };

    const removeCommunityDmPendingRequestByPeer = (peerUserId) => {
      const safePeerId = pickFirstText(peerUserId);
      if (!safePeerId || !communityDmPendingRequestsMap[safePeerId]) return false;
      const nextMap = { ...communityDmPendingRequestsMap };
      delete nextMap[safePeerId];
      communityDmPendingRequestsMap = nextMap;
      persistCommunityDmPendingRequests();
      return true;
    };

    const removeCommunityDmPendingRequestByRequestId = (requestId) => {
      const safeRequestId = pickFirstText(requestId);
      if (!safeRequestId) return false;
      const match = Object.values(communityDmPendingRequestsMap).find(
        (entry) => pickFirstText(entry && entry.requestId) === safeRequestId
      );
      return match ? removeCommunityDmPendingRequestByPeer(match.peerUserId) : false;
    };

    const reconcileCommunityDmPendingRequests = () => {
      let changed = false;
      Object.keys(communityDmPendingRequestsMap).forEach((peerUserId) => {
        const hasRoom = communityDmRooms.some(
          (room) => pickFirstText(room && room.peer && room.peer.id) === peerUserId
        );
        if (hasRoom) {
          changed = removeCommunityDmPendingRequestByPeer(peerUserId) || changed;
        }
      });
      return changed;
    };

    const clearCommunityDmPendingRequestFromData = (data) => {
      const currentUserId = pickFirstText(lastUserId);
      let changed = removeCommunityDmPendingRequestByRequestId(
        pickFirstText(data && (data.request_id || data.requestId))
      );
      const room = normalizeCommunityRoom(data && data.room);
      if (room && room.peer && room.peer.id) {
        changed = removeCommunityDmPendingRequestByPeer(room.peer.id) || changed;
      }
      [
        pickFirstText(data && (data.peer_user_id || data.peerUserId)),
        pickFirstText(data && (data.from_user_id || data.fromUserId)),
        pickFirstText(data && (data.to_user_id || data.toUserId)),
        pickFirstText(data && (data.user_id || data.userId))
      ]
        .filter((peerUserId) => peerUserId && peerUserId !== currentUserId)
        .forEach((peerUserId) => {
          changed = removeCommunityDmPendingRequestByPeer(peerUserId) || changed;
        });
      return changed;
    };

    const getCommunityRoomArchivedAt = (roomId) =>
      Math.max(0, Number(communityDmArchivedMap[pickFirstText(roomId)] || 0) || 0);

    const getCommunityRoomDeletedAt = (roomId) =>
      Math.max(0, Number(communityDmDeletedMap[pickFirstText(roomId)] || 0) || 0);

    const isCommunityRoomArchived = (roomId) => getCommunityRoomArchivedAt(roomId) > 0;

    const isCommunityRoomDeleted = (roomId) => getCommunityRoomDeletedAt(roomId) > 0;

    const getCommunityRoomActivityAt = (room) => {
      const ts = Date.parse(pickFirstText(room && room.lastMessageAt));
      return Number.isFinite(ts) ? ts : 0;
    };

    const clearCommunityRoomLocalState = (roomId, options = {}) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return false;
      let changed = false;
      if (options.deleted !== false && communityDmDeletedMap[safeRoomId]) {
        delete communityDmDeletedMap[safeRoomId];
        changed = true;
      }
      if (options.archived !== false && communityDmArchivedMap[safeRoomId]) {
        delete communityDmArchivedMap[safeRoomId];
        changed = true;
      }
      if (changed) {
        persistCommunityDmPrefs();
      }
      return changed;
    };

    const maybeRestoreCommunityRoomVisibility = (room) => {
      const safeRoomId = pickFirstText(room && room.roomId);
      if (!safeRoomId) return false;
      const activityAt = getCommunityRoomActivityAt(room);
      const archivedAt = getCommunityRoomArchivedAt(safeRoomId);
      const deletedAt = getCommunityRoomDeletedAt(safeRoomId);
      let changed = false;
      if (deletedAt > 0 && activityAt > 0 && activityAt > deletedAt) {
        delete communityDmDeletedMap[safeRoomId];
        changed = true;
      }
      if (archivedAt > 0 && activityAt > 0 && activityAt > archivedAt) {
        delete communityDmArchivedMap[safeRoomId];
        changed = true;
      }
      if (changed) {
        persistCommunityDmPrefs();
      }
      return changed;
    };

    const archiveCommunityRoomLocally = (roomId) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return false;
      communityDmArchivedMap[safeRoomId] = Date.now();
      if (communityDmDeletedMap[safeRoomId]) {
        delete communityDmDeletedMap[safeRoomId];
      }
      persistCommunityDmPrefs();
      return true;
    };

    const restoreCommunityRoomLocally = (roomId) =>
      clearCommunityRoomLocalState(roomId, { archived: true, deleted: true });

    const deleteCommunityRoomLocally = (roomId) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return false;
      communityDmDeletedMap[safeRoomId] = Date.now();
      if (communityDmArchivedMap[safeRoomId]) {
        delete communityDmArchivedMap[safeRoomId];
      }
      delete communityDmThreads[safeRoomId];
      if (activeCommunityDmRoomId === safeRoomId) {
        closeCommunityDmRoom();
      }
      persistCommunityDmPrefs();
      return true;
    };

    const getRenderableCommunityDmRooms = () => {
      const showArchived = communityDmManageMode && communityDmShowArchived;
      return communityDmRooms
        .filter((room) => {
          if (!room || !room.roomId) return false;
          if (isCommunityRoomDeleted(room.roomId)) return false;
          if (isCommunityRoomArchived(room.roomId) && !showArchived) return false;
          return true;
        })
        .slice()
        .sort((left, right) => {
          const leftArchived = isCommunityRoomArchived(left && left.roomId) ? 1 : 0;
          const rightArchived = isCommunityRoomArchived(right && right.roomId) ? 1 : 0;
          if (leftArchived !== rightArchived) {
            return leftArchived - rightArchived;
          }
          return getCommunityRoomActivityAt(right) - getCommunityRoomActivityAt(left);
        });
    };

    const normalizeCommunityRoom = (value) => {
      if (!value || typeof value !== 'object') return null;
      const roomId = pickFirstText(value.room_id, value.roomId);
      const channel = pickFirstText(value.channel);
      if (!roomId || !channel) return null;
      const participants = Array.isArray(value.participants)
        ? value.participants
            .map((participant) => {
              if (!participant || typeof participant !== 'object') return null;
              const participantId = pickFirstText(participant.id, participant.user_id, participant.userId);
              if (!participantId) return null;
              return {
                id: participantId,
                name: pickFirstText(participant.name, participant.displayName, participant.email),
                avatar: pickFirstText(participant.avatar, participant.image, participant.img),
                premium: participant.premium === true
              };
            })
            .filter(Boolean)
        : [];
      const peerRaw = value.peer && typeof value.peer === 'object' ? value.peer : null;
      const peerId = pickFirstText(
        peerRaw && (peerRaw.id || peerRaw.user_id || peerRaw.userId),
        participants.find((participant) => participant.id !== (lastUserId || ''))?.id
      );
      const peer =
        (peerRaw || participants.find((participant) => participant.id === peerId) || {
          id: peerId,
          name: '',
          avatar: '',
          premium: false
        });
      return {
        roomId,
        channel,
        roomType: 'dm',
        participants,
        peer: {
          id: pickFirstText(peer.id, peer.user_id, peer.userId),
          name: pickFirstText(peer.name, peer.displayName, peer.email),
          avatar: pickFirstText(peer.avatar, peer.image, peer.img),
          premium: peer.premium === true
        },
        lastMessagePreview: pickFirstText(value.last_message_preview, value.lastMessagePreview),
        lastMessageAt: pickFirstText(value.last_message_at, value.lastMessageAt, value.updated_at, value.updatedAt),
        lastMessageActorId: pickFirstText(value.last_message_actor_id, value.lastMessageActorId),
        lastMessageActorName: pickFirstText(value.last_message_actor_name, value.lastMessageActorName),
        unreadCount: Math.max(0, Math.round(Number(value.unread_count || value.unreadCount || 0) || 0))
      };
    };

    const normalizeCommunityDmRequest = (value) => {
      if (!value || typeof value !== 'object') return null;
      const requestId = pickFirstText(value.request_id, value.requestId, value.id);
      const fromUser =
        value.from_user && typeof value.from_user === 'object'
          ? value.from_user
          : value.actor && typeof value.actor === 'object'
            ? value.actor
            : value.peer && typeof value.peer === 'object'
              ? value.peer
              : value;
      const toUser =
        value.to_user && typeof value.to_user === 'object'
          ? value.to_user
          : value.target && typeof value.target === 'object'
            ? value.target
            : value.recipient && typeof value.recipient === 'object'
              ? value.recipient
              : null;
      const fromUserId = pickFirstText(
        value.from_user_id,
        value.fromUserId,
        fromUser && (fromUser.id || fromUser.user_id || fromUser.userId)
      );
      const toUserId = pickFirstText(
        value.to_user_id,
        value.toUserId,
        toUser && (toUser.id || toUser.user_id || toUser.userId)
      );
      if (!requestId || !fromUserId) return null;
      return {
        requestId,
        status: pickFirstText(value.status, 'pending').toLowerCase(),
        direction: pickFirstText(value.direction).toLowerCase(),
        fromUserId,
        toUserId,
        fromUser: {
          id: fromUserId,
          name: pickFirstText(
            fromUser && fromUser.name,
            fromUser && fromUser.display_name,
            fromUser && fromUser.displayName,
            fromUser && fromUser.user_name,
            fromUser && fromUser.userName,
            fromUser && fromUser.email,
            value.from_user_name,
            value.fromUserName,
            value.from_user_display_name,
            value.fromUserDisplayName,
            value.from_user_email,
            value.fromUserEmail
          ),
          avatar: pickFirstText(
            fromUser &&
              (fromUser.avatar ||
                fromUser.image ||
                fromUser.img ||
                fromUser.public_avatar ||
                fromUser.publicAvatar),
            value.from_user_avatar,
            value.fromUserAvatar,
            value.from_user_public_avatar,
            value.fromUserPublicAvatar
          ),
          premium:
            (fromUser && fromUser.premium === true) ||
            value.from_user_premium === true ||
            value.fromUserPremium === true
        },
        toUser: {
          id: toUserId,
          name: pickFirstText(
            toUser && toUser.name,
            toUser && toUser.display_name,
            toUser && toUser.displayName,
            toUser && toUser.user_name,
            toUser && toUser.userName,
            toUser && toUser.email,
            value.to_user_name,
            value.toUserName,
            value.to_user_display_name,
            value.toUserDisplayName,
            value.to_user_email,
            value.toUserEmail
          ),
          avatar: pickFirstText(
            toUser &&
              (toUser.avatar ||
                toUser.image ||
                toUser.img ||
                toUser.public_avatar ||
                toUser.publicAvatar),
            value.to_user_avatar,
            value.toUserAvatar,
            value.to_user_public_avatar,
            value.toUserPublicAvatar
          ),
          premium:
            (toUser && toUser.premium === true) ||
            value.to_user_premium === true ||
            value.toUserPremium === true
        },
        initialText: pickFirstText(value.initial_text, value.initialText, value.text, value.message),
        createdAt: pickFirstText(value.created_at, value.createdAt),
        room: normalizeCommunityRoom(value.room),
        resolution: pickFirstText(value.resolution, value.action).toLowerCase()
      };
    };

    const normalizeCommunityDmBlock = (value) => {
      if (!value || typeof value !== 'object') return null;
      const peerUserId = pickFirstText(
        value.blocked_user_id,
        value.blockedUserId,
        value.peer_user_id,
        value.peerUserId
      );
      if (!peerUserId) return null;
      return {
        peerUserId,
        createdAt: pickFirstText(value.created_at, value.createdAt),
        updatedAt: pickFirstText(value.updated_at, value.updatedAt)
      };
    };

    const sortCommunityDmRequests = () => {
      communityDmRequests.sort((left, right) => {
        const leftTs = Date.parse((left && left.createdAt) || '');
        const rightTs = Date.parse((right && right.createdAt) || '');
        const safeLeft = Number.isFinite(leftTs) ? leftTs : 0;
        const safeRight = Number.isFinite(rightTs) ? rightTs : 0;
        return safeRight - safeLeft;
      });
    };

    const upsertCommunityDmRequest = (request) => {
      const normalized = normalizeCommunityDmRequest(request);
      if (!normalized) return null;
      const index = communityDmRequests.findIndex(
        (entry) => entry && entry.requestId === normalized.requestId
      );
      if (index >= 0) {
        communityDmRequests[index] = {
          ...communityDmRequests[index],
          ...normalized,
          fromUser: {
            ...(communityDmRequests[index].fromUser || {}),
            ...(normalized.fromUser || {})
          },
          toUser: {
            ...(communityDmRequests[index].toUser || {}),
            ...(normalized.toUser || {})
          }
        };
      } else {
        communityDmRequests.push(normalized);
      }
      sortCommunityDmRequests();
      return normalized;
    };

    const removeCommunityDmRequest = (requestId) => {
      const safeRequestId = pickFirstText(requestId);
      if (!safeRequestId) return false;
      const previousLength = communityDmRequests.length;
      communityDmRequests = communityDmRequests.filter(
        (entry) => !entry || entry.requestId !== safeRequestId
      );
      return communityDmRequests.length !== previousLength;
    };

    const removeCommunityDmRequestsByPeer = (peerUserId) => {
      const safePeerUserId = pickFirstText(peerUserId);
      const currentUserId = pickFirstText(lastUserId);
      if (!safePeerUserId || !currentUserId) return false;
      const previousLength = communityDmRequests.length;
      communityDmRequests = communityDmRequests.filter((entry) => {
        if (!entry) return false;
        const fromUserId = pickFirstText(entry.fromUser && entry.fromUser.id, entry.fromUserId);
        const toUserId = pickFirstText(entry.toUser && entry.toUser.id, entry.toUserId);
        const matchesPair =
          (fromUserId === safePeerUserId && toUserId === currentUserId) ||
          (fromUserId === currentUserId && toUserId === safePeerUserId);
        return !matchesPair;
      });
      return communityDmRequests.length !== previousLength;
    };

    const formatCommunityCopyWithName = (template, name) =>
      String(template || '').replace('{name}', pickFirstText(name, uiCopy.communityNoPeerName));

    const sanitizeCommunityPeerLabel = (label, userId = '') => {
      const safeLabel = pickFirstText(label);
      const safeUserId = pickFirstText(userId);
      if (!safeLabel) return '';
      if (safeUserId && safeLabel === safeUserId) return '';
      return safeLabel;
    };

    const getCommunityRequestPeer = (request) => {
      const fromUserId = pickFirstText(
        request && request.fromUser && request.fromUser.id,
        request && request.fromUserId
      );
      const presenceUser = getCommunityPresenceUser(fromUserId);
      return {
        id: fromUserId,
        name: pickFirstText(
          sanitizeCommunityPeerLabel(request && request.fromUser && request.fromUser.name, fromUserId),
          sanitizeCommunityPeerLabel(
            presenceUser && (presenceUser.name || presenceUser.displayName || presenceUser.email),
            fromUserId
          ),
          uiCopy.communityNoPeerName
        ),
        avatar: pickFirstText(
          request && request.fromUser && request.fromUser.avatar,
          presenceUser && presenceUser.avatar
        ),
        premium:
          (request && request.fromUser && request.fromUser.premium === true) ||
          (presenceUser && presenceUser.premium === true)
      };
    };

    const getCommunityRequestLabel = (request) => {
      const requestPeer = getCommunityRequestPeer(request);
      const peerLabel = pickFirstText(requestPeer && requestPeer.name, uiCopy.communityNoPeerName);
      return formatCommunityCopyWithName(uiCopy.communityRequestIncomingLabel, peerLabel) || peerLabel;
    };

    const findCommunityDmRequestByPeer = (peerUserId, options = {}) => {
      const safePeerUserId = pickFirstText(peerUserId);
      if (!safePeerUserId) return null;
      const direction = pickFirstText(options.direction, 'any').toLowerCase();
      const status = pickFirstText(options.status, 'pending').toLowerCase();
      return (
        communityDmRequests.find((request) => {
          if (!request) return false;
          const requestStatus = pickFirstText(request.status).toLowerCase();
          if (status && status !== 'any' && requestStatus !== status) return false;
          const fromUserId = pickFirstText(request.fromUser && request.fromUser.id, request.fromUserId);
          const toUserId = pickFirstText(request.toUser && request.toUser.id, request.toUserId);
          const isIncoming = fromUserId === safePeerUserId && toUserId === pickFirstText(lastUserId);
          const isOutgoing = toUserId === safePeerUserId && fromUserId === pickFirstText(lastUserId);
          if (direction === 'incoming') return isIncoming;
          if (direction === 'outgoing') return isOutgoing;
          return isIncoming || isOutgoing;
        }) || null
      );
    };

    const syncCommunityDmPendingRequestsFromServer = (requests) => {
      const nextMap = {};
      (Array.isArray(requests) ? requests : []).forEach((request) => {
        if (!request) return;
        const peerUserId = pickFirstText(request.toUser && request.toUser.id, request.toUserId);
        if (!peerUserId) return;
        nextMap[peerUserId] = {
          peerUserId,
          requestId: pickFirstText(request.requestId),
          peerName: pickFirstText(request.toUser && request.toUser.name),
          createdAt: Date.parse(pickFirstText(request.createdAt)) || Date.now()
        };
      });
      communityDmPendingRequestsMap = nextMap;
      persistCommunityDmPendingRequests();
      return nextMap;
    };

    const syncCommunityDmBlocksFromServer = (blocks) => {
      const nextMap = {};
      (Array.isArray(blocks) ? blocks : []).forEach((block) => {
        const normalized = normalizeCommunityDmBlock(block);
        if (!normalized || !normalized.peerUserId) return;
        nextMap[normalized.peerUserId] = normalized;
      });
      communityDmBlockedMap = nextMap;
      return nextMap;
    };

    const isCommunityPeerBlocked = (peerUserId) =>
      Boolean(communityDmBlockedMap[pickFirstText(peerUserId)]);

    const loadCommunityDmBlocks = async ({ force = false } = {}) => {
      const endpoint = getCommunityDmBlocksEndpoint();
      const currentUserId = pickFirstText(lastUserId, window.user && window.user.id);
      if (!endpoint || !currentUserId) return false;
      if (communityBlocksLoading) return false;
      if (communityBlocksLoaded && !force) return true;
      communityBlocksLoading = true;
      try {
        const url = new URL(endpoint, window.location.origin);
        url.searchParams.set('user_id', currentUserId);
        const response = await fetch(url.toString(), {
          method: 'GET',
          headers: buildRealtimeStateHeaders({ Accept: 'application/json' })
        });
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          throw new Error(`community_dm_blocks_${response.status}`);
        }
        const data = await response.json();
        syncCommunityDmBlocksFromServer(data && data.blocks);
        communityBlocksLoaded = true;
        renderCommunityLists();
        return true;
      } catch (err) {
        console.warn('[chat] community dm blocks error', err);
        communityDmBlockedMap = {};
        renderCommunityLists();
        return false;
      } finally {
        communityBlocksLoading = false;
      }
    };

    const updateCommunityDmPeerBlockStatus = async (peer, blocked) => {
      const shouldBlock = blocked !== false;
      const endpoint = shouldBlock ? getCommunityDmBlocksEndpoint() : getCommunityDmUnblockEndpoint();
      const currentUser = window.user;
      const currentUserId =
        currentUser && currentUser.id !== undefined && currentUser.id !== null
          ? String(currentUser.id).trim()
          : '';
      const peerUserId = pickFirstText(peer && (peer.id || peer.user_id || peer.userId));
      if (!endpoint || !currentUserId || !peerUserId) {
        return { ok: false, reason: 'invalid' };
      }
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: buildRealtimeStateHeaders({
            'Content-Type': 'application/json',
            Accept: 'application/json'
          }),
          body: JSON.stringify({
            uuid: getClientUuid(),
            platform: getClientPlatform(),
            user_id: currentUserId,
            user_name: getUserDisplayName(currentUser),
            avatar: getUserPublicAvatar(currentUser),
            app: 'cursoingles',
            peer_user_id: peerUserId,
            peer_name: pickFirstText(peer && peer.name),
            peer_avatar: pickFirstText(peer && peer.avatar)
          })
        });
        let data = null;
        try {
          data = await response.json();
        } catch (err) {
          data = null;
        }
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          return {
            ok: false,
            reason: pickFirstText(data && (data.reason || data.error)),
            status: response.status,
            data
          };
        }
        if (shouldBlock) {
          communityDmBlockedMap = {
            ...communityDmBlockedMap,
            [peerUserId]:
              normalizeCommunityDmBlock(data && data.block) || {
                peerUserId,
                updatedAt: new Date().toISOString()
              }
          };
          removeCommunityDmPendingRequestByPeer(peerUserId);
          removeCommunityDmRequestsByPeer(peerUserId);
        } else if (communityDmBlockedMap[peerUserId]) {
          const nextMap = { ...communityDmBlockedMap };
          delete nextMap[peerUserId];
          communityDmBlockedMap = nextMap;
        }
        syncCommunityUnreadIndicators();
        renderCommunityLists();
        loadCommunityDmBlocks({ force: true }).catch(() => {});
        loadCommunityDmRequests({ force: true, silent: true }).catch(() => {});
        return {
          ok: !data || data.ok !== false,
          blocked: shouldBlock,
          block: normalizeCommunityDmBlock(data && data.block),
          data
        };
      } catch (err) {
        console.warn('[chat] community dm block update error', err);
        return { ok: false, reason: 'network_error' };
      }
    };

    const loadCommunityDmRequests = async ({ force = false, silent = false } = {}) => {
      const endpoint = getCommunityDmRequestsEndpoint();
      const currentUserId = pickFirstText(lastUserId);
      if (!endpoint || !currentUserId) return false;
      if (communityRequestsLoading) return false;
      if (communityRequestsLoaded && !force) return true;
      communityRequestsLoading = true;
      communityRequestsLoadingVisible = !silent && !communityRequestsLoaded && !communityDmRequests.length;
      if (communityRequestsLoadingVisible) {
        renderCommunityLists();
      }
      try {
        const buildRequestsUrl = (scope) => {
          const url = new URL(endpoint, window.location.origin);
          url.searchParams.set('user_id', currentUserId);
          url.searchParams.set('scope', scope);
          url.searchParams.set('status', 'pending');
          return url.toString();
        };
        const [incomingResponse, outgoingResponse] = await Promise.all([
          fetch(buildRequestsUrl('incoming'), {
            method: 'GET',
            headers: buildRealtimeStateHeaders({ Accept: 'application/json' })
          }),
          fetch(buildRequestsUrl('outgoing'), {
            method: 'GET',
            headers: buildRealtimeStateHeaders({ Accept: 'application/json' })
          })
        ]);
        if (!incomingResponse.ok || !outgoingResponse.ok) {
          if (incomingResponse.status === 403 || outgoingResponse.status === 403) {
            handleCommunityAccessDenied();
          }
          throw new Error(
            `community_dm_requests_${incomingResponse.ok ? outgoingResponse.status : incomingResponse.status}`
          );
        }
        const [incomingData, outgoingData] = await Promise.all([
          incomingResponse.json(),
          outgoingResponse.json()
        ]);
        communityDmRequests = Array.isArray(incomingData && incomingData.requests)
          ? incomingData.requests.map(normalizeCommunityDmRequest).filter(Boolean)
          : [];
        const outgoingRequests = Array.isArray(outgoingData && outgoingData.requests)
          ? outgoingData.requests.map(normalizeCommunityDmRequest).filter(Boolean)
          : [];
        syncCommunityDmPendingRequestsFromServer(outgoingRequests);
        sortCommunityDmRequests();
        communityRequestsLoaded = true;
        if (!silent) {
          renderCommunityLists();
        }
        return true;
      } catch (err) {
        console.warn('[chat] community dm requests error', err);
        communityDmRequests = [];
        if (!silent) {
          renderCommunityLists();
        }
        return false;
      } finally {
        communityRequestsLoading = false;
        communityRequestsLoadingVisible = false;
        if (!silent) {
          renderCommunityLists();
        }
        syncCommunityUnreadIndicators();
      }
    };

    const promptCommunityDmRequestText = async (peer) => {
      const peerLabel = pickFirstText(peer && peer.name, peer && peer.id, uiCopy.communityNoPeerName);
      const title = uiCopy.communityRequestPromptTitle;
      const message = formatCommunityCopyWithName(uiCopy.communityRequestPromptMessage, peerLabel);
      const placeholder = uiCopy.communityRequestPlaceholder;
      if (!window.customElements || typeof window.customElements.get !== 'function') {
        return window.prompt(`${title}\n\n${message}`, '') || '';
      }
      const hasIonAlert = window.customElements.get('ion-alert');
      if (!hasIonAlert) {
        return window.prompt(`${title}\n\n${message}`, '') || '';
      }
      const alert = document.createElement('ion-alert');
      alert.header = title;
      alert.message = message;
      alert.inputs = [
        {
          name: 'text',
          type: 'textarea',
          placeholder
        }
      ];
      alert.buttons = [
        {
          text: uiCopy.cancel || 'Cancel',
          role: 'cancel'
        },
        {
          text: uiCopy.communityRequestSend,
          role: 'confirm'
        }
      ];
      document.body.appendChild(alert);
      await alert.present();
      const result = await alert.onDidDismiss();
      alert.remove();
      if (!result || result.role !== 'confirm') return '';
      const values = result.data && result.data.values ? result.data.values : {};
      return normalizeChatText(values && values.text);
    };

    const createCommunityDmRequest = async (peer, text) => {
      const endpoint = getCommunityDmRequestsEndpoint();
      const currentUser = window.user;
      const currentUserId =
        currentUser && currentUser.id !== undefined && currentUser.id !== null
          ? String(currentUser.id).trim()
          : '';
      const peerUserId = pickFirstText(peer && (peer.id || peer.user_id || peer.userId));
      const safeText = normalizeChatText(text);
      if (!endpoint || !currentUserId || !peerUserId || !safeText) {
        return { ok: false, reason: 'invalid' };
      }
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: buildRealtimeStateHeaders({
            'Content-Type': 'application/json',
            Accept: 'application/json'
          }),
          body: JSON.stringify({
            uuid: getClientUuid(),
            platform: getClientPlatform(),
            user_id: currentUserId,
            user_name: getUserDisplayName(currentUser),
            avatar: getUserPublicAvatar(currentUser),
            app: 'cursoingles',
            premium: isPremiumUser(currentUser),
            peer_user_id: peerUserId,
            peer_name: pickFirstText(peer && peer.name),
            peer_avatar: pickFirstText(peer && peer.avatar),
            initial_text: safeText
          })
        });
        let data = null;
        try {
          data = await response.json();
        } catch (err) {
          data = null;
        }
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          return {
            ok: false,
            reason: pickFirstText(data && (data.reason || data.error)),
            status: response.status,
            data
          };
        }
        return {
          ok: !data || data.ok !== false,
          room: normalizeCommunityRoom(data && data.room),
          request: normalizeCommunityDmRequest(data && data.request),
          data
        };
      } catch (err) {
        console.warn('[chat] community dm request create error', err);
        return { ok: false, reason: 'network_error' };
      }
    };

    const resolveCommunityDmRequest = async (request, action) => {
      const normalizedAction = action === 'block' ? 'block' : action === 'decline' ? 'decline' : 'accept';
      const endpoint =
        normalizedAction === 'accept'
          ? getCommunityDmRequestAcceptEndpoint()
          : normalizedAction === 'decline'
            ? getCommunityDmRequestDeclineEndpoint()
            : getCommunityDmRequestBlockEndpoint();
      const currentUserId = pickFirstText(lastUserId);
      const safeRequestId = pickFirstText(request && request.requestId);
      if (!endpoint || !currentUserId || !safeRequestId) {
        return { ok: false };
      }
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: buildRealtimeStateHeaders({
            'Content-Type': 'application/json',
            Accept: 'application/json'
          }),
          body: JSON.stringify({
            request_id: safeRequestId,
            user_id: currentUserId,
            uuid: getClientUuid(),
            platform: getClientPlatform(),
            app: 'cursoingles'
          })
        });
        let data = null;
        try {
          data = await response.json();
        } catch (err) {
          data = null;
        }
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          return { ok: false, status: response.status, data };
        }
        if (normalizedAction === 'block') {
          const blockedPeerUserId = pickFirstText(
            request && request.fromUser && request.fromUser.id,
            request && request.fromUserId
          );
          if (blockedPeerUserId) {
            communityDmBlockedMap = {
              ...communityDmBlockedMap,
              [blockedPeerUserId]: {
                peerUserId: blockedPeerUserId,
                updatedAt: new Date().toISOString()
              }
            };
            removeCommunityDmPendingRequestByPeer(blockedPeerUserId);
            removeCommunityDmRequestsByPeer(blockedPeerUserId);
            loadCommunityDmBlocks({ force: true }).catch(() => {});
          }
        }
        removeCommunityDmRequest(safeRequestId);
        const room = normalizeCommunityRoom(data && data.room);
        if (room) {
          upsertCommunityRoom(room);
          if (pusherClient && chatMode === 'community') {
            syncCommunityDmSubscriptions();
          }
        }
        renderCommunityLists();
        syncCommunityUnreadIndicators();
        return { ok: true, room, data };
      } catch (err) {
        console.warn('[chat] community dm request resolve error', err);
        return { ok: false };
      }
    };

    const startCommunityDmWithPeer = async (peer) => {
      const peerUserId = pickFirstText(peer && (peer.id || peer.user_id || peer.userId));
      if (!peerUserId) return false;
      const existingRoom =
        communityDmRooms.find(
          (room) => pickFirstText(room && room.peer && room.peer.id) === peerUserId
        ) || null;
      if (existingRoom) {
        if (
          isCommunityRoomDeleted(existingRoom.roomId) ||
          isCommunityRoomArchived(existingRoom.roomId)
        ) {
          clearCommunityRoomLocalState(existingRoom.roomId, { archived: true, deleted: true });
          renderCommunityLists();
        }
        return openCommunityDmRoom(existingRoom.roomId, { forceHistory: true });
      }
      if (!communityBlocksLoaded) {
        await loadCommunityDmBlocks({ force: true });
      }
      if (isCommunityPeerBlocked(peerUserId)) {
        presentSystemToast(
          uiCopy.communityRequestBlockedNotice || uiCopy.communityRequestSendError || uiCopy.serverUnavailable
        );
        return false;
      }
      if (!communityRequestsLoaded) {
        await loadCommunityDmRequests({ force: true });
      }
      const incomingRequest = findCommunityDmRequestByPeer(peerUserId, {
        direction: 'incoming',
        status: 'pending'
      });
      if (incomingRequest) {
        renderCommunityLists();
        presentSystemToast(getCommunityRequestLabel(incomingRequest));
        return true;
      }
      if (hasCommunityDmPendingRequest(peerUserId)) {
        presentSystemToast(uiCopy.communityRequestAlreadyPending || uiCopy.communityRequestSent);
        return true;
      }
      const requestText = await promptCommunityDmRequestText(peer);
      const safeText = normalizeChatText(requestText);
      if (!safeText) return false;
      const result = await createCommunityDmRequest(peer, safeText);
      if (result && result.ok && result.room) {
        removeCommunityDmPendingRequestByPeer(peerUserId);
        renderCommunityLists();
        await openCommunityDmRoom(result.room.roomId, { forceHistory: true });
        return true;
      }
      if (result && result.ok) {
        const requestDirection = pickFirstText(result.request && result.request.direction);
        if (requestDirection === 'incoming') {
          presentSystemToast(uiCopy.communityRequestAlreadyPending || uiCopy.communityRequestSent);
          return true;
        }
        upsertCommunityDmPendingRequest({
          peerUserId,
          requestId: pickFirstText(result.request && result.request.requestId),
          peerName: pickFirstText(peer && peer.name)
        });
        renderCommunityLists();
        presentSystemToast(uiCopy.communityRequestSent);
        return true;
      }
      const reason = pickFirstText(result && result.reason);
      if (reason === 'blocked' || reason === 'disabled') {
        presentSystemToast(
          uiCopy.communityRequestBlockedNotice || uiCopy.communityRequestSendError || uiCopy.serverUnavailable
        );
        return false;
      }
      if (reason === 'declined') {
        presentSystemToast(
          uiCopy.communityRequestDeclinedNotice || uiCopy.communityRequestSendError || uiCopy.serverUnavailable
        );
        return false;
      }
      presentSystemToast(uiCopy.communityRequestSendError || uiCopy.serverUnavailable);
      return false;
    };

    const ensureCommunityDmThread = (roomId) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return [];
      if (!communityDmThreads[safeRoomId]) {
        communityDmThreads[safeRoomId] = [];
      }
      return communityDmThreads[safeRoomId];
    };

    const getCommunityActiveRoom = () =>
      communityDmRooms.find((room) => room && room.roomId === activeCommunityDmRoomId) || null;

    const getCommunityPresenceUser = (userId) => {
      const safeUserId = pickFirstText(userId);
      if (!safeUserId || !Array.isArray(communityPresenceUsers)) return null;
      return (
        communityPresenceUsers.find((entry) => pickFirstText(entry && (entry.user_id || entry.id)) === safeUserId) ||
        null
      );
    };

    const isCommunityUserOnline = (userId) => Boolean(getCommunityPresenceUser(userId));

    const formatCommunityTimestamp = (value) => {
      const raw = pickFirstText(value);
      if (!raw) return '';
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) return '';
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const targetStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const diffDays = Math.round((todayStart.getTime() - targetStart.getTime()) / 86400000);
      if (diffDays === 0) {
        return new Intl.DateTimeFormat(uiLocale === 'es' ? 'es-ES' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit'
        }).format(date);
      }
      if (diffDays === 1) {
        return uiCopy.communityYesterday || (uiLocale === 'es' ? 'Ayer' : 'Yesterday');
      }
      const currentWeekDay = todayStart.getDay() === 0 ? 7 : todayStart.getDay();
      const weekStart = new Date(todayStart);
      weekStart.setDate(todayStart.getDate() - (currentWeekDay - 1));
      if (targetStart.getTime() >= weekStart.getTime()) {
        return new Intl.DateTimeFormat(uiLocale === 'es' ? 'es-ES' : 'en-US', {
          weekday: 'short'
        }).format(date);
      }
      const dd = String(date.getDate()).padStart(2, '0');
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const yy = String(date.getFullYear()).slice(-2);
      return `${dd}/${mm}/${yy}`;
    };

    const formatCommunityBubbleTime = (value) => {
      const raw = pickFirstText(value);
      if (!raw) return '';
      const date = new Date(raw);
      if (Number.isNaN(date.getTime())) return '';
      const now = new Date();
      const isSameDay =
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate();
      if (isSameDay) {
        return new Intl.DateTimeFormat(uiLocale === 'es' ? 'es-ES' : 'en-US', {
          hour: '2-digit',
          minute: '2-digit'
        }).format(date);
      }
      return formatCommunityTimestamp(raw);
    };

    const getCommunityPeerLabel = (room) => {
      const peerName = pickFirstText(room && room.peer && room.peer.name);
      if (peerName) return peerName;
      const peerId = pickFirstText(room && room.peer && room.peer.id);
      return peerId || uiCopy.communityNoPeerName;
    };

    const getCommunityPeerStatusLabel = (peer, fallbackText = '') => {
      const safePeer = peer && typeof peer === 'object' ? peer : {};
      if (isCommunityUserOnline(safePeer.id)) {
        return uiCopy.communityOnlineNow;
      }
      return fallbackText || '';
    };

    const appendCommunityPeerBlockedBadge = (headingEl, peerUserId) => {
      if (!headingEl || !isCommunityPeerBlocked(peerUserId)) return;
      const blockedBadgeEl = document.createElement('span');
      blockedBadgeEl.className = 'chat-community-item-flag is-blocked';
      blockedBadgeEl.textContent = uiCopy.communityBlockedBadge || uiCopy.communityRequestBlock;
      headingEl.appendChild(blockedBadgeEl);
    };

    const buildCommunityPeerBlockActionButton = (peer) => {
      const peerUserId = pickFirstText(peer && (peer.id || peer.user_id || peer.userId));
      if (!peerUserId) return null;
      const blocked = isCommunityPeerBlocked(peerUserId);
      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = blocked
        ? 'chat-community-action-btn'
        : 'chat-community-action-btn is-danger';
      actionBtn.setAttribute(
        'aria-label',
        blocked
          ? uiCopy.communityUnblockUser || uiCopy.communityRequestAccept
          : uiCopy.communityBlockUser || uiCopy.communityRequestBlock
      );
      actionBtn.title = blocked
        ? uiCopy.communityUnblockUser || uiCopy.communityRequestAccept
        : uiCopy.communityBlockUser || uiCopy.communityRequestBlock;
      actionBtn.innerHTML = blocked
        ? '<ion-icon name="lock-open-outline"></ion-icon>'
        : '<ion-icon name="ban-outline"></ion-icon>';
      actionBtn.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        actionBtn.disabled = true;
        const result = await updateCommunityDmPeerBlockStatus(peer, !blocked);
        actionBtn.disabled = false;
        if (!result || !result.ok) {
          presentSystemToast(uiCopy.communityBlockActionError || uiCopy.serverUnavailable);
          return;
        }
        presentSystemToast(
          blocked
            ? uiCopy.communityUserUnblocked || uiCopy.communityRequestAccepted
            : uiCopy.communityRequestBlocked
        );
      });
      return actionBtn;
    };

    const updateCommunityRoomsManageUi = () => {
      if (communityManageBtn) {
        communityManageBtn.textContent = communityDmManageMode
          ? uiCopy.communityDone || 'Done'
          : uiCopy.communityManage || 'Manage';
        communityManageBtn.setAttribute(
          'aria-pressed',
          communityDmManageMode ? 'true' : 'false'
        );
      }
      if (communityArchivedToggleWrapEl) {
        communityArchivedToggleWrapEl.classList.toggle('is-visible', communityDmManageMode);
      }
      if (communityArchivedLabelEl) {
        communityArchivedLabelEl.textContent = uiCopy.communityShowArchived || 'Show archived';
      }
      if (communityArchivedToggleEl) {
        communityArchivedToggleEl.checked = communityDmShowArchived;
      }
    };

    const getCommunityRoomPreview = (room) => {
      const safeRoom = room && typeof room === 'object' ? room : {};
      const preview = pickFirstText(safeRoom.lastMessagePreview);
      if (preview) return preview;
      return uiCopy.communityStartChat;
    };

    const buildCommunityStatusDot = ({ online = false } = {}) => {
      const dotEl = document.createElement('span');
      dotEl.className = 'chat-community-status-dot';
      dotEl.classList.add(online ? 'is-online' : 'is-offline');
      dotEl.setAttribute('aria-hidden', 'true');
      return dotEl;
    };

    const buildCommunityAvatar = (entry, options = {}) => {
      const safeEntry = entry && typeof entry === 'object' ? entry : {};
      const rootEl = document.createElement('span');
      rootEl.className = 'chat-community-avatar';
      if (options.large) rootEl.classList.add('is-large');
      const avatarUrl = pickFirstText(safeEntry.avatar);
      const name = pickFirstText(safeEntry.name, safeEntry.id, uiCopy.communityNoPeerName);
      if (avatarUrl) {
        const imgEl = document.createElement('img');
        imgEl.src = avatarUrl;
        imgEl.alt = '';
        rootEl.appendChild(imgEl);
      } else {
        const initialsEl = document.createElement('span');
        initialsEl.className = 'chat-community-avatar-fallback';
        const initials = name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part.charAt(0).toUpperCase())
          .join('');
        initialsEl.textContent = initials || '?';
        rootEl.appendChild(initialsEl);
      }
      return rootEl;
    };

    const getCommunityDmIntro = () => {
      const activeRoom = getCommunityActiveRoom();
      if (!activeRoom) return uiCopy.introCommunityDm || uiCopy.communitySelectChat;
      return uiCopy.communityDmBadge
        ? `${uiCopy.communityDmBadge}: ${getCommunityPeerLabel(activeRoom)}`
        : getCommunityPeerLabel(activeRoom);
    };

    const resolvePresenceCount = (channel, payload) => {
      if (
        payload &&
        payload.presence &&
        typeof payload.presence.count === 'number' &&
        Number.isFinite(payload.presence.count)
      ) {
        return Math.max(0, Math.round(payload.presence.count));
      }
      if (payload && typeof payload.user_count === 'number' && Number.isFinite(payload.user_count)) {
        return Math.max(0, Math.round(payload.user_count));
      }
      if (
        payload &&
        typeof payload.subscription_count === 'number' &&
        Number.isFinite(payload.subscription_count)
      ) {
        return Math.max(0, Math.round(payload.subscription_count));
      }
      if (payload && typeof payload.count === 'number' && Number.isFinite(payload.count)) {
        return Math.max(0, Math.round(payload.count));
      }
      if (channel && channel.members) {
        if (typeof channel.members.count === 'number' && Number.isFinite(channel.members.count)) {
          return Math.max(0, Math.round(channel.members.count));
        }
        if (channel.members.members && typeof channel.members.members === 'object') {
          return Object.keys(channel.members.members).length;
        }
      }
      return 0;
    };

    const isChatbotRealtimeAvailable = () => {
      if (chatMode !== 'chatbot') return true;
      return realtimeConnected;
    };

    const presentSystemToast = (message) => {
      const text = String(message || '').trim();
      if (!text) return;
      try {
        const toast = document.createElement('ion-toast');
        toast.message = text;
        toast.duration = 2600;
        toast.position = 'top';
        document.body.appendChild(toast);
        toast.present().catch(() => {});
        toast.addEventListener(
          'didDismiss',
          () => {
            toast.remove();
          },
          { once: true }
        );
      } catch (_err) {
        // no-op
      }
    };

    const handleChatbotServerUnavailable = () => {
      cancelSimulatedReply('chatbot');
      awaitingBot.chatbot = false;
      setTypingState('chatbot', false);
      setHint(defaultHint || uiCopy.hintDefault);
      presentSystemToast(
        uiCopy.serverUnavailable || 'Chat server unavailable. Please try again later.'
      );
    };

    const handleChatbotRealtimeDisconnected = ({ notify = false } = {}) => {
      cancelSimulatedReply('chatbot');
      awaitingBot.chatbot = false;
      setTypingState('chatbot', false);
      applyControlsEnabled();
      updateDraftButtons();
      setHint(
        uiCopy.realtimeDisconnected || uiCopy.serverUnavailable || 'Connection lost. Reconnecting...'
      );
      if (notify) {
        presentSystemToast(
          uiCopy.realtimeDisconnectedToast ||
            uiCopy.serverUnavailable ||
          'Chat server unavailable. Please try again later.'
        );
      }
    };

    const handleCommunityRealtimeDisconnected = ({ notify = false } = {}) => {
      setHint(uiCopy.communityRealtimeDisconnected || uiCopy.realtimeDisconnected || uiCopy.serverUnavailable);
      if (notify) {
        presentSystemToast(
          uiCopy.communityRealtimeDisconnected ||
            uiCopy.realtimeDisconnectedToast ||
            uiCopy.serverUnavailable
        );
      }
    };

    const handleCommunityAccessDenied = ({ notify = true } = {}) => {
      communityRoomsLoaded = false;
      communityRoomsLoading = false;
      communityHistoryLoading = false;
      activeCommunityDmRoomId = '';
      disconnectRealtime();
      updateCommunityViewUi();
      renderCommunityLists();
      setHint(uiCopy.communityRoomsError || uiCopy.communityHistoryError || uiCopy.serverUnavailable);
      if (notify) {
        presentSystemToast(uiCopy.communityRoomsError || uiCopy.serverUnavailable);
      }
    };

    const getCommunityPresenceContextPayload = () => {
      const activeTab = pickFirstText(currentAppTab).toLowerCase();
      const appState =
        typeof document !== 'undefined' && document.hidden ? 'background' : 'foreground';
      const inChatTab = activeTab === 'chat';
      const activeChatMode = inChatTab ? chatMode : '';
      const activeCommunityView =
        inChatTab && activeChatMode === 'community' ? communityView : '';
      const activeRoomType =
        activeCommunityView === 'dm' && activeCommunityDmRoomId
          ? 'dm'
          : activeCommunityView === 'public'
            ? 'public'
            : '';
      const activeRoomId =
        activeRoomType === 'dm'
          ? activeCommunityDmRoomId
          : activeRoomType === 'public'
            ? COMMUNITY_PUBLIC_ROOM_ID
            : '';
      return {
        app_state: appState,
        tab: activeTab,
        chat_mode: activeChatMode,
        community_view: activeCommunityView,
        active_room_type: activeRoomType,
        active_room_id: activeRoomId
      };
    };

    const getClientUuid = () => {
      try {
        return pickFirstText(window.uuid, window.localStorage && window.localStorage.getItem('uuid'));
      } catch (err) {
        return pickFirstText(window.uuid);
      }
    };

    const getClientPlatform = () => {
      try {
        const cap = window.Capacitor;
        if (cap && typeof cap.getPlatform === 'function') {
          return pickFirstText(cap.getPlatform()).toLowerCase();
        }
      } catch (err) {
        // no-op
      }
      return '';
    };

    const getCommunityPublicMessagesEndpoint = () => {
      const config = getRealtimeConfig();
      return typeof config.communityPublicMessagesEndpoint === 'string'
        ? config.communityPublicMessagesEndpoint.trim()
        : '';
    };

    const getCommunityPublicPresenceEndpoint = () => {
      const config = getRealtimeConfig();
      return typeof config.communityPublicPresenceEndpoint === 'string'
        ? config.communityPublicPresenceEndpoint.trim()
        : '';
    };

    const clearCommunityPresenceHeartbeat = () => {
      if (communityPresenceHeartbeatTimer) {
        clearTimeout(communityPresenceHeartbeatTimer);
        communityPresenceHeartbeatTimer = null;
      }
      communityPresenceHeartbeatInFlight = false;
    };

    const getCommunityPresenceThrottleSignature = (payload) => {
      if (!payload || typeof payload !== 'object') return '';
      return JSON.stringify({
        action: pickFirstText(payload.action),
        roomId: pickFirstText(payload.room_id, payload.roomId),
        sessionId: pickFirstText(payload.session_id, payload.sessionId),
        userId: pickFirstText(payload.user_id, payload.userId),
        uuid: pickFirstText(payload.uuid),
        appState: pickFirstText(payload.app_state),
        tab: pickFirstText(payload.tab),
        chatMode: pickFirstText(payload.chat_mode),
        communityView: pickFirstText(payload.community_view),
        activeRoomType: pickFirstText(payload.active_room_type),
        activeRoomId: pickFirstText(payload.active_room_id)
      });
    };

    const sendCommunityPresence = async ({
      action = 'heartbeat',
      keepalive = false,
      silent = false,
      contextOverride = null,
      throttleMs = 0
    } = {}) => {
      const endpoint = getCommunityPublicPresenceEndpoint();
      const user = window.user;
      const userId = user && user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
      if (!endpoint || !userId || !isChatEnabledUser(user)) return false;
      const payload = {
        action,
        room_id: COMMUNITY_PUBLIC_ROOM_ID,
        session_id: getCommunityPresenceSessionId(),
        uuid: getClientUuid(),
        platform: getClientPlatform(),
        user_id: userId,
        user_name: getUserDisplayName(user),
        email: user && user.email ? user.email : '',
        avatar: getUserPublicAvatar(user),
        app: 'cursoingles',
        premium: isPremiumUser(user)
      };
      Object.assign(
        payload,
        getCommunityPresenceContextPayload(),
        contextOverride && typeof contextOverride === 'object' ? contextOverride : {}
      );
      const effectiveThrottleMs =
        action === 'heartbeat' && !keepalive
          ? Math.max(0, Math.floor(Number(throttleMs) || 0))
          : 0;
      if (effectiveThrottleMs > 0) {
        const signature = getCommunityPresenceThrottleSignature(payload);
        const now = Date.now();
        const elapsed = communityPresenceLastHeartbeatAt > 0 ? now - communityPresenceLastHeartbeatAt : Infinity;
        if (
          signature &&
          signature === communityPresenceLastHeartbeatSignature &&
          elapsed >= 0 &&
          elapsed < effectiveThrottleMs
        ) {
          return {
            ok: true,
            sent: false,
            throttled: true,
            retryAfterMs: Math.max(0, effectiveThrottleMs - elapsed)
          };
        }
      }
      const realtimeStateToken = getRealtimeStateToken();
      if (realtimeStateToken) {
        payload.rt_token = realtimeStateToken;
      }
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: buildRealtimeStateHeaders({ 'Content-Type': 'application/json', Accept: 'application/json' }),
          body: JSON.stringify(payload),
          keepalive
        });
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied({ notify: false });
          }
          throw new Error(`community_presence_${action}_${response.status}`);
        }
        const data = await response.json();
        communityPresenceCount = resolvePresenceCount(null, data);
        communityPresenceUsers = Array.isArray(data && data.users) ? data.users : [];
        updateCommunityPresenceUi();
        renderCommunityLists();
        if (action === 'heartbeat') {
          communityPresenceLastHeartbeatAt = Date.now();
          communityPresenceLastHeartbeatSignature = getCommunityPresenceThrottleSignature(payload);
        }
        return { ok: true, sent: true, throttled: false };
      } catch (err) {
        if (!silent) {
          console.warn('[chat] community presence send error', action, err);
        }
        return { ok: false, sent: false, throttled: false };
      }
    };

    const scheduleCommunityPresenceHeartbeat = ({ immediate = false } = {}) => {
      const currentUser = window.user;
      const currentUserId =
        currentUser && currentUser.id !== undefined && currentUser.id !== null
          ? String(currentUser.id).trim()
          : '';
      clearCommunityPresenceHeartbeat();
      if (chatMode !== 'community' || !isChatEnabledUser(currentUser) || !currentUserId) return;
      if (currentAppTab !== 'chat') return;
      const run = async () => {
        communityPresenceHeartbeatTimer = null;
        if (currentAppTab !== 'chat') return;
        if (communityPresenceHeartbeatInFlight) {
          communityPresenceHeartbeatTimer = setTimeout(run, COMMUNITY_PRESENCE_HEARTBEAT_MS);
          return;
        }
        communityPresenceHeartbeatInFlight = true;
        const result = await sendCommunityPresence({
          action: 'heartbeat',
          silent: true,
          throttleMs: immediate ? COMMUNITY_PRESENCE_IMMEDIATE_THROTTLE_MS : 0
        });
        communityPresenceHeartbeatInFlight = false;
        if (currentAppTab !== 'chat') return;
        const nextDelay =
          result && result.throttled
            ? Math.max(1000, Math.min(COMMUNITY_PRESENCE_HEARTBEAT_MS, Number(result.retryAfterMs) || 0))
            : COMMUNITY_PRESENCE_HEARTBEAT_MS;
        communityPresenceHeartbeatTimer = setTimeout(run, nextDelay);
      };
      if (immediate) {
        run();
        return;
      }
      communityPresenceHeartbeatTimer = setTimeout(run, COMMUNITY_PRESENCE_HEARTBEAT_MS);
    };

    const leaveCommunityPresence = ({ keepalive = false, silent = true } = {}) => {
      const endpoint = getCommunityPublicPresenceEndpoint();
      if (!endpoint || !communityPresenceSessionId || !lastUserId) return;
      const payload = {
        action: 'leave',
        room_id: COMMUNITY_PUBLIC_ROOM_ID,
        session_id: communityPresenceSessionId,
        uuid: getClientUuid(),
        platform: getClientPlatform(),
        user_id: lastUserId,
        app: 'cursoingles'
      };
      const realtimeStateToken = getRealtimeStateToken();
      if (realtimeStateToken) {
        payload.rt_token = realtimeStateToken;
      }
      sendCommunityPresence({ action: 'leave', keepalive, silent }).catch(() => {});
    };

    const loadCommunityHistory = async ({ force = false } = {}) => {
      if (chatMode !== 'community' && !force) return false;
      const endpoint = getCommunityPublicMessagesEndpoint();
      const currentUserId = pickFirstText(lastUserId);
      if (!endpoint) return false;
      if (communityHistoryLoading) return false;
      communityHistoryLoading = true;
      if (chatMode === 'community') {
        setHint(uiCopy.communityHistoryLoading || uiCopy.loadingUser);
      }
      try {
        const url = new URL(endpoint, window.location.origin);
        if (currentUserId) {
          url.searchParams.set('user_id', currentUserId);
        }
        const response = await fetch(url.toString(), {
          method: 'GET',
          headers: {
            Accept: 'application/json'
          }
        });
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          throw new Error(`community_history_${response.status}`);
        }
        const data = await response.json();
        const messages = Array.isArray(data && data.messages)
          ? data.messages
              .map((item) => normalizeIncoming(item, 'bot', { mode: 'community', viewerId: lastUserId || '' }))
              .filter(Boolean)
          : [];
        replaceThreadMessages('community', messages, { rerender: communityView === 'public', scope: 'public' });
        if (isCommunityPublicVisible()) {
          setCommunityPublicUnreadCount(0);
        }
        if (!messages.length) {
          if (communityView === 'public') {
            ensureIntroMessage('community');
          }
        }
        if (chatMode === 'community') {
          setHint(getDefaultHintForMode('community'));
        }
        return true;
      } catch (err) {
        console.warn('[chat] community history error', err);
        if (!getThread('community', { scope: 'public' }).length && communityView === 'public') {
          ensureIntroMessage('community');
        }
        if (chatMode === 'community') {
          setHint(uiCopy.communityHistoryError || uiCopy.serverUnavailable);
        }
        return false;
      } finally {
        communityHistoryLoading = false;
      }
    };

    const emitCommunityMessage = async ({ text }) => {
      const endpoint = getCommunityPublicMessagesEndpoint();
      const user = window.user;
      const userId = user && user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
      if (!endpoint || !userId) return { ok: false };
      const payload = {
        text,
        uuid: getClientUuid(),
        platform: getClientPlatform(),
        user_id: userId,
        user_name: getUserDisplayName(user),
        email: user && user.email ? user.email : '',
        avatar: getUserPublicAvatar(user),
        app: 'cursoingles',
        premium: isPremiumUser(user)
      };
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify(payload)
        });
        if (!response.ok) {
          return { ok: false, status: response.status };
        }
        return response.json();
      } catch (err) {
        console.warn('[chat] community send error', err);
        return { ok: false, error: err && err.message ? err.message : 'community_send_failed' };
      }
    };

    const upsertCommunityRoom = (value) => {
      const room = normalizeCommunityRoom(value);
      if (!room) return null;
      const hasExplicitUnread =
        value &&
        typeof value === 'object' &&
        (Object.prototype.hasOwnProperty.call(value, 'unread_count') ||
          Object.prototype.hasOwnProperty.call(value, 'unreadCount'));
      const hasExplicitPreview =
        value &&
        typeof value === 'object' &&
        (Object.prototype.hasOwnProperty.call(value, 'last_message_preview') ||
          Object.prototype.hasOwnProperty.call(value, 'lastMessagePreview'));
      const hasExplicitLastMessageAt =
        value &&
        typeof value === 'object' &&
        (Object.prototype.hasOwnProperty.call(value, 'last_message_at') ||
          Object.prototype.hasOwnProperty.call(value, 'lastMessageAt') ||
          Object.prototype.hasOwnProperty.call(value, 'updated_at') ||
          Object.prototype.hasOwnProperty.call(value, 'updatedAt'));
      const hasExplicitLastMessageActorId =
        value &&
        typeof value === 'object' &&
        (Object.prototype.hasOwnProperty.call(value, 'last_message_actor_id') ||
          Object.prototype.hasOwnProperty.call(value, 'lastMessageActorId'));
      const hasExplicitLastMessageActorName =
        value &&
        typeof value === 'object' &&
        (Object.prototype.hasOwnProperty.call(value, 'last_message_actor_name') ||
          Object.prototype.hasOwnProperty.call(value, 'lastMessageActorName'));
      const index = communityDmRooms.findIndex((entry) => entry && entry.roomId === room.roomId);
      if (index >= 0) {
        const existingRoom = communityDmRooms[index];
        communityDmRooms[index] = {
          ...existingRoom,
          ...room,
          lastMessagePreview: hasExplicitPreview ? room.lastMessagePreview : existingRoom.lastMessagePreview,
          lastMessageAt: hasExplicitLastMessageAt ? room.lastMessageAt : existingRoom.lastMessageAt,
          lastMessageActorId: hasExplicitLastMessageActorId
            ? room.lastMessageActorId
            : existingRoom.lastMessageActorId,
          lastMessageActorName: hasExplicitLastMessageActorName
            ? room.lastMessageActorName
            : existingRoom.lastMessageActorName,
          unreadCount: hasExplicitUnread ? room.unreadCount : existingRoom.unreadCount,
          peer: {
            ...(existingRoom.peer || {}),
            ...(room.peer || {})
          }
        };
      } else {
        communityDmRooms.push(room);
      }
      maybeRestoreCommunityRoomVisibility(communityDmRooms[index >= 0 ? index : communityDmRooms.length - 1] || room);
      sortCommunityDmRooms();
      syncCommunityUnreadIndicators();
      return room;
    };

    const setCommunityRoomUnreadCount = (roomId, unreadCount) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return null;
      const index = communityDmRooms.findIndex((entry) => entry && entry.roomId === safeRoomId);
      if (index < 0) return null;
      communityDmRooms[index] = {
        ...communityDmRooms[index],
        unreadCount: Math.max(0, Math.round(Number(unreadCount) || 0))
      };
      syncCommunityUnreadIndicators();
      return communityDmRooms[index];
    };

    const getCommunityDmLatestMessage = (roomId) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return null;
      const thread = ensureCommunityDmThread(safeRoomId);
      for (let index = thread.length - 1; index >= 0; index -= 1) {
        const message = thread[index];
        if (!message || !message.id || !normalizeChatText(message.text) || !pickFirstText(message.actorId)) continue;
        return message;
      }
      return null;
    };

    const isVisibleCommunityDmRoom = (roomId) =>
      currentAppTab === 'chat' &&
      chatMode === 'community' &&
      communityView === 'dm' &&
      pickFirstText(activeCommunityDmRoomId) === pickFirstText(roomId);

    const openCommunityDmRoom = async (roomId, options = {}) => {
      const safeRoomId = pickFirstText(roomId);
      if (!safeRoomId) return false;
      communityDmManageMode = false;
      activeCommunityDmRoomId = safeRoomId;
      refreshCommunityPresenceNow({ silent: true });
      updateCommunityViewUi();
      updateTextRowVisibility();
      await loadCommunityDmHistory(safeRoomId, {
        force: options.forceHistory === true
      });
      renderThread('community');
      setHint(getDefaultHintForMode('community'));
      applyControlsEnabled();
      updateDraftButtons();
      return true;
    };

    const closeCommunityDmRoom = () => {
      communityDmManageMode = false;
      activeCommunityDmRoomId = '';
      updateCommunityViewUi();
      updateTextRowVisibility();
      renderThread('community');
      setHint(getDefaultHintForMode('community'));
      applyControlsEnabled();
      updateDraftButtons();
    };

    const markCommunityDmRoomRead = async (roomId, options = {}) => {
      const safeRoomId = pickFirstText(roomId);
      const currentUserId = pickFirstText(lastUserId);
      const endpoint = getCommunityDmReadEndpoint();
      if (!safeRoomId || !currentUserId || !endpoint) return false;
      const latestMessage = options.message || getCommunityDmLatestMessage(safeRoomId);
      const latestMessageId = pickFirstText(options.messageId, latestMessage && latestMessage.id);
      const previousRoom = communityDmRooms.find((room) => room && room.roomId === safeRoomId) || null;
      const previousUnread = previousRoom ? Math.max(0, Number(previousRoom.unreadCount) || 0) : 0;
      setCommunityRoomUnreadCount(safeRoomId, 0);
      renderCommunityLists();

      const pending = communityDmReadRequests.get(safeRoomId) || Promise.resolve();
      const nextRequest = pending
        .catch(() => {})
        .then(async () => {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json'
            },
            body: JSON.stringify({
              room_id: safeRoomId,
              user_id: currentUserId,
              message_id: latestMessageId
            })
          });
          if (!response.ok) {
            throw new Error(`community_dm_read_${response.status}`);
          }
          const data = await response.json();
          if (!data || data.ok !== true) {
            throw new Error('community_dm_read_invalid');
          }
          if (data.room) {
            upsertCommunityRoom(data.room);
          } else {
            setCommunityRoomUnreadCount(safeRoomId, 0);
          }
          renderCommunityLists();
          return true;
        })
        .catch((err) => {
          setCommunityRoomUnreadCount(safeRoomId, previousUnread);
          renderCommunityLists();
          if (!options.silent) {
            console.warn('[chat] community dm read error', err);
          }
          return false;
        })
        .finally(() => {
          if (communityDmReadRequests.get(safeRoomId) === nextRequest) {
            communityDmReadRequests.delete(safeRoomId);
          }
        });
      communityDmReadRequests.set(safeRoomId, nextRequest);
      return nextRequest;
    };

    const syncVisibleCommunityDmReadState = (roomId, options = {}) => {
      const safeRoomId = pickFirstText(roomId);
      const force = options.force === true;
      if (!safeRoomId || (!force && !isVisibleCommunityDmRoom(safeRoomId))) return Promise.resolve(false);
      const latestMessage = options.message || getCommunityDmLatestMessage(safeRoomId);
      if (!latestMessage) {
        setCommunityRoomUnreadCount(safeRoomId, 0);
        renderCommunityLists();
        return Promise.resolve(true);
      }
      return markCommunityDmRoomRead(safeRoomId, {
        messageId: latestMessage.id,
        message: latestMessage,
        silent: options.silent !== false
      });
    };

    const buildCommunityDeliveredAckKey = (roomId, messageId) =>
      `${pickFirstText(roomId)}::${pickFirstText(messageId)}`;

    const markCommunityDmMessageDelivered = async (roomId, message, options = {}) => {
      const safeRoomId = pickFirstText(roomId);
      const currentUserId = pickFirstText(lastUserId);
      const endpoint = getCommunityDmDeliveredEndpoint();
      const safeMessage = message && typeof message === 'object' ? message : {};
      const messageId = pickFirstText(options.messageId, safeMessage.id);
      const actorId = pickFirstText(safeMessage.actorId, safeMessage.actor_id);
      const deliveredAt = pickFirstText(safeMessage.deliveredAt, safeMessage.delivered_at);
      if (!safeRoomId || !currentUserId || !endpoint || !messageId) return false;
      if (!actorId || actorId === currentUserId || deliveredAt) return false;
      const ackKey = buildCommunityDeliveredAckKey(safeRoomId, messageId);
      if (communityDmDeliveredAcks.has(ackKey)) return true;
      communityDmDeliveredAcks.add(ackKey);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            room_id: safeRoomId,
            user_id: currentUserId,
            message_id: messageId,
            uuid: getClientUuid(),
            platform: getClientPlatform()
          })
        });
        if (!response.ok) {
          throw new Error(`community_dm_delivered_${response.status}`);
        }
        const data = await response.json();
        if (!data || data.ok !== true) {
          throw new Error('community_dm_delivered_invalid');
        }
        if (data.message) {
          updateThreadMessage(
            'community',
            pickFirstText(data.message.id, messageId),
            (current) => ({
              ...current,
              deliveredAt:
                pickFirstText(data.message.delivered_at, data.message.deliveredAt) || current.deliveredAt,
              deliveredUserId:
                pickFirstText(data.message.delivered_user_id, data.message.deliveredUserId) ||
                current.deliveredUserId,
              deliveredUuid:
                pickFirstText(data.message.delivered_uuid, data.message.deliveredUuid) || current.deliveredUuid,
              sendState: current.sendState === 'failed' ? current.sendState : 'sent',
              failed: false
            }),
            { scope: 'dm', roomId: safeRoomId, rerender: true }
          );
        }
        return true;
      } catch (err) {
        communityDmDeliveredAcks.delete(ackKey);
        if (!options.silent) {
          console.warn('[chat] community dm delivered error', err);
        }
        return false;
      }
    };

    const updateCommunityDmHeader = () => {
      if (!communityDmHeaderEl || !communityDmAvatarEl || !communityDmNameEl || !communityDmStatusEl) return;
      const isCommunityDmThread =
        chatMode === 'community' && communityView === 'dm' && Boolean(activeCommunityDmRoomId);
      communityDmHeaderEl.hidden = !isCommunityDmThread;
      updateCommunityDmBackUnreadUi();
      if (!isCommunityDmThread) return;
      const room = getCommunityActiveRoom();
      const peer = room && room.peer ? room.peer : null;
      communityDmAvatarEl.innerHTML = '';
      communityDmAvatarEl.appendChild(buildCommunityAvatar(peer, { large: true }));
      communityDmNameEl.textContent = '';
      communityDmNameEl.appendChild(
        buildCommunityStatusDot({
          online: Boolean(peer && isCommunityUserOnline(peer.id))
        })
      );
      const nameTextEl = document.createElement('span');
      nameTextEl.textContent = room ? getCommunityPeerLabel(room) : uiCopy.communityNoPeerName;
      communityDmNameEl.appendChild(nameTextEl);
      communityDmStatusEl.textContent = getCommunityPeerStatusLabel(peer);
    };

    const renderCommunityLists = () => {
      if (!communityListsEl || !communityRoomListEl || !communityPeerListEl) return;
      const isCommunityDmList =
        chatMode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId;
      communityListsEl.hidden = !isCommunityDmList;
      updateCommunityDmHeader();
      if (!isCommunityDmList) return;

      if (communityRequestsTitleEl) communityRequestsTitleEl.textContent = uiCopy.communityRequestsTitle;
      if (communityRoomsTitleEl) communityRoomsTitleEl.textContent = uiCopy.communityChatsTitle;
      if (communityOnlineTitleEl) communityOnlineTitleEl.textContent = uiCopy.communityOnlineUsersTitle;
      updateCommunityRoomsManageUi();

      if (communityRequestsBlockEl && communityRequestListEl) {
        communityRequestListEl.innerHTML = '';
        if (communityRequestsLoadingVisible && !communityDmRequests.length) {
          const loadingEl = document.createElement('div');
          loadingEl.className = 'chat-community-empty';
          loadingEl.textContent = uiCopy.communityRequestsLoading || uiCopy.loadingUser;
          communityRequestListEl.appendChild(loadingEl);
          communityRequestsBlockEl.hidden = false;
        } else if (communityDmRequests.length) {
          communityDmRequests.forEach((request) => {
            const requestPeer = getCommunityRequestPeer(request);
            const itemEl = document.createElement('div');
            itemEl.className = 'chat-community-request-card';
            const headerEl = document.createElement('div');
            headerEl.className = 'chat-community-request-header';
            const mainEl = document.createElement('div');
            mainEl.className = 'chat-community-request-main';
            const titleEl = document.createElement('div');
            titleEl.className = 'chat-community-item-title';
            titleEl.textContent = getCommunityRequestLabel(request);
            const subtitleEl = document.createElement('div');
            subtitleEl.className = 'chat-community-item-subtitle';
            subtitleEl.textContent =
              pickFirstText(request && request.initialText) || uiCopy.communityStartChat;
            const timeEl = document.createElement('div');
            timeEl.className = 'chat-community-item-time';
            timeEl.textContent = formatCommunityTimestamp(request && request.createdAt);
            headerEl.appendChild(
              buildCommunityAvatar(requestPeer, {
                online: isCommunityUserOnline(requestPeer && requestPeer.id)
              })
            );
            mainEl.appendChild(titleEl);
            mainEl.appendChild(subtitleEl);
            headerEl.appendChild(mainEl);
            headerEl.appendChild(timeEl);
            itemEl.appendChild(headerEl);

            const actionsEl = document.createElement('div');
            actionsEl.className = 'chat-community-request-actions';
            const acceptBtn = document.createElement('button');
            acceptBtn.type = 'button';
            acceptBtn.className = 'chat-community-request-btn is-primary';
            acceptBtn.textContent = uiCopy.communityRequestAccept;
            acceptBtn.addEventListener('click', async () => {
              const result = await resolveCommunityDmRequest(request, 'accept');
              if (!result || !result.ok) {
                presentSystemToast(uiCopy.communityRequestResolveError || uiCopy.serverUnavailable);
                return;
              }
              presentSystemToast(uiCopy.communityRequestAccepted);
              if (result.room) {
                await openCommunityDmRoom(result.room.roomId, { forceHistory: true });
              } else {
                renderCommunityLists();
              }
            });
            const declineBtn = document.createElement('button');
            declineBtn.type = 'button';
            declineBtn.className = 'chat-community-request-btn';
            declineBtn.textContent = uiCopy.communityRequestDecline;
            declineBtn.addEventListener('click', async () => {
              const result = await resolveCommunityDmRequest(request, 'decline');
              if (!result || !result.ok) {
                presentSystemToast(uiCopy.communityRequestResolveError || uiCopy.serverUnavailable);
                return;
              }
              presentSystemToast(uiCopy.communityRequestDeclined);
              renderCommunityLists();
            });
            const blockBtn = document.createElement('button');
            blockBtn.type = 'button';
            blockBtn.className = 'chat-community-request-btn is-danger';
            blockBtn.textContent = uiCopy.communityRequestBlock;
            blockBtn.addEventListener('click', async () => {
              const result = await resolveCommunityDmRequest(request, 'block');
              if (!result || !result.ok) {
                presentSystemToast(uiCopy.communityRequestResolveError || uiCopy.serverUnavailable);
                return;
              }
              presentSystemToast(uiCopy.communityRequestBlocked);
              renderCommunityLists();
            });
            actionsEl.appendChild(acceptBtn);
            actionsEl.appendChild(declineBtn);
            actionsEl.appendChild(blockBtn);
            itemEl.appendChild(actionsEl);
            communityRequestListEl.appendChild(itemEl);
          });
          communityRequestsBlockEl.hidden = false;
        } else {
          communityRequestsBlockEl.hidden = true;
        }
      }

      communityRoomListEl.innerHTML = '';
      const visibleRooms = getRenderableCommunityDmRooms();
      const hasAnyRooms = communityDmRooms.some((room) => room && room.roomId);
      if (communityRoomsLoading && !hasAnyRooms) {
        const loadingEl = document.createElement('div');
        loadingEl.className = 'chat-community-empty';
        loadingEl.textContent = uiCopy.communityRoomsLoading || uiCopy.loadingUser;
        communityRoomListEl.appendChild(loadingEl);
      } else if (!hasAnyRooms) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chat-community-empty';
        emptyEl.textContent = uiCopy.communityNoChats;
        communityRoomListEl.appendChild(emptyEl);
      } else if (!visibleRooms.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chat-community-empty';
        emptyEl.textContent =
          communityDmManageMode && communityDmShowArchived
            ? uiCopy.communityNoArchivedChats || uiCopy.communityNoChats
            : uiCopy.communityNoVisibleChats || uiCopy.communityNoChats;
        communityRoomListEl.appendChild(emptyEl);
      } else {
        visibleRooms.forEach((room) => {
          const archived = isCommunityRoomArchived(room.roomId);
          const itemEl = document.createElement('div');
          itemEl.className = 'chat-community-item';
          if (archived) itemEl.classList.add('is-archived');
          const peerLabel = getCommunityPeerLabel(room);
          const peer = room && room.peer ? room.peer : {};
          const online = isCommunityUserOnline(peer.id);
          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'chat-community-item-open';
          const mainEl = document.createElement('span');
          mainEl.className = 'chat-community-item-main';
          const headingEl = document.createElement('span');
          headingEl.className = 'chat-community-item-heading';
          const titleEl = document.createElement('span');
          titleEl.className = 'chat-community-item-title';
          titleEl.textContent = peerLabel;
          const subtitleEl = document.createElement('span');
          subtitleEl.className = 'chat-community-item-subtitle';
          subtitleEl.textContent = getCommunityRoomPreview(room);
          const sideEl = document.createElement('span');
          sideEl.className = 'chat-community-item-side';
          const timeEl = document.createElement('span');
          timeEl.className = 'chat-community-item-time';
          timeEl.textContent = formatCommunityTimestamp(room.lastMessageAt);
          const trailingEl = document.createElement('span');
          trailingEl.className = 'chat-community-item-trailing';
          openBtn.appendChild(
            buildCommunityAvatar(peer, {
              online: false
            })
          );
          headingEl.appendChild(buildCommunityStatusDot({ online }));
          headingEl.appendChild(titleEl);
          appendCommunityPeerBlockedBadge(headingEl, peer && peer.id);
          if (archived) {
            const archivedBadgeEl = document.createElement('span');
            archivedBadgeEl.className = 'chat-community-item-flag';
            archivedBadgeEl.textContent = uiCopy.communityArchivedBadge || 'Archived';
            headingEl.appendChild(archivedBadgeEl);
          }
          mainEl.appendChild(headingEl);
          mainEl.appendChild(subtitleEl);
          openBtn.appendChild(mainEl);
          openBtn.addEventListener('click', () => {
            communityDmManageMode = false;
            updateCommunityRoomsManageUi();
            openCommunityDmRoom(room.roomId, { forceHistory: true });
          });
          itemEl.appendChild(openBtn);
          if (room.unreadCount > 0) {
            const badgeEl = document.createElement('span');
            badgeEl.className = 'chat-community-item-badge';
            badgeEl.textContent = room.unreadCount > 99 ? '99+' : String(room.unreadCount);
            trailingEl.appendChild(badgeEl);
          }
          if (communityDmManageMode) {
            const actionsEl = document.createElement('span');
            actionsEl.className = 'chat-community-item-actions';
            if (archived) {
              const restoreBtn = document.createElement('button');
              restoreBtn.type = 'button';
              restoreBtn.className = 'chat-community-action-btn';
              restoreBtn.setAttribute(
                'aria-label',
                uiCopy.communityRestoreChat || 'Restore chat'
              );
              restoreBtn.title = uiCopy.communityRestoreChat || 'Restore chat';
              restoreBtn.innerHTML = '<ion-icon name="arrow-undo-outline"></ion-icon>';
              restoreBtn.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                restoreCommunityRoomLocally(room.roomId);
                renderCommunityLists();
              });
              actionsEl.appendChild(restoreBtn);

              const blockBtn = buildCommunityPeerBlockActionButton(peer);
              if (blockBtn) {
                actionsEl.appendChild(blockBtn);
              }

              const deleteBtn = document.createElement('button');
              deleteBtn.type = 'button';
              deleteBtn.className = 'chat-community-action-btn is-danger';
              deleteBtn.setAttribute(
                'aria-label',
                uiCopy.communityDeleteChatLocal || 'Delete local'
              );
              deleteBtn.title = uiCopy.communityDeleteChatLocal || 'Delete local';
              deleteBtn.innerHTML = '<ion-icon name="trash-outline"></ion-icon>';
              deleteBtn.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const confirmed = window.confirm(
                  uiCopy.communityDeleteLocalConfirm ||
                    'This chat will be hidden only on this device. Continue?'
                );
                if (!confirmed) return;
                deleteCommunityRoomLocally(room.roomId);
                renderCommunityLists();
              });
              actionsEl.appendChild(deleteBtn);
            } else {
              const archiveBtn = document.createElement('button');
              archiveBtn.type = 'button';
              archiveBtn.className = 'chat-community-action-btn';
              archiveBtn.setAttribute(
                'aria-label',
                uiCopy.communityArchiveChat || 'Archive chat'
              );
              archiveBtn.title = uiCopy.communityArchiveChat || 'Archive chat';
              archiveBtn.innerHTML = '<ion-icon name="archive-outline"></ion-icon>';
              archiveBtn.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                archiveCommunityRoomLocally(room.roomId);
                renderCommunityLists();
              });
              actionsEl.appendChild(archiveBtn);

              const blockBtn = buildCommunityPeerBlockActionButton(peer);
              if (blockBtn) {
                actionsEl.appendChild(blockBtn);
              }
            }
            trailingEl.appendChild(actionsEl);
          } else {
            const chevronEl = document.createElement('ion-icon');
            chevronEl.className = 'chat-community-item-chevron';
            chevronEl.setAttribute('name', 'chevron-forward');
            trailingEl.appendChild(chevronEl);
          }
          sideEl.appendChild(timeEl);
          sideEl.appendChild(trailingEl);
          itemEl.appendChild(sideEl);
          communityRoomListEl.appendChild(itemEl);
        });
      }

      const peers = Array.isArray(getCommunityPresenceUsersForDm())
        ? getCommunityPresenceUsersForDm()
        : [];
      communityPeerListEl.innerHTML = '';
      if (!peers.length) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'chat-community-empty';
        emptyEl.textContent = uiCopy.communityNoOnlineUsers;
        communityPeerListEl.appendChild(emptyEl);
      } else {
        peers.forEach((peer) => {
          const itemEl = document.createElement('div');
          itemEl.className = 'chat-community-item';
          const peerUserId = pickFirstText(peer && (peer.id || peer.user_id || peer.userId));
          const label = pickFirstText(peer.name, peer.id) || uiCopy.communityNoPeerName;
          const hasPendingRequest = hasCommunityDmPendingRequest(peerUserId);
          const blockedPeer = isCommunityPeerBlocked(peerUserId);
          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'chat-community-item-open';
          const mainEl = document.createElement('span');
          mainEl.className = 'chat-community-item-main';
          const headingEl = document.createElement('span');
          headingEl.className = 'chat-community-item-heading';
          const titleEl = document.createElement('span');
          titleEl.className = 'chat-community-item-title';
          titleEl.textContent = label;
          const subtitleEl = document.createElement('span');
          subtitleEl.className = 'chat-community-item-subtitle';
          subtitleEl.textContent = blockedPeer
            ? uiCopy.communityBlockedBadge || uiCopy.communityRequestBlocked
            : hasPendingRequest
              ? uiCopy.communityRequestPendingOutgoing || uiCopy.communityRequestSent
              : uiCopy.communityStartChat;
          const sideEl = document.createElement('span');
          sideEl.className = 'chat-community-item-side';
          const timeEl = document.createElement('span');
          timeEl.className = 'chat-community-item-time';
          timeEl.textContent = '';
          const trailingEl = document.createElement('span');
          trailingEl.className = 'chat-community-item-trailing';
          openBtn.appendChild(
            buildCommunityAvatar(peer, {
              online: false
            })
          );
          headingEl.appendChild(buildCommunityStatusDot({ online: true }));
          headingEl.appendChild(titleEl);
          appendCommunityPeerBlockedBadge(headingEl, peerUserId);
          mainEl.appendChild(headingEl);
          mainEl.appendChild(subtitleEl);
          openBtn.appendChild(mainEl);
          openBtn.addEventListener('click', () => {
            startCommunityDmWithPeer(peer).catch(() => {});
          });
          itemEl.appendChild(openBtn);
          if (communityDmManageMode) {
            const actionsEl = document.createElement('span');
            actionsEl.className = 'chat-community-item-actions';
            const blockBtn = buildCommunityPeerBlockActionButton(peer);
            if (blockBtn) {
              actionsEl.appendChild(blockBtn);
            }
            trailingEl.appendChild(actionsEl);
          } else {
            const chevronEl = document.createElement('ion-icon');
            chevronEl.className = 'chat-community-item-chevron';
            chevronEl.setAttribute('name', 'chevron-forward');
            trailingEl.appendChild(chevronEl);
          }
          sideEl.appendChild(timeEl);
          sideEl.appendChild(trailingEl);
          itemEl.appendChild(sideEl);
          communityPeerListEl.appendChild(itemEl);
        });
      }
    };

    const getCommunityPresenceUsersForDm = () => {
      const currentUserId = pickFirstText(lastUserId);
      const existingRoomPeerIds = new Set(
        communityDmRooms
          .filter(
            (room) =>
              room &&
              !isCommunityRoomDeleted(room.roomId) &&
              !isCommunityRoomArchived(room.roomId)
          )
          .map((room) => pickFirstText(room && room.peer && room.peer.id))
          .filter(Boolean)
      );
      const seen = new Set();
      const peers = [];
      if (Array.isArray(communityPresenceUsers)) {
        communityPresenceUsers.forEach((peer) => {
          const peerId = pickFirstText(peer && peer.user_id, peer && peer.id);
          if (
            !peerId ||
            peerId === currentUserId ||
            seen.has(peerId) ||
            existingRoomPeerIds.has(peerId)
          ) {
            return;
          }
          seen.add(peerId);
          peers.push({
            id: peerId,
            name: pickFirstText(peer && peer.name),
            avatar: pickFirstText(peer && peer.avatar),
            premium: peer && peer.premium === true
          });
        });
      }
      return peers;
    };

    const loadCommunityDmRooms = async ({ force = false } = {}) => {
      const endpoint = getCommunityRoomsEndpoint();
      const currentUserId = pickFirstText(lastUserId);
      if (!endpoint || !currentUserId) return false;
      if (communityRoomsLoading) return false;
      if (communityRoomsLoaded && !force) return true;
      communityRoomsLoading = true;
      if (communityView === 'dm') {
        setHint(uiCopy.communityRoomsLoading || uiCopy.loadingUser);
      }
      try {
        const url = new URL(endpoint, window.location.origin);
        url.searchParams.set('scope', 'dm');
        url.searchParams.set('user_id', currentUserId);
        const response = await fetch(url.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          throw new Error(`community_rooms_${response.status}`);
        }
        const data = await response.json();
        communityDmRooms = Array.isArray(data && data.rooms)
          ? data.rooms
              .map(normalizeCommunityRoom)
              .filter(Boolean)
              .map((room) => {
                maybeRestoreCommunityRoomVisibility(room);
                return room;
              })
          : [];
        reconcileCommunityDmPendingRequests();
        sortCommunityDmRooms();
        syncCommunityUnreadIndicators(currentUserId);
        communityRoomsLoaded = true;
        if (
          activeCommunityDmRoomId &&
          !communityDmRooms.some((room) => room && room.roomId === activeCommunityDmRoomId)
        ) {
          activeCommunityDmRoomId = '';
        }
        if (pusherClient && chatMode === 'community') {
          syncCommunityDmSubscriptions();
        }
        updateCommunityViewUi();
        if (communityView === 'dm' && activeCommunityDmRoomId) {
          loadCommunityDmHistory(activeCommunityDmRoomId, { force: false });
        }
        if (communityView === 'dm') {
          setHint(getDefaultHintForMode('community'));
        }
        return true;
      } catch (err) {
        console.warn('[chat] community dm rooms error', err);
        renderCommunityLists();
        if (communityView === 'dm') {
          setHint(uiCopy.communityRoomsError || uiCopy.serverUnavailable);
        }
        return false;
      } finally {
        communityRoomsLoading = false;
      }
    };

    const loadCommunityDmHistory = async (roomId, { force = false } = {}) => {
      const safeRoomId = pickFirstText(roomId, activeCommunityDmRoomId);
      const currentUserId = pickFirstText(lastUserId);
      if (!safeRoomId) return false;
      const endpoint = getCommunityMessagesEndpoint();
      if (!endpoint || !currentUserId) return false;
      const thread = ensureCommunityDmThread(safeRoomId);
      if (thread.length && !force) {
        await syncVisibleCommunityDmReadState(safeRoomId, { silent: true });
        return true;
      }
      try {
        const url = new URL(endpoint, window.location.origin);
        url.searchParams.set('room_type', 'dm');
        url.searchParams.set('room_id', safeRoomId);
        url.searchParams.set('user_id', currentUserId);
        const response = await fetch(url.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) {
          if (response.status === 403) {
            handleCommunityAccessDenied();
          }
          throw new Error(`community_dm_history_${response.status}`);
        }
        const data = await response.json();
        const messages = Array.isArray(data && data.messages)
          ? data.messages
              .map((item) => normalizeIncoming(item, 'bot', { mode: 'community', viewerId: lastUserId || '' }))
              .filter(Boolean)
          : [];
        replaceThreadMessages('community', messages, {
          rerender: communityView === 'dm' && safeRoomId === activeCommunityDmRoomId,
          scope: 'dm',
          roomId: safeRoomId
        });
        const latestIncomingMessage =
          [...messages]
            .reverse()
            .find((item) => item && item.role !== 'user' && pickFirstText(item.id)) || null;
        if (latestIncomingMessage) {
          markCommunityDmMessageDelivered(safeRoomId, latestIncomingMessage, { silent: true }).catch(() => {});
        }
        if (!messages.length && communityView === 'dm' && safeRoomId === activeCommunityDmRoomId) {
          ensureIntroMessage('community');
        }
        await syncVisibleCommunityDmReadState(safeRoomId, {
          silent: true,
          message: messages.length ? messages[messages.length - 1] : null
        });
        return true;
      } catch (err) {
        console.warn('[chat] community dm history error', err);
        return false;
      }
    };

    const emitCommunityDmMessage = async ({ roomId, text, clientMessageId = '' }) => {
      const endpoint = getCommunityMessagesEndpoint();
      const currentUser = window.user;
      const currentUserId =
        currentUser && currentUser.id !== undefined && currentUser.id !== null ? String(currentUser.id).trim() : '';
      const activeRoom = communityDmRooms.find((room) => room && room.roomId === roomId) || null;
      if (!endpoint || !currentUserId || !roomId || !activeRoom) return { ok: false };
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify({
            room_type: 'dm',
            room_id: roomId,
            uuid: getClientUuid(),
            platform: getClientPlatform(),
            user_id: currentUserId,
            user_name: getUserDisplayName(currentUser),
            avatar: getUserPublicAvatar(currentUser),
            app: 'cursoingles',
            premium: isPremiumUser(currentUser),
            peer_user_id: pickFirstText(activeRoom.peer && activeRoom.peer.id),
            peer_name: pickFirstText(activeRoom.peer && activeRoom.peer.name),
            peer_avatar: pickFirstText(activeRoom.peer && activeRoom.peer.avatar),
            client_message_id: pickFirstText(clientMessageId),
            text
          })
        });
        let data = null;
        try {
          data = await response.json();
        } catch (err) {
          data = null;
        }
        if (!response.ok) {
          return {
            ok: false,
            status: response.status,
            reason: pickFirstText(data && (data.reason || data.error)),
            data
          };
        }
        return data;
      } catch (err) {
        console.warn('[chat] community dm send error', err);
        return { ok: false, error: err && err.message ? err.message : 'community_dm_send_failed' };
      }
    };

    const getTodayKey = () => new Date().toISOString().slice(0, 10);

    const isChatbotDailyLimitActive = () => {
      if (!chatbotDailyLimitBlocked) return false;
      const limitDay = chatbotDailyLimitInfo && chatbotDailyLimitInfo.day ? String(chatbotDailyLimitInfo.day) : '';
      if (limitDay && limitDay !== getTodayKey()) {
        chatbotDailyLimitBlocked = false;
        chatbotDailyLimitInfo = null;
        return false;
      }
      return true;
    };

    const getChatbotDailyLimitHint = () => {
      const info = chatbotDailyLimitInfo || {};
      const limit = Number.isFinite(Number(info.tokenLimitDay))
        ? Math.max(0, Math.round(Number(info.tokenLimitDay)))
        : 0;
      const used = Number.isFinite(Number(info.usedTokensDay))
        ? Math.max(0, Math.round(Number(info.usedTokensDay)))
        : 0;
      if (limit > 0) {
        return uiCopy.hintDailyLimitWithCount(tokenFmt.format(used), tokenFmt.format(limit));
      }
      return uiCopy.hintDailyLimit;
    };

    const setChatbotDailyLimitBlocked = (blocked, info = {}) => {
      chatbotDailyLimitBlocked = Boolean(blocked);
      chatbotDailyLimitInfo = chatbotDailyLimitBlocked
        ? {
            day: info.day || getTodayKey(),
            tokenLimitDay: Number(info.tokenLimitDay || info.token_limit_day || 0),
            usedTokensDay: Number(info.usedTokensDay || info.used_tokens_day || 0)
          }
        : null;
      if (chatbotDailyLimitBlocked) {
        setTypingState('chatbot', false);
        setHint(getChatbotDailyLimitHint());
      }
      applyControlsEnabled();
    };

    let chatAutoScroll = true;
    let scrollToBottomTimer = null;
    let keyboardOpenScrollTimer = null;

    const scrollThreadToBottom = (behavior = 'auto') => {
      if (!threadEl) return;
      try {
        if (typeof threadEl.scrollTo === 'function') {
          threadEl.scrollTo({ top: threadEl.scrollHeight, behavior });
        } else {
          threadEl.scrollTop = threadEl.scrollHeight;
        }
      } catch (err) {
        threadEl.scrollTop = threadEl.scrollHeight;
      }
      chatAutoScroll = true;
    };

    const shouldAutoScroll = () =>
      chatAutoScroll || (textInput && document.activeElement === textInput);

    const scheduleScrollThreadToBottom = (behavior = 'auto') => {
      if (!threadEl || !shouldAutoScroll()) return;
      if (scrollToBottomTimer) clearTimeout(scrollToBottomTimer);
      scrollToBottomTimer = setTimeout(() => {
        scrollToBottomTimer = null;
        scrollThreadToBottom(behavior);
      }, 60);
    };

    const updateChatAutoScroll = () => {
      if (!threadEl) return;
      const distance = threadEl.scrollHeight - threadEl.clientHeight - threadEl.scrollTop;
      chatAutoScroll = distance <= 24;
    };

    let chatKeyboardOffset = 0;
    let chatKeyboardRaf = null;
    let chatKeyboardOpen = false;
    let chatKeyboardResized = false;
    let chatViewportBaseHeight = 0;
    const KEYBOARD_RESIZE_THRESHOLD = 96;
    const KEYBOARD_OFFSET_EPSILON = 2;

    const isChatInputActive = () =>
      Boolean(textInput && textRow && !textRow.hidden && (chatMode === 'chatbot' || chatMode === 'community'));

    const getVisibleViewportBottom = () => {
      const viewport = window.visualViewport;
      if (viewport) {
        return Math.max(0, viewport.height + viewport.offsetTop);
      }
      return Math.max(
        0,
        window.innerHeight ||
        (document && document.documentElement ? document.documentElement.clientHeight : 0) ||
        0
      );
    };

    const setChatKeyboardState = (open, resized) => {
      const nextOpen = Boolean(open);
      const nextResized = nextOpen && Boolean(resized);
      const changed = chatKeyboardOpen !== nextOpen || chatKeyboardResized !== nextResized;
      chatKeyboardOpen = nextOpen;
      chatKeyboardResized = nextResized;
      this.classList.toggle('chat-keyboard-open', nextOpen);
      this.classList.toggle('chat-keyboard-resized', nextResized);
      return changed;
    };

    const setChatKeyboardOffset = (value) => {
      const next = Math.max(0, Math.round(value || 0));
      if (chatKeyboardOffset === next) return;
      chatKeyboardOffset = next;
      this.style.setProperty('--chat-keyboard-offset', `${next}px`);
    };

    const clearThreadViewportClamp = () => {
      if (!threadEl) return;
      threadEl.style.maxHeight = '';
      threadEl.style.minHeight = '';
    };

    const applyThreadViewportClamp = () => {
      if (!threadEl || !chatPanel) return;
      if (!isChatInputActive() || !chatKeyboardOpen) {
        clearThreadViewportClamp();
        return;
      }

      const visibleBottom = getVisibleViewportBottom();
      const threadTopRaw = threadEl.getBoundingClientRect().top;
      const threadTop = Math.max(0, threadTopRaw);
      if (!Number.isFinite(threadTop) || visibleBottom <= threadTop) {
        clearThreadViewportClamp();
        return;
      }

      const panelStyles = window.getComputedStyle ? window.getComputedStyle(chatPanel) : null;
      const panelGapRaw = panelStyles ? panelStyles.rowGap || panelStyles.gap || '0' : '0';
      const panelGap = Number.parseFloat(panelGapRaw) || 0;
      const composerHeight = composerRow ? composerRow.getBoundingClientRect().height || 0 : 0;
      const hintVisible = Boolean(hintEl && !hintEl.hidden);
      const hintHeight = hintVisible && hintEl ? hintEl.getBoundingClientRect().height || 0 : 0;
      const reservedBottom = composerHeight + hintHeight + panelGap * 2 + 14;
      const availableHeight = Math.floor(visibleBottom - threadTop - reservedBottom);
      const clampedHeight = Math.max(96, availableHeight);

      threadEl.style.minHeight = '0px';
      threadEl.style.maxHeight = `${clampedHeight}px`;
    };

    const getChatKeyboardOffset = () => {
      const viewport = window.visualViewport;
      if (viewport) {
        const visible = viewport.height + viewport.offsetTop;
        const diff = window.innerHeight - visible;
        return Math.max(0, diff);
      }
      if (typeof window.__keyboardHeight === 'number') {
        return Math.max(0, window.__keyboardHeight);
      }
      return 0;
    };

    const syncChatKeyboardOffset = () => {
      const visibleBottom = getVisibleViewportBottom();
      if (!isChatInputActive()) {
        setChatKeyboardOffset(0);
        setChatKeyboardState(false, false);
        clearThreadViewportClamp();
        if (visibleBottom > 0) {
          chatViewportBaseHeight = visibleBottom;
        }
        return;
      }
      if (visibleBottom > 0 && (!chatViewportBaseHeight || visibleBottom > chatViewportBaseHeight)) {
        chatViewportBaseHeight = visibleBottom;
      }
      const wasKeyboardOpen = chatKeyboardOpen;
      const previousOffset = chatKeyboardOffset;
      const offset = getChatKeyboardOffset();
      const resizeDelta = Math.max(0, chatViewportBaseHeight - visibleBottom);
      const inputFocused = Boolean(textInput && document.activeElement === textInput);
      const nativeFocusedKeyboard = (isIOSPlatform() || isAndroidPlatform()) && inputFocused;
      const resizedKeyboardOpen =
        offset <= KEYBOARD_OFFSET_EPSILON && resizeDelta > KEYBOARD_RESIZE_THRESHOLD;
      const keyboardOpen = offset > KEYBOARD_OFFSET_EPSILON || resizedKeyboardOpen || nativeFocusedKeyboard;
      setChatKeyboardOffset(offset > KEYBOARD_OFFSET_EPSILON ? offset : 0);
      setChatKeyboardState(keyboardOpen, resizedKeyboardOpen);
      if (keyboardOpen && contentEl) {
        try {
          if (typeof contentEl.scrollToTop === 'function') {
            contentEl.scrollToTop(0).catch(() => {});
          } else if (typeof contentEl.scrollToPoint === 'function') {
            contentEl.scrollToPoint(0, 0, 0).catch(() => {});
          }
        } catch (err) {
          // no-op
        }
      }
      applyThreadViewportClamp();
      scheduleScrollThreadToBottom('auto');
      if (chatSheetController.state.expanded) {
        measureChatSheetExpandedOffset();
        applyChatSheetState({ animate: false });
      }
      const openedByOffset = offset > KEYBOARD_OFFSET_EPSILON && previousOffset <= KEYBOARD_OFFSET_EPSILON;
      if ((keyboardOpen && !wasKeyboardOpen) || openedByOffset) {
        scrollThreadToBottom('auto');
        if (keyboardOpenScrollTimer) clearTimeout(keyboardOpenScrollTimer);
        keyboardOpenScrollTimer = setTimeout(() => {
          keyboardOpenScrollTimer = null;
          scrollThreadToBottom('auto');
        }, 140);
      }
    };

    const scheduleChatKeyboardSync = () => {
      if (chatKeyboardRaf) cancelAnimationFrame(chatKeyboardRaf);
      chatKeyboardRaf = requestAnimationFrame(() => {
        chatKeyboardRaf = null;
        syncChatKeyboardOffset();
      });
    };

    const scrollChatTimelineToLatest = (behavior = 'auto') => {
      if (chatMode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId) return;
      requestAnimationFrame(() => {
        scrollThreadToBottom(behavior);
      });
      setTimeout(() => {
        scrollThreadToBottom('auto');
      }, 80);
    };

    const keepChatInputFocused = ({ defer, scroll } = {}) => {
      if (!isChatInputActive()) return;
      const focus = () => {
        if (!textInput) return;
        if (document.activeElement !== textInput) {
          try {
            textInput.focus({ preventScroll: true });
          } catch (err) {
            textInput.focus();
          }
        }
        if (scroll) {
          scrollThreadToBottom();
        }
      };
      if (defer) {
        requestAnimationFrame(focus);
      } else {
        focus();
      }
    };

    const formatDuration = (ms) => {
      const totalSeconds = Math.max(0, Math.floor(ms / 1000));
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      return `${minutes}:${String(seconds).padStart(2, '0')}`;
    };

    const setTimerText = (el, ms) => {
      if (!el) return;
      el.textContent = formatDuration(ms);
    };

    const setWaveBars = (bars, values) => {
      if (!bars.length) return;
      bars.forEach((bar, idx) => {
        const raw = typeof values[idx] === 'number' ? values[idx] : 0;
        const level = Math.max(0.08, Math.min(1, raw));
        bar.style.setProperty('--level', level.toFixed(3));
      });
    };

    const resetWaveBars = (bars) => {
      if (!bars.length) return;
      setWaveBars(
        bars,
        new Array(bars.length).fill(0)
      );
    };

    const setPreviewPlaying = (playing) => {
      isPreviewPlaying = playing;
      if (previewBtn) {
        previewBtn.classList.toggle('is-playing', playing);
        previewBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
        const icon = previewBtn.querySelector('ion-icon');
        if (icon) {
          icon.setAttribute('name', playing ? 'pause' : 'play');
        }
      }
      if (reviewWave) {
        reviewWave.classList.toggle('is-playing', playing);
      }
    };

    const isAnimatedCoachMode = (mode = chatMode) => Boolean(getCoachMascotSequence(mode));

    const getCoachMascotSequence = (mode = chatMode) => {
      if (mode === 'chatbot') return COACH_MASCOT_SEQUENCES.chatbot;
      if (mode === 'catbot') return COACH_MASCOT_SEQUENCES.catbot;
      if (mode === 'community') return COACH_MASCOT_SEQUENCES.community;
      return COACH_MASCOT_SEQUENCES.community;
    };

    const normalizeCoachMascotFrameIndex = (frameIndex, frameCount, fallbackIndex = 0) => {
      const value = Number(frameIndex);
      const safeCount = Math.max(1, Number(frameCount) || 0);
      const safeFallback = Math.min(Math.max(Number(fallbackIndex) || 0, 0), safeCount - 1);
      if (!Number.isFinite(value)) return safeFallback;
      const rounded = Math.round(value);
      return Math.min(Math.max(rounded, 0), safeCount - 1);
    };

    const getCoachMascotFramePath = (frameIndex, sequence = getCoachMascotSequence()) => {
      const framePaths =
        sequence && Array.isArray(sequence.framePaths) && sequence.framePaths.length
          ? sequence.framePaths
          : COACH_MASCOT_SEQUENCES.community.framePaths;
      const restFrame = Number.isFinite(sequence && sequence.restFrame)
        ? sequence.restFrame
        : framePaths.length - 1;
      const normalized = normalizeCoachMascotFrameIndex(frameIndex, framePaths.length, restFrame);
      return (
        framePaths[normalized] ||
        framePaths[Math.min(Math.max(restFrame, 0), Math.max(0, framePaths.length - 1))]
      );
    };

    const preloadCoachMascotFrames = () => {
      if (coachMascotFramesPreloaded) return;
      coachMascotFramesPreloaded = true;
      if (typeof Image === 'undefined') return;
      coachMascotFramePaths.forEach((path) => {
        const img = new Image();
        img.src = path;
      });
    };

    const renderCoachMascotFrame = (frameIndex, sequence = getCoachMascotSequence()) => {
      const frameCount =
        sequence && Array.isArray(sequence.framePaths) && sequence.framePaths.length
          ? sequence.framePaths.length
          : 1;
      const restFrame = Number.isFinite(sequence && sequence.restFrame) ? sequence.restFrame : 0;
      coachMascotFrameIndex = normalizeCoachMascotFrameIndex(frameIndex, frameCount, restFrame);
      if (!coachAvatar) return;
      if (!coachAvatarMascot) return;
      const nextSrc = getCoachMascotFramePath(coachMascotFrameIndex, sequence);
      if (coachAvatarMascot.getAttribute('src') !== nextSrc) {
        coachAvatarMascot.setAttribute('src', nextSrc);
      }
    };

    const startCoachMascotTalk = () => {
      if (!isAnimatedCoachMode(chatMode)) return;
      preloadCoachMascotFrames();
      coachMascotTalkRefs += 1;
      if (coachMascotTalkRefs > 1) return;
      if (coachAvatar) coachAvatar.classList.add('is-speaking');
      if (heroBubbleEl) heroBubbleEl.classList.add('is-speaking');
      if (coachMascotFrameTimer) {
        clearInterval(coachMascotFrameTimer);
        coachMascotFrameTimer = null;
      }
      const sequence = getCoachMascotSequence();
      const framePaths = Array.isArray(sequence.framePaths) ? sequence.framePaths : [];
      const restFrame = Number.isFinite(sequence.restFrame)
        ? sequence.restFrame
        : Math.max(0, framePaths.length - 1);
      const talkFrameIndexes = framePaths
        .map((_, idx) => idx)
        .filter((idx) => idx !== restFrame);
      if (!talkFrameIndexes.length) {
        renderCoachMascotFrame(restFrame, sequence);
        return;
      }
      let talkFramePos = 0;
      renderCoachMascotFrame(talkFrameIndexes[talkFramePos], sequence);
      coachMascotFrameTimer = setInterval(() => {
        if (coachMascotTalkRefs <= 0) return;
        const liveSequence = getCoachMascotSequence();
        const liveFramePaths = Array.isArray(liveSequence.framePaths) ? liveSequence.framePaths : [];
        const liveRestFrame = Number.isFinite(liveSequence.restFrame)
          ? liveSequence.restFrame
          : Math.max(0, liveFramePaths.length - 1);
        const liveTalkFrameIndexes = liveFramePaths
          .map((_, idx) => idx)
          .filter((idx) => idx !== liveRestFrame);
        if (!liveTalkFrameIndexes.length) return;
        talkFramePos = (talkFramePos + 1) % liveTalkFrameIndexes.length;
        renderCoachMascotFrame(liveTalkFrameIndexes[talkFramePos], liveSequence);
      }, COACH_MASCOT_FRAME_INTERVAL_MS);
    };

    const stopCoachMascotTalk = (options = {}) => {
      const { settle = true, all = false } = options;
      if (all) {
        coachMascotTalkRefs = 0;
      } else {
        coachMascotTalkRefs = Math.max(0, coachMascotTalkRefs - 1);
      }
      if (coachMascotTalkRefs > 0) return;
      if (coachMascotFrameTimer) {
        clearInterval(coachMascotFrameTimer);
        coachMascotFrameTimer = null;
      }
      if (coachAvatar) coachAvatar.classList.remove('is-speaking');
      if (heroBubbleEl) heroBubbleEl.classList.remove('is-speaking');
      if (settle) {
        const sequence = getCoachMascotSequence();
        const restFrame = Number.isFinite(sequence && sequence.restFrame)
          ? sequence.restFrame
          : Math.max(0, (Array.isArray(sequence && sequence.framePaths) ? sequence.framePaths.length : 1) - 1);
        renderCoachMascotFrame(restFrame, sequence);
      }
    };

    const setTalkState = (state) => {
      talkState = state;
      if (chatControls) {
        chatControls.dataset.state = state;
      }
      if (recordBtn) recordBtn.hidden = state !== TALK_STATE_IDLE;
      if (recordingUi) recordingUi.hidden = state !== TALK_STATE_RECORDING;
      if (reviewUi) reviewUi.hidden = state !== TALK_STATE_REVIEW;
      if (state !== TALK_STATE_REVIEW) {
        setPreviewPlaying(false);
        previewAudio = null;
      }
      if (state === TALK_STATE_IDLE) {
        recordingDurationMs = 0;
        setTimerText(recordingTimerEl, 0);
        setTimerText(reviewTimerEl, 0);
        resetWaveBars(recordingBars);
        resetWaveBars(reviewBars);
      }
      placeSendButton();
      updateSendButtonIcon();
      updateTextRowVisibility();
      updateChatbotOneLineLayout();
    };

    const startRecordingTimer = () => {
      if (recordingTimer) {
        clearInterval(recordingTimer);
      }
      recordingStartedAt = Date.now();
      recordingDurationMs = 0;
      setTimerText(recordingTimerEl, 0);
      recordingTimer = setInterval(() => {
        setTimerText(recordingTimerEl, Date.now() - recordingStartedAt);
      }, 200);
    };

    const stopRecordingTimer = () => {
      if (recordingTimer) {
        clearInterval(recordingTimer);
        recordingTimer = null;
      }
      if (recordingStartedAt) {
        recordingDurationMs = Math.max(0, Date.now() - recordingStartedAt);
      }
      recordingStartedAt = 0;
      setTimerText(reviewTimerEl, recordingDurationMs);
    };

    const stopWaveMonitor = () => {
      if (waveFrame) {
        cancelAnimationFrame(waveFrame);
        waveFrame = null;
      }
      if (waveSource) {
        try {
          waveSource.disconnect();
        } catch (err) {
          // no-op
        }
        waveSource = null;
      }
      waveAnalyser = null;
      waveData = null;
      if (waveContext) {
        if (typeof waveContext.close === 'function') {
          waveContext.close().catch(() => {});
        }
        waveContext = null;
      }
    };

    const startWaveMonitor = (stream) => {
      stopWaveMonitor();
      if (!stream || !recordingBars.length) return;
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      waveContext = new AudioContext();
      if (typeof waveContext.resume === 'function') {
        waveContext.resume().catch(() => {});
      }
      waveAnalyser = waveContext.createAnalyser();
      waveAnalyser.fftSize = 256;
      waveAnalyser.smoothingTimeConstant = 0.8;
      waveData = new Uint8Array(waveAnalyser.frequencyBinCount);
      waveSource = waveContext.createMediaStreamSource(stream);
      waveSource.connect(waveAnalyser);
      const update = () => {
        if (!waveAnalyser || !waveData) return;
        waveAnalyser.getByteFrequencyData(waveData);
        const values = new Array(recordingBars.length).fill(0);
        const bins = waveData.length || 1;
        for (let i = 0; i < recordingBars.length; i += 1) {
          const idx = Math.min(bins - 1, Math.floor((i / recordingBars.length) * bins));
          values[i] = waveData[idx] / 255;
        }
        recordingWaveValues = values;
        setWaveBars(recordingBars, values);
        waveFrame = requestAnimationFrame(update);
      };
      update();
    };

    const computeWaveform = (audioBuffer) => {
      const bars = reviewBars.length || recordingBars.length;
      if (!audioBuffer || !bars) return [];
      const channel = audioBuffer.getChannelData(0);
      if (!channel || !channel.length) return [];
      const samplesPerBar = Math.max(1, Math.floor(channel.length / bars));
      const values = new Array(bars).fill(0);
      for (let i = 0; i < bars; i += 1) {
        const start = i * samplesPerBar;
        const end = Math.min(channel.length, start + samplesPerBar);
        let peak = 0;
        for (let j = start; j < end; j += 16) {
          const value = Math.abs(channel[j]);
          if (value > peak) peak = value;
        }
        values[i] = peak;
      }
      const maxValue = Math.max(...values, 0.01);
      return values.map((value) => Math.min(1, value / maxValue));
    };

    const renderReviewWaveform = async (blob) => {
      if (!blob || !reviewBars.length) return;
      try {
        const buffer = await decodeAudioBlob(blob);
        const values = computeWaveform(buffer);
        if (values.length) {
          reviewWaveValues = values;
          setWaveBars(reviewBars, values);
        }
        if (buffer && typeof buffer.duration === 'number') {
          recordingDurationMs = Math.round(buffer.duration * 1000);
          setTimerText(reviewTimerEl, recordingDurationMs);
        }
      } catch (err) {
        const fallback = recordingWaveValues.length
          ? recordingWaveValues
          : new Array(reviewBars.length).fill(0.2);
        reviewWaveValues = fallback;
        setWaveBars(reviewBars, fallback);
      }
    };

    const setRecordButton = (recording) => {
      isRecording = recording;
      if (!recordBtn) return;
      recordBtn.classList.toggle('is-recording', recording);
      recordBtn.setAttribute('aria-pressed', recording ? 'true' : 'false');
    };

    const updateDraftButtons = () => {
      if (!previewBtn || !sendBtn) return;
      if (!controlsBaseEnabled || (chatMode === 'chatbot' && isChatbotDailyLimitActive())) {
        previewBtn.disabled = true;
        sendBtn.disabled = true;
        return;
      }
      const typedText = textInput ? textInput.value.trim() : '';
      const hasTranscript = Boolean(draftTranscript) || Boolean(typedText);
      const hasPlayback =
        Boolean(draftAudioUrl) ||
        (Boolean(draftSpeakText) && canSpeechPlayback()) ||
        (Boolean(typedText) && canSpeechPlayback());
      previewBtn.disabled = !hasTranscript || !hasPlayback;
      const hasLoggedUser =
        Boolean(window.user && window.user.id !== undefined && window.user.id !== null);
      if (chatMode === 'community' && !hasLoggedUser) {
        sendBtn.disabled = true;
        return;
      }
      if (chatMode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId) {
        sendBtn.disabled = true;
        return;
      }
      if (!isChatbotRealtimeAvailable()) {
        sendBtn.disabled = true;
        return;
      }
      sendBtn.disabled = !hasTranscript;
    };

    const applyControlsEnabled = () => {
      const limited = chatMode === 'chatbot' && isChatbotDailyLimitActive();
      const enabled = controlsBaseEnabled && !limited;
      if (recordBtn) recordBtn.disabled = !enabled;
      if (stopBtn) stopBtn.disabled = !enabled;
      if (cancelBtn) cancelBtn.disabled = !enabled;
      if (!enabled) {
        if (previewBtn) previewBtn.disabled = true;
        if (sendBtn) sendBtn.disabled = true;
        if (textInput) textInput.disabled = true;
      } else {
        if (textInput) {
          textInput.disabled = Boolean(chatMode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId);
        }
        updateDraftButtons();
      }
      if (limited) {
        setHint(getChatbotDailyLimitHint());
      }
    };

    const setControlsEnabled = (enabled) => {
      controlsBaseEnabled = Boolean(enabled);
      applyControlsEnabled();
    };

    const showLoadingState = () => {
      accessLoading = true;
      if (loadingPanel) loadingPanel.hidden = false;
      if (loginPanel) loginPanel.hidden = true;
      if (lockedPanel) lockedPanel.hidden = true;
      if (accessPanel) accessPanel.hidden = false;
      if (chatPanel) chatPanel.hidden = true;
      setControlsEnabled(false);
      setHint(uiCopy.loadingUser);
      updateComposerCardVisibility();
    };

    const hideLoadingState = () => {
      if (!accessLoading) return;
      accessLoading = false;
      if (loadingPanel) loadingPanel.hidden = true;
    };

    const clearDraft = (revokeUrl) => {
      if (revokeUrl && draftAudioUrl) {
        URL.revokeObjectURL(draftAudioUrl);
      }
      draftTranscript = '';
      draftAudioUrl = '';
      draftSpeakText = '';
      if (textInput) textInput.value = '';
      updateDraftButtons();
      if (!isRecording) {
        setTalkState(TALK_STATE_IDLE);
      }
    };

    const setDraft = ({ transcript, audioUrl, speakText, simulated, notice }) => {
      if (draftAudioUrl && draftAudioUrl !== audioUrl) {
        URL.revokeObjectURL(draftAudioUrl);
      }
      draftTranscript = transcript;
      draftAudioUrl = audioUrl || '';
      draftSpeakText = speakText || '';
      if (textInput) textInput.value = '';
      updateDraftButtons();
      if (!isRecording) {
        setTalkState(TALK_STATE_REVIEW);
      }
      const label = simulated ? uiCopy.transcriptSimulated : uiCopy.transcriptReady;
      const hintText = notice ? `${notice} ${label}: "${transcript}"` : `${label}: "${transcript}"`;
      setHint(hintText);
    };

    const cancelDraft = () => {
      stopPlayback();
      if (isRecording) {
        stopActiveCapture();
      }
      if (pendingAudioUrl) {
        URL.revokeObjectURL(pendingAudioUrl);
        pendingAudioUrl = '';
      }
      if (finalizeTimer) {
        clearTimeout(finalizeTimer);
        finalizeTimer = null;
      }
      clearDraft(true);
      if (defaultHint) {
        setHint(defaultHint);
      }
    };

    const pickTranscript = () => {
      const transcripts = resolveCopyList(uiCopy.sampleTranscripts, DEFAULT_SAMPLE_TRANSCRIPTS);
      return transcripts[Math.floor(Math.random() * transcripts.length)];
    };

    const pickBotReply = (text) => {
      const templates = resolveCopyList(uiCopy.botTemplates, DEFAULT_BOT_TEMPLATES);
      const template = templates[Math.floor(Math.random() * templates.length)] || '{text}';
      return String(template).replace(/\{text\}/g, String(text || ''));
    };

    const resetSpeechState = () => {
      speechTranscript = '';
      speechInterim = '';
      speechFailed = false;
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
        stored = await writeBlobForTranscription(prepared, 'talk');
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

    const updateSpeechHint = () => {
      if (!isRecording) return;
      const preview = `${speechTranscript} ${speechInterim}`.trim();
      if (preview) {
        setHint(uiCopy.hintListening(preview));
      }
    };

    const finalizePendingDraft = (forceSimulated, overrideTranscript) => {
      if (!pendingAudioUrl) return;
      const transcript = forceSimulated
        ? ''
        : typeof overrideTranscript === 'string'
          ? overrideTranscript
          : speechTranscript || speechInterim;
      const finalText = transcript || pickTranscript();
      const simulated = !transcript;
      let notice = '';
      if (simulated) {
        if (!canTranscribe()) {
          notice = uiCopy.transcriptionUnavailable;
        } else if (speechFailed) {
          notice = uiCopy.transcriptionFailed;
        } else {
          notice = `${uiCopy.transcriptSimulated}.`;
        }
      }
      setDraft({
        transcript: finalText,
        audioUrl: pendingAudioUrl,
        speakText: finalText,
        simulated,
        notice: notice || undefined
      });
      pendingAudioUrl = '';
      if (finalizeTimer) {
        clearTimeout(finalizeTimer);
        finalizeTimer = null;
      }
      recordedChunks = [];
    };

    const startSpeechRecognition = () => {
      if (canNativeFileTranscribe()) {
        return false;
      }
      if (isNativeSpeechSupported()) {
        speechRecognizer = { native: true };
        startNativeSpeechRecognition().catch(() => {
          speechFailed = true;
          nativeSpeechActive = false;
          speechRecognizer = null;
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
        updateSpeechHint();
      };
      recognition.onerror = (event) => {
        console.warn('[chat] speech recognition error', event);
        speechFailed = true;
      };
      recognition.onend = () => {
        speechRecognizer = null;
        if (pendingAudioUrl) {
          finalizePendingDraft(false);
        }
      };
      try {
        recognition.start();
        return true;
      } catch (err) {
        console.warn('[chat] speech recognition start error', err);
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
        console.warn('[chat] speech recognition stop error', err);
      }
    };

    const abortSpeechRecognition = () => {
      if (nativeSpeechActive) {
        stopNativeSpeechRecognition({ finalize: false }).catch(() => {
          // no-op
        });
        return;
      }
      if (!speechRecognizer) return;
      try {
        speechRecognizer.onresult = null;
        speechRecognizer.onerror = null;
        speechRecognizer.onend = null;
        speechRecognizer.abort();
      } catch (err) {
        console.warn('[chat] speech recognition abort error', err);
      }
      speechRecognizer = null;
    };

    const stopActiveCapture = () => {
      if (pendingAudioUrl) {
        URL.revokeObjectURL(pendingAudioUrl);
        pendingAudioUrl = '';
      }
      if (finalizeTimer) {
        clearTimeout(finalizeTimer);
        finalizeTimer = null;
      }
      abortSpeechRecognition();
      if (mediaRecorder) {
        try {
          mediaRecorder.ondataavailable = null;
          mediaRecorder.onstop = null;
        } catch (err) {
          // no-op
        }
        try {
          if (mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
          }
        } catch (err) {
          // no-op
        }
        mediaRecorder = null;
      }
      if (recordingStream) {
        recordingStream.getTracks().forEach((track) => track.stop());
        recordingStream = null;
      }
      recordedChunks = [];
      stopWaveMonitor();
      stopRecordingTimer();
      setTalkState(TALK_STATE_IDLE);
      setRecordButton(false);
    };

	    const stopPlayback = () => {
	      playbackRequestToken += 1;
	      stopCoachMascotTalk({ settle: true, all: true });
	      clearActiveMessagePlayback();
	      const ttsPlugin = getNativeTtsPlugin();
      if (ttsPlugin && typeof ttsPlugin.stop === 'function') {
        try {
          Promise.resolve(ttsPlugin.stop()).catch(() => {});
        } catch (err) {
          // no-op
        }
      }
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
        if (previewAudio === activeAudio) {
          previewAudio = null;
          setPreviewPlaying(false);
        }
        activeAudio = null;
      }
      if (canSpeak()) {
        if (typeof window.cancelWebSpeech === 'function') {
          window.cancelWebSpeech();
        } else {
          window.speechSynthesis.cancel();
        }
      }
      if (isPreviewPlaying) {
        setPreviewPlaying(false);
        previewAudio = null;
      }
	    };

	    const playAudioUrl = (url, options = {}) => {
	      const { skipStop = false, messageId = '', playbackSource = '', onStart, onEnd, onError } = options;
	      if (!url) return false;
	      if (!skipStop) {
	        stopPlayback();
	      }
	      const resolvedSource = inferPlaybackSource({ audioUrl: url, audioKind: playbackSource });
	      let startedTalk = false;
	      let startTalkTimer = null;
	      const clearStartTalkTimer = () => {
	        if (!startTalkTimer) return;
	        clearTimeout(startTalkTimer);
	        startTalkTimer = null;
	      };
	      const startTalk = () => {
	        clearStartTalkTimer();
	        if (startedTalk) return;
	        startedTalk = true;
	        startCoachMascotTalk();
	      };
	      const startTalkOnAudible = () => {
	        clearStartTalkTimer();
	        startTalkTimer = setTimeout(startTalk, COACH_MASCOT_AUDIO_START_DELAY_MS);
	      };
	      let releasedTalk = false;
	      const releaseTalk = () => {
	        if (releasedTalk) return;
	        releasedTalk = true;
	        clearStartTalkTimer();
	        clearActiveMessagePlayback(messageId);
	        stopCoachMascotTalk({ settle: true });
	      };
	      const preparedEntry = getPreparedMessageAudioEntry(messageId, url);
	      const audio = preparedEntry && preparedEntry.audio ? preparedEntry.audio : new Audio(url);
	      audio.preload = 'auto';
	      if (!preparedEntry) {
	        audio.src = url;
	      }
	      try {
	        audio.currentTime = 0;
	      } catch (_err) {
	        // no-op
	      }
	      activeAudio = audio;
	      audio.onplaying = () => {
	        setActiveMessagePlayback(messageId, resolvedSource);
	        startTalkOnAudible();
	        if (typeof onStart === 'function') onStart(resolvedSource);
	      };
	      const playPromise = audio.play();
	      if (playPromise && typeof playPromise.then === 'function') {
	        playPromise
	          .then(() => {})
	          .catch((err) => {
	            console.warn('[chat] audio play error', err);
	            if (activeAudio === audio) activeAudio = null;
	            releaseTalk();
	            if (typeof onError === 'function') onError(err);
	          });
	      }
	      audio.onended = () => {
	        if (activeAudio === audio) activeAudio = null;
	        releaseTalk();
	        if (typeof onEnd === 'function') onEnd();
	      };
	      audio.onerror = () => {
	        if (activeAudio === audio) activeAudio = null;
	        releaseTalk();
	        if (typeof onError === 'function') onError(new Error('audio-url-error'));
	      };
	      return true;
	    };

    const playSpeechWeb = (text, options = {}) => {
      const {
        onStart,
        onEnd,
        onError,
        skipStop = false,
        messageId = '',
        playbackSource = 'native',
        ttsLang = 'en-US'
      } = options;
      if (!text || !canSpeak()) return false;
      if (!skipStop) {
        stopPlayback();
      }
      let startedTalk = false;
      const startTalk = () => {
        if (startedTalk) return;
        startedTalk = true;
        setActiveMessagePlayback(messageId, playbackSource);
        startCoachMascotTalk();
      };
      let releasedTalk = false;
      const releaseTalk = () => {
        if (releasedTalk) return;
        releasedTalk = true;
        clearActiveMessagePlayback(messageId);
        stopCoachMascotTalk({ settle: true });
      };
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = ttsLang || 'en-US';
      utter.onstart = () => {
        startTalk();
        if (typeof onStart === 'function') onStart(playbackSource);
      };
      utter.onend = () => {
        releaseTalk();
        if (typeof onEnd === 'function') onEnd();
      };
      utter.onerror = (err) => {
        releaseTalk();
        if (typeof onError === 'function') onError(err);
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
          if (typeof onError === 'function') onError(new Error('web-tts-unavailable'));
          return false;
        }
        return true;
      } catch (err) {
        if (typeof onError === 'function') onError(err);
        return false;
      }
    };

    const playSpeech = (text, options = {}) => {
      const {
        onStart,
        onEnd,
        onError,
        skipStop = false,
        messageId = '',
        playbackSource = 'native',
        ttsLang = 'en-US'
      } = options;
      if (!text) return false;
      if (!skipStop) {
        stopPlayback();
      }

      const ttsPlugin = getNativeTtsPlugin();
      if (ttsPlugin && typeof ttsPlugin.speak === 'function') {
        let startedTalk = false;
        let startTalkTimer = null;
        const clearStartTalkTimer = () => {
          if (!startTalkTimer) return;
          clearTimeout(startTalkTimer);
          startTalkTimer = null;
        };
        const startTalk = () => {
          clearStartTalkTimer();
          if (startedTalk) return;
          startedTalk = true;
          setActiveMessagePlayback(messageId, playbackSource);
          startCoachMascotTalk();
          if (typeof onStart === 'function') onStart(playbackSource);
        };
        let releasedTalk = false;
        const releaseTalk = () => {
          if (releasedTalk) return;
          releasedTalk = true;
          clearStartTalkTimer();
          clearActiveMessagePlayback(messageId);
          stopCoachMascotTalk({ settle: true });
        };
        startTalk();
        Promise.resolve(
          ttsPlugin.speak({
            text,
            lang: ttsLang || 'en-US',
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            category: 'ambient',
            queueStrategy: 1
          })
        )
          .then(() => {
            releaseTalk();
            if (typeof onEnd === 'function') onEnd();
          })
          .catch((err) => {
            releaseTalk();
            const startedWeb = playSpeechWeb(text, {
              onStart,
              onEnd,
              onError,
              skipStop: true,
              messageId,
              playbackSource,
              ttsLang
            });
            if (!startedWeb && typeof onError === 'function') {
              onError(err);
            }
          });
        return true;
      }
      return playSpeechWeb(text, {
        onStart,
        onEnd,
        onError,
        skipStop: true,
        messageId,
        playbackSource,
        ttsLang
      });
    };

    const playPreviewAudio = ({ audioUrl, speakText }) => {
      if (isPreviewPlaying) {
        stopPlayback();
        return;
      }
      if (audioUrl) {
        stopPlayback();
        let startedTalk = false;
        let startTalkTimer = null;
        const clearStartTalkTimer = () => {
          if (!startTalkTimer) return;
          clearTimeout(startTalkTimer);
          startTalkTimer = null;
        };
        const startTalk = () => {
          clearStartTalkTimer();
          if (startedTalk) return;
          startedTalk = true;
          startCoachMascotTalk();
        };
        const startTalkOnAudible = () => {
          clearStartTalkTimer();
          startTalkTimer = setTimeout(startTalk, COACH_MASCOT_AUDIO_START_DELAY_MS);
        };
        let releasedTalk = false;
        const releaseTalk = () => {
          if (releasedTalk) return;
          releasedTalk = true;
          clearStartTalkTimer();
          stopCoachMascotTalk({ settle: true });
        };
        const audio = new Audio(audioUrl);
        activeAudio = audio;
        previewAudio = audio;
        setPreviewPlaying(true);
        audio.onplaying = startTalkOnAudible;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {})
            .catch((err) => {
              console.warn('[chat] audio play error', err);
              releaseTalk();
              if (previewAudio === audio) {
                previewAudio = null;
                setPreviewPlaying(false);
              }
              if (activeAudio === audio) activeAudio = null;
            });
        }
        audio.onended = () => {
          releaseTalk();
          if (previewAudio === audio) {
            previewAudio = null;
            setPreviewPlaying(false);
          }
          if (activeAudio === audio) activeAudio = null;
        };
        audio.onerror = () => {
          releaseTalk();
          if (previewAudio === audio) {
            previewAudio = null;
            setPreviewPlaying(false);
          }
          if (activeAudio === audio) activeAudio = null;
        };
        return;
      }
      if (!speakText) return;
      stopPlayback();
      setPreviewPlaying(true);
      const started = playSpeech(speakText, {
        skipStop: true,
        onEnd: () => setPreviewPlaying(false),
        onError: () => setPreviewPlaying(false)
      });
      if (!started) {
        setPreviewPlaying(false);
      }
    };

	    const playChatbotAlignedMessageAudio = async (text, requestToken, options = {}) => {
	      const { messageId = '', onStart, onEnd, onError } = options;
	      if (!text) return false;
	      if (requestToken !== playbackRequestToken) return false;
	      let payload = null;
	      try {
	        payload = await fetchChatbotAlignedTts(text, 'en-US');
	      } catch (err) {
	        payload = null;
	      }
	      if (requestToken !== playbackRequestToken) return false;
	      if (!payload || payload.ok === false) return false;
	      const audioUrl = typeof payload.audio_url === 'string' ? payload.audio_url.trim() : '';
	      if (!audioUrl) return false;
	      return playAudioUrl(audioUrl, {
	        skipStop: true,
	        messageId,
	        playbackSource: normalizeAudioKind(payload.audio_kind || payload.provider || 'polly') || 'polly',
	        onStart,
	        onEnd,
	        onError
	      });
	    };

	    const playMessageAudio = ({ id, audioUrl, audioKind, speakText, mode, role, onStart, onEnd, onError }) => {
	      const normalizedRole = role === 'bot' ? 'bot' : 'user';
	      const targetMode = mode === 'chatbot' ? 'chatbot' : 'catbot';
	      const messageId = id ? String(id).trim() : '';
	      const playbackSource = inferPlaybackSource({ audioUrl, audioKind });
	      if (audioUrl) {
	        return playAudioUrl(audioUrl, {
	          messageId,
	          playbackSource,
	          onStart,
	          onEnd,
	          onError: (err) => {
	            if (!speakText) {
	              if (typeof onError === 'function') onError(err);
	              return;
	            }
	            const fallbackStarted = playSpeech(speakText, {
	              skipStop: true,
	              messageId,
	              playbackSource: 'native',
	              onStart,
	              onEnd,
	              onError
	            });
	            if (!fallbackStarted && typeof onError === 'function') {
	              onError(err);
	            }
	          }
	        });
	      }
	      if (!speakText) return;

	      const wantsAlignedChatbotAudio =
	        targetMode === 'chatbot' &&
	        normalizedRole === 'bot' &&
	        getSharedAudioMode() === SHARED_AUDIO_MODE_GENERATED &&
	        !isChatbotAlignedTtsBlockedByLimit();

	      if (!wantsAlignedChatbotAudio) {
	        return playSpeech(speakText, { messageId, playbackSource, onStart, onEnd, onError });
	      }

	      stopPlayback();
	      const requestToken = playbackRequestToken;
	      playChatbotAlignedMessageAudio(speakText, requestToken, { messageId, onStart, onEnd, onError })
	        .then((started) => {
	          if (started) return;
	          if (requestToken !== playbackRequestToken) return;
	          playSpeech(speakText, {
	            skipStop: true,
	            messageId,
	            playbackSource: 'native',
	            onStart,
	            onEnd,
	            onError
	          });
	        })
	        .catch(() => {
	          if (requestToken !== playbackRequestToken) return;
	          playSpeech(speakText, {
	            skipStop: true,
	            messageId,
	            playbackSource: 'native',
	            onStart,
	            onEnd,
	            onError
	          });
	        });
	      return true;
	    };

    const resolveTalkStorageKey = (userId) =>
      `${TALK_STORAGE_PREFIX}${userId ? String(userId) : 'anon'}`;

    const readDebugChatMode = () => {
      try {
        const raw = String(localStorage.getItem(CHAT_MODE_DEBUG_KEY) || '')
          .trim()
          .toLowerCase();
        if (raw === 'private' || raw === 'public') return raw;
        if (raw === 'community') return 'public';
        if (raw === 'chatbot' || raw === 'coach') return isChatbotFeatureEnabled() ? 'coach' : 'public';
        if (raw === 'catbot') return isCatbotFeatureEnabled() ? 'catbot' : 'public';
      } catch (err) {
        // no-op
      }
      return 'public';
    };

    const writeDebugChatMode = (mode) => {
      const raw = String(mode || '').trim().toLowerCase();
      let normalizedMode = raw === 'chatbot' ? 'coach' : raw;
      if (raw === 'community') normalizedMode = 'public';
      if (raw === 'catbot' && !isCatbotFeatureEnabled()) normalizedMode = 'public';
      if (normalizedMode === 'coach' && !isChatbotFeatureEnabled()) {
        normalizedMode = 'public';
      }
      if (
        normalizedMode !== 'catbot' &&
        normalizedMode !== 'coach' &&
        normalizedMode !== 'community' &&
        normalizedMode !== 'public' &&
        normalizedMode !== 'private'
      ) return;
      try {
        localStorage.setItem(CHAT_MODE_DEBUG_KEY, normalizedMode);
      } catch (err) {
        // no-op
      }
    };

    const getVisibleChatMode = () => {
      if (chatMode === 'chatbot') return 'coach';
      if (chatMode === 'community') return communityView === 'dm' ? 'private' : 'public';
      return 'catbot';
    };

    const updateModeToggleUi = () => {
      if (!modeToggle) return;
      const activeMode = getVisibleChatMode();
      modeToggle.querySelectorAll('.chat-mode-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === activeMode);
      });
      const catbotBtn = modeToggle.querySelector('[data-mode="catbot"]');
      if (catbotBtn) {
        catbotBtn.hidden = !isCatbotFeatureEnabled();
      }
      const coachBtn = modeToggle.querySelector('[data-mode="coach"]');
      if (coachBtn) {
        coachBtn.hidden = !isChatbotFeatureEnabled();
      }
      updateCommunityNavUnreadUi();
    };

    const sanitizeTalkMessage = (message) => {
      if (!message || typeof message !== 'object') return null;
      const role = message.role === 'bot' ? 'bot' : 'user';
      const text = normalizeChatText(message.text);
      if (!text) return null;
      const idRaw =
        message.id !== undefined && message.id !== null ? String(message.id).trim() : '';
      const failed = role === 'user' ? Boolean(message.failed) : false;
      const sendStateRaw = pickFirstText(message.sendState, message.send_state);
      const sendState =
        role === 'user' && (sendStateRaw === 'sending' || sendStateRaw === 'sent' || sendStateRaw === 'failed')
          ? sendStateRaw
          : '';
      const speakText = normalizeChatText(message.speakText) || text;
      const audioUrl = sanitizeStoredAudioUrl(message.audioUrl || message.audio_url);
      const audioKind = normalizeAudioKind(message.audioKind || message.audio_kind);
      const createdAt = pickFirstText(
        message.createdAt,
        message.created_at,
        message.published,
        message.timestamp
      );
      return {
        id: idRaw,
        clientMessageId: pickFirstText(message.clientMessageId, message.client_message_id),
        role,
        text,
        audioUrl,
        audioKind,
        speakText,
        failed,
        sendState,
        createdAt,
        deliveredAt: pickFirstText(message.deliveredAt, message.delivered_at),
        deliveredUserId: pickFirstText(message.deliveredUserId, message.delivered_user_id),
        deliveredUuid: pickFirstText(message.deliveredUuid, message.delivered_uuid),
        actorId: pickFirstText(message.actorId, message.actor_id),
        actorName: pickFirstText(message.actorName, message.actor_name),
        actorAvatar: pickFirstText(message.actorAvatar, message.actor_avatar),
        actorApp: pickFirstText(message.actorApp, message.actor_app)
      };
    };

    const normalizeStoredTimeline = (value) =>
      Array.isArray(value) ? value.map(sanitizeTalkMessage).filter(Boolean) : [];

    const readStoredTimelines = (key) => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const catbot = normalizeStoredTimeline(parsed.catbot);
        const chatbot = normalizeStoredTimeline(parsed.chatbot);
        const community = normalizeStoredTimeline(parsed.community);
        return { catbot, chatbot, community };
      } catch (err) {
        return null;
      }
    };

    const persistTalkTimelines = () => {
      try {
        const payload = {
          catbot: chatThreads.catbot.map(sanitizeTalkMessage).filter(Boolean),
          chatbot: chatThreads.chatbot.map(sanitizeTalkMessage).filter(Boolean),
          community: chatThreads.community.map(sanitizeTalkMessage).filter(Boolean)
        };
        localStorage.setItem(talkStorageKey, JSON.stringify(payload));
      } catch (err) {
        // no-op
      }
    };

    const getThread = (mode, options = {}) => {
      if (mode === 'chatbot') return chatThreads.chatbot;
      if (mode === 'community') {
        const scope = pickFirstText(options.scope, communityView);
        const roomId = pickFirstText(options.roomId, activeCommunityDmRoomId);
        if (scope === 'dm') {
          return ensureCommunityDmThread(roomId);
        }
        return chatThreads.community;
      }
      return chatThreads.catbot;
    };

    const createChatMessageId = () =>
      `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const isVisibleThread = (mode, options = {}) => {
      if (mode !== chatMode) return false;
      if (mode !== 'community') return true;
      const scope = pickFirstText(options.scope, communityView);
      const roomId = pickFirstText(options.roomId, activeCommunityDmRoomId);
      if (scope !== communityView) return false;
      if (scope === 'dm') {
        return Boolean(roomId) && roomId === activeCommunityDmRoomId;
      }
      return true;
    };

    const updateThreadMessage = (mode, messageId, updater, options = {}) => {
      if (!messageId || typeof updater !== 'function') return null;
      const thread = getThread(mode, options);
      const index = thread.findIndex((item) => item && item.id === messageId);
      if (index < 0) return null;
      const current = thread[index];
      const next = updater({ ...current });
      if (!next || typeof next !== 'object') return current;
      thread[index] = next;
      persistTalkTimelines();
      if (options.rerender !== false && isVisibleThread(mode, options)) {
        renderThread(mode);
      }
      return next;
    };

    const updateThreadMessageBy = (mode, matcher, updater, options = {}) => {
      if (typeof matcher !== 'function' || typeof updater !== 'function') return null;
      const thread = getThread(mode, options);
      const index = thread.findIndex((item) => item && matcher(item));
      if (index < 0) return null;
      const current = thread[index];
      const next = updater({ ...current });
      if (!next || typeof next !== 'object') return current;
      thread[index] = next;
      persistTalkTimelines();
      if (options.rerender !== false && isVisibleThread(mode, options)) {
        renderThread(mode);
      }
      return next;
    };

    const replaceThreadMessages = (mode, messages, options = {}) => {
      const thread = getThread(mode, options);
      thread.length = 0;
      normalizeStoredTimeline(messages).forEach((message) => thread.push(message));
      persistTalkTimelines();
      if (options.rerender !== false && isVisibleThread(mode, options)) {
        renderThread(mode);
      }
      return thread;
    };

    const applyCommunityMessageModerationUpdate = (scope, roomId, data) => {
      const safeScope = pickFirstText(scope, 'public');
      const safeRoomId = pickFirstText(roomId);
      const messageId = pickFirstText(data && (data.message_id || data.messageId));
      const moderatedText = normalizeChatText(data && data.text);
      if (!messageId || !moderatedText) return false;
      const updated = updateThreadMessage(
        'community',
        messageId,
        (current) => ({
          ...current,
          text: moderatedText,
          speakText: moderatedText,
          deletedAt: pickFirstText(data && (data.deleted_at || data.deletedAt)),
          deleteReason: pickFirstText(data && (data.delete_reason || data.deleteReason))
        }),
        {
          scope: safeScope,
          roomId: safeRoomId,
          rerender: true
        }
      );
      if (safeScope === 'dm' && safeRoomId) {
        loadCommunityDmRooms({ force: true }).catch(() => {});
      }
      return Boolean(updated);
    };

    const loadTalkTimelinesForUser = (userId) => {
      const nextKey = resolveTalkStorageKey(userId);
      talkStorageKey = nextKey;
      let stored = readStoredTimelines(nextKey);
      if ((!stored || (!stored.catbot.length && !stored.chatbot.length)) && userId) {
        const legacy = readStoredTimelines(TALK_STORAGE_LEGACY);
        if (legacy && (legacy.catbot.length || legacy.chatbot.length)) {
          stored = legacy;
          try {
            localStorage.setItem(nextKey, JSON.stringify(legacy));
            localStorage.removeItem(TALK_STORAGE_LEGACY);
          } catch (err) {
            // no-op
          }
        }
      }
      chatThreads.catbot = stored ? stored.catbot : [];
      chatThreads.chatbot = stored ? stored.chatbot : [];
      chatThreads.community = stored ? stored.community : [];
      Object.keys(communityDmThreads).forEach((roomId) => {
        delete communityDmThreads[roomId];
      });
      return stored;
    };

    const syncActiveMessagePlaybackUi = () => {
      if (!threadEl) return;
      const activeId = activeMessagePlayback && activeMessagePlayback.id ? String(activeMessagePlayback.id) : '';
      const activeSource = activeId ? normalizeAudioKind(activeMessagePlayback.source) : '';
      threadEl.querySelectorAll('.chat-msg').forEach((msgEl) => {
        const isActive = Boolean(activeId) && msgEl.dataset.messageId === activeId;
        msgEl.classList.toggle('is-playing', isActive);
        msgEl.classList.toggle('is-playing-polly', isActive && activeSource === 'polly');
        msgEl.classList.toggle('is-playing-native', isActive && activeSource === 'native');
        msgEl.classList.toggle('is-playing-local', isActive && activeSource === 'local');
        const playBtn = msgEl.querySelector('.chat-play-btn');
        if (playBtn) {
          playBtn.classList.toggle('is-playing', isActive);
          if (isActive) {
            playBtn.dataset.playingSource = activeSource || '';
            playBtn.setAttribute('aria-pressed', 'true');
          } else {
            delete playBtn.dataset.playingSource;
            playBtn.removeAttribute('aria-pressed');
          }
          const iconEl = playBtn.querySelector('ion-icon');
          if (iconEl) {
            iconEl.setAttribute('name', isActive ? 'stop' : 'play');
          }
        }
      });
    };

    const setActiveMessagePlayback = (messageId, source) => {
      const nextId = messageId ? String(messageId).trim() : '';
      activeMessagePlayback = {
        id: nextId,
        source: normalizeAudioKind(source) || 'native'
      };
      syncActiveMessagePlaybackUi();
    };

    const clearActiveMessagePlayback = (messageId = '') => {
      const targetId = messageId ? String(messageId).trim() : '';
      if (targetId && activeMessagePlayback.id && activeMessagePlayback.id !== targetId) return;
      if (!activeMessagePlayback.id && !activeMessagePlayback.source) return;
      activeMessagePlayback = { id: '', source: '' };
      syncActiveMessagePlaybackUi();
    };

    const clearPreparedMessageAudio = (messageId = '') => {
      if (!messageId) {
        preparedMessageAudio.clear();
        return;
      }
      preparedMessageAudio.delete(String(messageId).trim());
    };

    const getPreparedMessageAudioEntry = (messageId, audioUrl = '') => {
      const key = messageId ? String(messageId).trim() : '';
      if (!key) return null;
      const entry = preparedMessageAudio.get(key);
      if (!entry) return null;
      if (audioUrl && entry.url !== audioUrl) return null;
      return entry;
    };

    const ensurePreparedMessageAudio = (messageId, audioUrl) => {
      const key = messageId ? String(messageId).trim() : '';
      const url = typeof audioUrl === 'string' ? audioUrl.trim() : '';
      if (!key || !url) return null;
      const existing = getPreparedMessageAudioEntry(key, url);
      if (existing) return existing;

      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
      audio.load();

      const entry = {
        id: key,
        url,
        audio,
        ready: false,
        readyPromise: null
      };

      entry.readyPromise = new Promise((resolve) => {
        let settled = false;
        const finish = (isReady) => {
          if (settled) return;
          settled = true;
          entry.ready = Boolean(isReady);
          audio.removeEventListener('canplay', onReady);
          audio.removeEventListener('canplaythrough', onReady);
          audio.removeEventListener('loadeddata', onReady);
          audio.removeEventListener('error', onFail);
          audio.removeEventListener('abort', onFail);
          resolve(entry.ready);
        };
        const onReady = () => finish(true);
        const onFail = () => finish(false);
        audio.addEventListener('canplay', onReady, { once: true });
        audio.addEventListener('canplaythrough', onReady, { once: true });
        audio.addEventListener('loadeddata', onReady, { once: true });
        audio.addEventListener('error', onFail, { once: true });
        audio.addEventListener('abort', onFail, { once: true });
      });

      preparedMessageAudio.set(key, entry);
      while (preparedMessageAudio.size > 12) {
        const oldestKey = preparedMessageAudio.keys().next();
        if (!oldestKey || oldestKey.done) break;
        if (oldestKey.value === key) break;
        preparedMessageAudio.delete(oldestKey.value);
      }

      return entry;
    };

    const getIntroCopy = (mode) => {
      if (mode === 'chatbot') return uiCopy.introChatbot;
      if (mode === 'community') {
        return communityView === 'dm' ? getCommunityDmIntro() : uiCopy.introCommunity;
      }
      return uiCopy.introCatbot;
    };

    const renderMessage = (
      {
        id,
        clientMessageId,
        role,
        text,
        audioUrl,
        audioKind,
        speakText,
        failed,
        sendState,
        createdAt,
        deliveredAt,
        actorName
      },
      mode
    ) => {
      if (!threadEl) return;
      const msgEl = document.createElement('div');
      msgEl.className = `chat-msg chat-msg-${role}`;
      if (id) msgEl.dataset.messageId = id;
      if (audioKind) msgEl.dataset.audioKind = normalizeAudioKind(audioKind);

      const bubbleEl = document.createElement('div');
      bubbleEl.className = 'chat-bubble';

      const textEl = document.createElement('p');
      textEl.className = 'chat-text';
      textEl.textContent = text;
      const isCommunityMessage = mode === 'community';
      if (isCommunityMessage) {
        const bodyEl = document.createElement('div');
        bodyEl.className = 'chat-bubble-body';
        const copyEl = document.createElement('div');
        copyEl.className = 'chat-bubble-copy';
        if (role !== 'user' && actorName) {
          const metaEl = document.createElement('div');
          metaEl.className = 'chat-msg-meta';
          metaEl.textContent = actorName || 'User';
          copyEl.appendChild(metaEl);
        }
        copyEl.appendChild(textEl);
        bodyEl.appendChild(copyEl);

        const isCommunityDmThread = mode === 'community' && communityView === 'dm';
        const effectiveSendState =
          role === 'user'
            ? pickFirstText(sendState) || (isCommunityDmThread ? 'sent' : '')
            : '';
        const isDelivered = role === 'user' && isCommunityDmThread && Boolean(pickFirstText(deliveredAt));
        const bubbleTime = formatCommunityBubbleTime(createdAt);
        const showBubbleTime = Boolean(bubbleTime) && effectiveSendState !== 'sending';
        const showStateIcon =
          role === 'user' &&
          (effectiveSendState === 'sending' ||
            effectiveSendState === 'failed' ||
            effectiveSendState === 'sent' ||
            isDelivered);
        if (showBubbleTime || showStateIcon) {
          const effectiveStateClass =
            effectiveSendState === 'failed'
              ? 'failed'
              : effectiveSendState === 'sending'
                ? 'sending'
                : isDelivered
                  ? 'delivered'
                  : effectiveSendState === 'sent'
                    ? 'sent'
                    : '';
          const stateEl = document.createElement('div');
          stateEl.className = `chat-msg-state${effectiveStateClass ? ` chat-msg-state-${effectiveStateClass}` : ''}`;
          if (showStateIcon) {
            const iconEl = document.createElement('ion-icon');
            iconEl.setAttribute(
              'name',
              effectiveSendState === 'failed'
                ? 'alert-circle-outline'
                : effectiveSendState === 'sending'
                  ? 'time-outline'
                  : isDelivered
                    ? 'checkmark-done'
                    : 'checkmark'
            );
            stateEl.appendChild(iconEl);
          }
          if (showBubbleTime) {
            const labelEl = document.createElement('span');
            labelEl.textContent = bubbleTime;
            stateEl.appendChild(labelEl);
          }
          bodyEl.appendChild(stateEl);
        }
        bubbleEl.appendChild(bodyEl);
      } else {
        bubbleEl.appendChild(textEl);
      }

      const allowAudioAction = mode === 'catbot' || mode === 'chatbot';
      const showAudioAction = allowAudioAction && (mode !== 'chatbot' || role === 'bot');
      const showRetryAction = mode === 'chatbot' && role === 'user' && Boolean(failed);
      if (showAudioAction || showRetryAction) {
        const actionEl = document.createElement('div');
        actionEl.className = 'chat-bubble-actions';
        if (showAudioAction) {
          const playBtn = document.createElement('button');
          playBtn.type = 'button';
          playBtn.className = 'chat-audio-btn chat-play-btn';
          playBtn.innerHTML = `<ion-icon name="play"></ion-icon><span>${role === 'user' ? uiCopy.listen : uiCopy.repeat}</span>`;
          if (!audioUrl && !speakText) {
            playBtn.disabled = true;
          }
          playBtn.addEventListener('pointerdown', (event) => {
            if (!isChatInputActive()) return;
            event.preventDefault();
            keepChatInputFocused({ scroll: true });
          });
          playBtn.addEventListener('click', () => {
            const targetId = id && String(id).trim() ? String(id).trim() : '';
            if (targetId && activeMessagePlayback.id === targetId) {
              stopPlayback();
              return;
            }
            playMessageAudio({ id, audioUrl, audioKind, speakText, role, mode });
          });
          actionEl.appendChild(playBtn);
        }
        if (showRetryAction) {
          const retryBtn = document.createElement('button');
          retryBtn.type = 'button';
          retryBtn.className = 'chat-audio-btn chat-retry-btn';
          retryBtn.innerHTML = `<ion-icon name="refresh"></ion-icon><span>${uiCopy.retrySend || 'Retry'}</span>`;
          retryBtn.addEventListener('pointerdown', (event) => {
            if (!isChatInputActive()) return;
            event.preventDefault();
            keepChatInputFocused({ scroll: true });
          });
          retryBtn.addEventListener('click', () => {
            if (!id) return;
            sendUserText(text, {
              audioUrl: '',
              speakText: speakText || text,
              retryMessageId: id
            });
          });
          actionEl.appendChild(retryBtn);
        }
        bubbleEl.appendChild(actionEl);
      }

      msgEl.appendChild(bubbleEl);
      threadEl.appendChild(msgEl);
      syncActiveMessagePlaybackUi();
      scrollThreadToBottom();
    };

    const removeTypingIndicator = () => {
      if (!threadEl) return;
      const existing = threadEl.querySelectorAll('.chat-msg-typing');
      existing.forEach((el) => el.remove());
    };

    const renderTypingIndicator = () => {
      if (!threadEl) return;
      if (threadEl.querySelector('.chat-msg-typing')) return;
      const msgEl = document.createElement('div');
      msgEl.className = 'chat-msg chat-msg-bot chat-msg-typing';
      msgEl.setAttribute('aria-label', uiCopy.typingAria);
      const bubbleEl = document.createElement('div');
      bubbleEl.className = 'chat-bubble chat-bubble-typing';
      bubbleEl.innerHTML = `
        <div class="chat-typing-dots" aria-hidden="true">
          <span></span><span></span><span></span>
        </div>
      `;
      msgEl.appendChild(bubbleEl);
      threadEl.appendChild(msgEl);
      scrollThreadToBottom();
    };

    const setTypingState = (mode, isTyping) => {
      const targetMode = mode || chatMode;
      typingState[targetMode] = Boolean(isTyping);
      if (targetMode !== chatMode) return;
      if (typingState[targetMode]) {
        renderTypingIndicator();
      } else {
        removeTypingIndicator();
      }
    };

    const clearThread = () => {
      if (!threadEl) return;
      threadEl.innerHTML = '';
      updateChatAutoScroll();
    };

    const renderThread = (mode) => {
      if (!threadEl) return;
      clearThread();
      const thread = getThread(mode);
      if (mode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId) {
        renderMessage(
          {
            id: '',
            role: 'bot',
            text: getCommunityDmIntro(),
            audioUrl: '',
            audioKind: '',
            speakText: '',
            failed: false,
            actorName: '',
            actorApp: ''
          },
          mode
        );
        return;
      }
      thread.forEach((message) => renderMessage(message, mode));
      if (typingState[mode]) {
        renderTypingIndicator();
      }
      scrollThreadToBottom();
      updateChatAutoScroll();
    };

    const appendMessage = (
      {
        id,
        clientMessageId,
        role,
        text,
        audioUrl,
        audioKind,
        speakText,
        failed,
        sendState,
        createdAt,
        deliveredAt,
        deliveredUserId,
        deliveredUuid,
        actorId,
        actorName,
        actorAvatar,
        actorApp
      },
      options = {}
    ) => {
      const targetMode = options.mode || chatMode;
      const shouldAutoplay = options.autoplay === true;
      const normalizedRole = role === 'bot' ? 'bot' : 'user';
      const normalizedText = normalizeChatText(text);
      if (!normalizedText) return;
      const normalizedId = id && String(id).trim() ? String(id).trim() : createChatMessageId();
      const normalizedSpeakText = normalizeChatText(speakText) || normalizedText;
      const normalizedAudioUrl = typeof audioUrl === 'string' ? audioUrl : '';
      const normalizedAudioKind = normalizeAudioKind(audioKind);
      const normalizedFailed = normalizedRole === 'user' ? Boolean(failed) : false;
      const normalizedClientMessageId = pickFirstText(options.clientMessageId, clientMessageId);
      const normalizedSendStateRaw = pickFirstText(options.sendState, sendState);
      const normalizedSendState =
        normalizedRole === 'user' &&
        (normalizedSendStateRaw === 'sending' ||
          normalizedSendStateRaw === 'sent' ||
          normalizedSendStateRaw === 'failed')
          ? normalizedSendStateRaw
          : '';
      const normalizedCreatedAt =
        pickFirstText(options.createdAt, createdAt) || new Date().toISOString();
      if (normalizedRole === 'bot') {
        typingState[targetMode] = false;
      }
      const thread = getThread(targetMode, options);
      if (thread.some((item) => item && item.id && item.id === normalizedId)) {
        return;
      }
      const message = {
        id: normalizedId,
        clientMessageId: normalizedClientMessageId,
        role: normalizedRole,
        text: normalizedText,
        audioUrl: normalizedAudioUrl,
        audioKind: normalizedAudioKind,
        speakText: normalizedSpeakText,
        failed: normalizedFailed,
        sendState: normalizedSendState,
        createdAt: normalizedCreatedAt,
        deliveredAt: pickFirstText(deliveredAt),
        deliveredUserId: pickFirstText(deliveredUserId),
        deliveredUuid: pickFirstText(deliveredUuid),
        actorId: pickFirstText(actorId),
        actorName: pickFirstText(actorName),
        actorAvatar: pickFirstText(actorAvatar),
        actorApp: pickFirstText(actorApp)
      };
      thread.push(message);
      persistTalkTimelines();
      if (isVisibleThread(targetMode, options)) {
        if (normalizedRole === 'bot') {
          removeTypingIndicator();
        }
        renderMessage(message, targetMode);
	        if (shouldAutoplay && normalizedRole === 'bot') {
	          playMessageAudio({
	            id: normalizedId,
	            audioUrl: normalizedAudioUrl,
	            audioKind: normalizedAudioKind,
	            speakText: normalizedSpeakText,
	            role: normalizedRole,
	            mode: targetMode
	          });
	        }
      }
    };

    const ensureIntroMessage = (mode) => {
      const targetMode = mode || chatMode;
      const targetScope = targetMode === 'community' ? communityView : '';
      const targetRoomId = targetMode === 'community' && targetScope === 'dm' ? activeCommunityDmRoomId : '';
      const thread = getThread(targetMode, { scope: targetScope, roomId: targetRoomId });
      if (thread.length) return;
      const introCopy = getIntroCopy(targetMode);
      appendMessage(
        {
          role: 'bot',
          text: introCopy,
          audioUrl: '',
          audioKind: '',
          speakText: introCopy,
          actorName: ''
        },
        { mode: targetMode, scope: targetScope, roomId: targetRoomId }
      );
    };

    const resetChatSession = ({ keepIntro, setDefaultHint, keepTimeline } = {}) => {
      stopPlayback();
      clearPreparedMessageAudio();
      stopActiveCapture();
      cancelAllSimulatedReplies();
      typingState.catbot = false;
      typingState.chatbot = false;
      clearDraft(true);
      retainedAudioUrls.forEach((url) => URL.revokeObjectURL(url));
      retainedAudioUrls.length = 0;
      clearThread();
      if (!keepTimeline) {
        chatThreads.catbot.length = 0;
        chatThreads.chatbot.length = 0;
        chatThreads.community.length = 0;
        persistTalkTimelines();
      }
      if (keepIntro) {
        ensureIntroMessage(chatMode);
      }
      if (setDefaultHint && defaultHint) {
        setHint(defaultHint);
      }
    };

    const finishRecording = (mimeType) => {
      if (!recordedChunks.length) {
        setHint(uiCopy.hintNoAudio);
        clearDraft(true);
        setTalkState(TALK_STATE_IDLE);
        return;
      }
      const blob = new Blob(recordedChunks, { type: mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      pendingAudioUrl = url;
      if (!recordingDurationMs && recordingStartedAt) {
        recordingDurationMs = Math.max(0, Date.now() - recordingStartedAt);
      }
      setTimerText(reviewTimerEl, recordingDurationMs);
      setTalkState(TALK_STATE_REVIEW);
      renderReviewWaveform(blob);
      if (canNativeFileTranscribe()) {
        transcribeNativeAudioBlob(blob)
          .then((text) => {
            finalizePendingDraft(false, text);
          })
          .catch(() => {
            finalizePendingDraft(true);
          });
        return;
      }
      const hasSpeechText = Boolean(speechTranscript || speechInterim);
      if (speechRecognizer) {
        if (finalizeTimer) clearTimeout(finalizeTimer);
        finalizeTimer = setTimeout(() => {
          finalizePendingDraft(true);
        }, 1500);
        return;
      }
      if (hasSpeechText) {
        finalizePendingDraft(false);
        return;
      }
      finalizePendingDraft(true);
    };

    const startRecording = async () => {
      if (recordBtn && recordBtn.disabled) return;
      stopPlayback();
      clearDraft(true);
      stopSpeechRecognition();
      if (finalizeTimer) {
        clearTimeout(finalizeTimer);
        finalizeTimer = null;
      }
      if (pendingAudioUrl) {
        URL.revokeObjectURL(pendingAudioUrl);
        pendingAudioUrl = '';
      }
      resetSpeechState();
      if (!canRecord()) {
        const transcript = pickTranscript();
        setDraft({
          transcript,
          audioUrl: '',
          speakText: transcript,
          simulated: true,
          notice: uiCopy.microphoneUnavailable
        });
        return;
      }
      try {
        recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        console.warn('[chat] getUserMedia error', err);
        const transcript = pickTranscript();
        setDraft({
          transcript,
          audioUrl: '',
          speakText: transcript,
          simulated: true,
          notice: uiCopy.microphoneAccessFailed
        });
        return;
      }

      let options;
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        const candidates = getRecordMimeCandidates();
        const supported = candidates.find((type) => MediaRecorder.isTypeSupported(type));
        if (supported) options = { mimeType: supported };
      }

      recordedChunks = [];
      mediaRecorder = options ? new MediaRecorder(recordingStream, options) : new MediaRecorder(recordingStream);
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunks.push(event.data);
        }
      };
      mediaRecorder.onstop = () => {
        finishRecording(mediaRecorder && mediaRecorder.mimeType);
        mediaRecorder = null;
        if (recordingStream) {
          recordingStream.getTracks().forEach((track) => track.stop());
          recordingStream = null;
        }
      };
      mediaRecorder.start(RECORDING_TIMESLICE);
      setTalkState(TALK_STATE_RECORDING);
      recordingWaveValues = new Array(WAVE_BAR_COUNT).fill(0);
      reviewWaveValues = new Array(WAVE_BAR_COUNT).fill(0);
      resetWaveBars(recordingBars);
      resetWaveBars(reviewBars);
      startRecordingTimer();
      startWaveMonitor(recordingStream);
      const transcribing = startSpeechRecognition();
      setRecordButton(true);
      if (transcribing) {
        setHint(uiCopy.hintRecordingTranscribing);
      } else if (!canTranscribe()) {
        setHint(uiCopy.hintRecordingSimulated);
      } else {
        setHint(uiCopy.hintRecordingGeneric);
      }
    };

    const stopRecording = () => {
      if (!isRecording) return;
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
      stopSpeechRecognition();
      stopWaveMonitor();
      stopRecordingTimer();
      setTalkState(TALK_STATE_REVIEW);
      if (recordingWaveValues.length && reviewBars.length) {
        setWaveBars(reviewBars, recordingWaveValues);
      }
      setRecordButton(false);
      const transcribing = isAndroidPlatform() && canNativeFileTranscribe();
      setHint(transcribing ? uiCopy.hintTranscribing : uiCopy.hintProcessing);
    };

    const subscribeCommunityDmRoom = (room, userId) => {
      if (!pusherClient || !room || !room.channel || !room.roomId) return null;
      if (pusherCommunityDmChannels.has(room.roomId)) {
        return pusherCommunityDmChannels.get(room.roomId);
      }
      const channel = pusherClient.subscribe(room.channel);
      channel.bind('pusher:subscription_error', (status) => {
        console.warn('[chat] dm subscription error', room.channel, status);
      });
      channel.bind('chat_message', (data) => {
        const message = normalizeIncoming(data, 'user', {
          mode: 'community',
          viewerId: userId
        });
        if (!message) return;
        const normalizedClientMessageId = pickFirstText(message.clientMessageId);
        const isOwnMessage = pickFirstText(message.actorId) === pickFirstText(userId);
        if (isOwnMessage && normalizedClientMessageId) {
          const reconciled = updateThreadMessage(
            'community',
            normalizedClientMessageId,
            (current) => ({
              ...current,
              id: pickFirstText(message.id) || current.id,
              clientMessageId: normalizedClientMessageId,
              createdAt: pickFirstText(message.createdAt, current.createdAt),
              sendState: 'sent',
              failed: false
            }),
            { scope: 'dm', roomId: room.roomId, rerender: true }
          );
          if (reconciled) {
            upsertCommunityRoom({
              ...room,
              last_message_preview: message.text,
              last_message_at: pickFirstText(data && (data.created_at || data.published)) || new Date().toISOString(),
              last_message_actor_id: pickFirstText(message.actorId),
              last_message_actor_name: pickFirstText(message.actorName)
            });
            setCommunityRoomUnreadCount(room.roomId, 0);
            renderCommunityLists();
            return;
          }
        }
        if (isOwnMessage) {
          const reconciledByText = updateThreadMessageBy(
            'community',
            (current) =>
              current &&
              current.role === 'user' &&
              current.sendState === 'sending' &&
              normalizeChatText(current.text) === normalizeChatText(message.text),
            (current) => ({
              ...current,
              id: pickFirstText(message.id) || current.id,
              clientMessageId: normalizedClientMessageId || current.clientMessageId || current.id,
              createdAt: pickFirstText(message.createdAt, current.createdAt),
              sendState: 'sent',
              failed: false
            }),
            { scope: 'dm', roomId: room.roomId, rerender: true }
          );
          if (reconciledByText) {
            upsertCommunityRoom({
              ...room,
              last_message_preview: message.text,
              last_message_at: pickFirstText(data && (data.created_at || data.published)) || new Date().toISOString(),
              last_message_actor_id: pickFirstText(message.actorId),
              last_message_actor_name: pickFirstText(message.actorName)
            });
            setCommunityRoomUnreadCount(room.roomId, 0);
            renderCommunityLists();
            return;
          }
        }
        const ensuredId =
          message.id && String(message.id).trim() ? String(message.id).trim() : createChatMessageId();
        message.id = ensuredId;
        appendMessage(message, {
          mode: 'community',
          autoplay: false,
          scope: 'dm',
          roomId: room.roomId
        });
        const isVisibleRoom = isVisibleCommunityDmRoom(room.roomId);
        upsertCommunityRoom({
          ...room,
          last_message_preview: message.text,
          last_message_at: pickFirstText(data && (data.created_at || data.published)) || new Date().toISOString(),
          last_message_actor_id: pickFirstText(message.actorId),
          last_message_actor_name: pickFirstText(message.actorName)
        });
        if (!isOwnMessage && !isVisibleRoom) {
          const currentRoom = communityDmRooms.find((entry) => entry && entry.roomId === room.roomId) || null;
          setCommunityRoomUnreadCount(room.roomId, (currentRoom ? currentRoom.unreadCount : 0) + 1);
        } else {
          setCommunityRoomUnreadCount(room.roomId, 0);
        }
        renderCommunityLists();
        if (!isOwnMessage && isVisibleRoom) {
          syncVisibleCommunityDmReadState(room.roomId, {
            silent: true,
            message
          });
        }
        if (!isOwnMessage) {
          markCommunityDmMessageDelivered(room.roomId, message, { silent: true }).catch(() => {});
        }
      });
      channel.bind('message_delivery_update', (data) => {
        const messageId = pickFirstText(data && (data.message_id || data.messageId));
        const clientMessageId = pickFirstText(data && (data.client_message_id || data.clientMessageId));
        const deliveredAt = pickFirstText(data && (data.delivered_at || data.deliveredAt));
        const deliveredUserId = pickFirstText(data && (data.delivered_user_id || data.deliveredUserId));
        const deliveredUuid = pickFirstText(data && (data.delivered_uuid || data.deliveredUuid));
        if (!messageId && !clientMessageId) return;
        const updated =
          (messageId
            ? updateThreadMessage(
                'community',
                messageId,
                (current) => ({
                  ...current,
                  deliveredAt: deliveredAt || current.deliveredAt,
                  deliveredUserId: deliveredUserId || current.deliveredUserId,
                  deliveredUuid: deliveredUuid || current.deliveredUuid,
                  sendState: current.sendState === 'failed' ? current.sendState : 'sent',
                  failed: false
                }),
                { scope: 'dm', roomId: room.roomId, rerender: true }
              )
            : null) ||
          (clientMessageId
            ? updateThreadMessage(
                'community',
                clientMessageId,
                (current) => ({
                  ...current,
                  deliveredAt: deliveredAt || current.deliveredAt,
                  deliveredUserId: deliveredUserId || current.deliveredUserId,
                  deliveredUuid: deliveredUuid || current.deliveredUuid,
                  sendState: current.sendState === 'failed' ? current.sendState : 'sent',
                  failed: false
                }),
                { scope: 'dm', roomId: room.roomId, rerender: true }
              )
            : null);
        if (!updated && clientMessageId) {
          updateThreadMessageBy(
            'community',
            (current) => current && current.clientMessageId === clientMessageId,
            (current) => ({
              ...current,
              deliveredAt: deliveredAt || current.deliveredAt,
              deliveredUserId: deliveredUserId || current.deliveredUserId,
              deliveredUuid: deliveredUuid || current.deliveredUuid,
              sendState: current.sendState === 'failed' ? current.sendState : 'sent',
              failed: false
            }),
            { scope: 'dm', roomId: room.roomId, rerender: true }
          );
        }
      });
      channel.bind('message_moderation_update', (data) => {
        applyCommunityMessageModerationUpdate('dm', room.roomId, data);
      });
      pusherCommunityDmChannels.set(room.roomId, channel);
      return channel;
    };

    const syncCommunityDmSubscriptions = () => {
      if (!pusherClient || !pickFirstText(lastUserId)) return;
      const desired = new Set(communityDmRooms.map((room) => room.roomId));
      Array.from(pusherCommunityDmChannels.entries()).forEach(([roomId, channel]) => {
        if (desired.has(roomId)) return;
        try {
          channel.unbind_all();
        } catch (err) {
          // no-op
        }
        try {
          pusherClient.unsubscribe(channel.name || `private-${roomId}`);
        } catch (err) {
          // no-op
        }
        pusherCommunityDmChannels.delete(roomId);
      });
      communityDmRooms.forEach((room) => {
        subscribeCommunityDmRoom(room, lastUserId || '');
      });
    };

    const disconnectRealtime = () => {
      clearRealtimeReconnect();
      clearRealtimeHealthcheck();
      realtimeReconnectAttempts = 0;
      realtimePublicSubscribed = false;
      realtimeInboxSubscribed = false;
      realtimeMainSubscribed = false;
      clearCommunityPresenceHeartbeat();
      communityDmReadRequests.clear();
      if (chatMode === 'community' || pusherChannelName === COMMUNITY_PUBLIC_CHANNEL) {
        leaveCommunityPresence({ keepalive: true, silent: true });
      }
      Array.from(pusherCommunityDmChannels.entries()).forEach(([roomId, channel]) => {
        try {
          channel.unbind_all();
        } catch (err) {
          // no-op
        }
        try {
          if (pusherClient) pusherClient.unsubscribe(channel.name || `private-${roomId}`);
        } catch (err) {
          // no-op
        }
      });
      pusherCommunityDmChannels.clear();
      if (pusherCommunityPublicChannel) {
        try {
          pusherCommunityPublicChannel.unbind_all();
        } catch (err) {
          // no-op
        }
        try {
          if (pusherClient) {
            pusherClient.unsubscribe(COMMUNITY_PUBLIC_CHANNEL);
          }
        } catch (err) {
          // no-op
        }
        pusherCommunityPublicChannel = null;
      }
      if (pusherCommunityInboxChannel) {
        try {
          pusherCommunityInboxChannel.unbind_all();
        } catch (err) {
          // no-op
        }
        try {
          if (pusherClient) {
            pusherClient.unsubscribe(pusherCommunityInboxChannel.name || buildCommunityInboxChannelName(lastUserId));
          }
        } catch (err) {
          // no-op
        }
        pusherCommunityInboxChannel = null;
      }
      if (pusherChannel) {
        try {
          pusherChannel.unbind_all();
        } catch (err) {
          // no-op
        }
        try {
          if (pusherClient && pusherChannelName) {
            pusherClient.unsubscribe(pusherChannelName);
          }
        } catch (err) {
          // no-op
        }
        pusherChannel = null;
      }
      communityPresenceCount = 0;
      communityPresenceUsers = [];
      updateCommunityPresenceUi();
      if (pusherClient) {
        try {
          const connectionState =
            pusherClient.connection && typeof pusherClient.connection.state === 'string'
              ? pusherClient.connection.state
              : '';
          if (connectionState && connectionState !== 'disconnected') {
            pusherClient.disconnect();
          }
        } catch (err) {
          // no-op
        }
        pusherClient = null;
      }
      pusherChannelName = '';
      realtimeConnected = false;
    };

    const getRealtimeConnectionState = () =>
      pusherClient && pusherClient.connection && typeof pusherClient.connection.state === 'string'
        ? pusherClient.connection.state
        : '';

    const clearRealtimeReconnect = () => {
      if (!realtimeReconnectTimer) return;
      clearTimeout(realtimeReconnectTimer);
      realtimeReconnectTimer = null;
    };

    const clearRealtimeHealthcheck = () => {
      if (!realtimeHealthTimer) return;
      clearTimeout(realtimeHealthTimer);
      realtimeHealthTimer = null;
    };

    const getRealtimeConfigRefreshSignature = (config) => {
      const source = config && typeof config === 'object' ? config : {};
      return JSON.stringify({
        provider: pickFirstText(source.provider).toLowerCase(),
        key: pickFirstText(source.key),
        cluster: pickFirstText(source.cluster),
        wsHost: pickFirstText(source.wsHost),
        wsPort: Number(source.wsPort || 0),
        wssPort: Number(source.wssPort || 0),
        forceTLS: source.forceTLS !== undefined ? Boolean(source.forceTLS) : true,
        enabledTransports: Array.isArray(source.enabledTransports) ? source.enabledTransports.slice() : [],
        authEndpoint: pickFirstText(source.authEndpoint)
      });
    };

    const resetRealtimeConfigRefreshAllowance = () => {
      realtimeConfigRefreshCheckedThisForeground = false;
    };

    const maybeRefreshRealtimeConfigAfterFailure = async () => {
      if (realtimeConfigRefreshCheckedThisForeground) return false;
      if (realtimeConfigRefreshInFlight) return realtimeConfigRefreshInFlight;
      const refreshFn =
        typeof window.refreshRealtimeClientConfig === 'function'
          ? window.refreshRealtimeClientConfig
          : null;
      if (!refreshFn) {
        realtimeConfigRefreshCheckedThisForeground = true;
        return false;
      }
      realtimeConfigRefreshCheckedThisForeground = true;
      const beforeSignature = getRealtimeConfigRefreshSignature(window.realtimeConfig || {});
      realtimeConfigRefreshInFlight = (async () => {
        try {
          const nextConfig = await refreshFn();
          const afterSignature = getRealtimeConfigRefreshSignature(nextConfig || window.realtimeConfig || {});
          if (beforeSignature === afterSignature) return false;
          clearRealtimeReconnect();
          disconnectRealtime();
          if (lastChatEnabled && window.user) {
            connectRealtime(window.user, { silent: true });
          }
          return true;
        } catch (err) {
          console.warn('[chat] realtime config refresh after failure failed', err);
          return false;
        } finally {
          realtimeConfigRefreshInFlight = null;
        }
      })();
      return realtimeConfigRefreshInFlight;
    };

    const hasHealthyCommunitySubscriptions = () => {
      if (!pusherClient || !realtimePublicSubscribed) return false;
      const userId = pickFirstText(lastUserId);
      return !userId || realtimeInboxSubscribed;
    };

    const scheduleRealtimeReconnect = () => {
      if (realtimeReconnectTimer || !lastChatEnabled || !window.user) return;
      const delay = Math.min(
        REALTIME_RECONNECT_MAX_MS,
        REALTIME_RECONNECT_BASE_MS * Math.max(1, 2 ** realtimeReconnectAttempts)
      );
      realtimeReconnectAttempts += 1;
      realtimeReconnectTimer = setTimeout(() => {
        realtimeReconnectTimer = null;
        if (!lastChatEnabled || !window.user) return;
        disconnectRealtime();
        connectRealtime(window.user, { silent: true });
      }, delay);
    };

    const scheduleRealtimeHealthcheck = () => {
      clearRealtimeHealthcheck();
      realtimeHealthTimer = setTimeout(() => {
        realtimeHealthTimer = null;
        if (!lastChatEnabled || !window.user) return;
        const state = getRealtimeConnectionState();
        const communityModeActive = chatMode === 'community';
        const healthy =
          communityModeActive
            ? state === 'connected' && hasHealthyCommunitySubscriptions()
            : state === 'connected' && realtimeMainSubscribed;
        if (!healthy) {
          disconnectRealtime();
          connectRealtime(window.user, { silent: true });
          return;
        }
        scheduleRealtimeHealthcheck();
      }, REALTIME_HEALTHCHECK_MS);
    };

    const hasReusableRealtimeConnection = (expectedChannelName = '') => {
      const existingConnectionState = getRealtimeConnectionState();
      const hasReusableConnection = existingConnectionState === 'connected';
      if (!hasReusableConnection || !pusherClient) return false;
      if (!expectedChannelName) return true;
      if (pusherChannelName !== expectedChannelName) return false;
      if (chatMode === 'community') return hasHealthyCommunitySubscriptions();
      return realtimeMainSubscribed;
    };

    const connectRealtime = async (user, { silent = false } = {}) => {
      try {
        if (window.realtimeConfigReady && typeof window.realtimeConfigReady.then === 'function') {
          await window.realtimeConfigReady;
        }
      } catch (err) {
        console.warn('[chat] realtime config bootstrap failed', err);
      }
      const config = getRealtimeConfig();
      if (!config.key) {
        console.warn('[chat] realtime key missing');
        realtimeConnected = false;
        if (!silent) {
          if (chatMode === 'chatbot') {
            handleChatbotRealtimeDisconnected();
          } else if (chatMode === 'community') {
            handleCommunityRealtimeDisconnected();
          }
        }
        return;
      }
      if (typeof window.Pusher !== 'function') {
        console.warn('[chat] Pusher no disponible');
        realtimeConnected = false;
        if (!silent) {
          if (chatMode === 'chatbot') {
            handleChatbotRealtimeDisconnected();
          } else if (chatMode === 'community') {
            handleCommunityRealtimeDisconnected();
          }
        }
        return;
      }
      const userId =
        user && user.id !== undefined && user.id !== null ? String(user.id) : '';
      if (!userId) return;

      const connectedMode = chatMode;
      const channelName = buildChannelName(userId, config);
      if (hasReusableRealtimeConnection(channelName)) {
        return;
      }

      disconnectRealtime();

      const wsOptions = config.cluster
        ? { cluster: config.cluster }
        : {
            wsHost: config.wsHost,
            wsPort: config.wsPort,
            wssPort: config.wssPort
          };
      const options = {
        ...wsOptions,
        forceTLS: config.forceTLS,
        enabledTransports: config.enabledTransports,
        disableStats: true
      };
      if (config.authEndpoint) {
        options.authEndpoint = config.authEndpoint;
      }

      if (connectedMode === 'community' || channelName.startsWith('private-') || channelName.startsWith('presence-')) {
        const realtimeStateToken = getRealtimeStateToken();
        const userInfo = {
          id: user.id,
          name: getUserDisplayName(user),
          email: user.email || '',
          avatar: getUserPublicAvatar(user),
          app: 'cursoingles',
          premium: isPremiumUser(user)
        };
        options.auth = {
          params: {
            user_id: user.id,
            user_info: JSON.stringify(userInfo),
            token: user.token || '',
            rt_token: realtimeStateToken
          }
        };
      }

      pusherClient = new window.Pusher(config.key, options);
      pusherChannelName = connectedMode === 'community' ? COMMUNITY_PUBLIC_CHANNEL : channelName;

      pusherClient.connection.bind('connected', () => {
        realtimeReconnectAttempts = 0;
        realtimeConnected = true;
        applyControlsEnabled();
        updateDraftButtons();
        if (connectedMode === 'chatbot' && !isChatbotDailyLimitActive() && talkState === TALK_STATE_IDLE) {
          setHint(defaultHint || uiCopy.hintDefault);
        } else if (connectedMode === 'community') {
          setHint(getDefaultHintForMode('community'));
          syncCommunityDmSubscriptions();
        }
        if (isCommunityFeatureEnabled()) {
          loadCommunityDmRooms({ force: false }).then(() => {
            syncCommunityDmSubscriptions();
          });
          loadCommunityDmRequests({ force: false });
        }
        scheduleRealtimeHealthcheck();
      });
      pusherClient.connection.bind('disconnected', () => {
        realtimeConnected = false;
        void maybeRefreshRealtimeConfigAfterFailure();
        if (connectedMode === 'chatbot') {
          handleChatbotRealtimeDisconnected();
        } else if (connectedMode === 'community') {
          handleCommunityRealtimeDisconnected();
        }
        scheduleRealtimeReconnect();
      });
      pusherClient.connection.bind('error', (err) => {
        console.warn('[chat] pusher error', err);
        realtimeConnected = false;
        void maybeRefreshRealtimeConfigAfterFailure();
        if (connectedMode === 'chatbot') {
          handleChatbotRealtimeDisconnected();
        } else if (connectedMode === 'community') {
          handleCommunityRealtimeDisconnected();
        }
        scheduleRealtimeReconnect();
      });
      pusherClient.connection.bind('state_change', (states) => {
        const currentState = pickFirstText(states && states.current).toLowerCase();
        if (currentState === 'connected') {
          scheduleRealtimeHealthcheck();
          return;
        }
        if (
          currentState === 'unavailable' ||
          currentState === 'disconnected' ||
          currentState === 'failed'
        ) {
          realtimeConnected = false;
          void maybeRefreshRealtimeConfigAfterFailure();
          scheduleRealtimeReconnect();
        }
      });

      if (isCommunityFeatureEnabled()) {
        const handleCommunityIncoming = (data, scope = 'public', roomId = '') => {
          const message = normalizeIncoming(data, 'user', {
            mode: 'community',
            viewerId: userId
          });
          if (!message) return;
          const ensuredId =
            message.id && String(message.id).trim() ? String(message.id).trim() : createChatMessageId();
          message.id = ensuredId;
          appendMessage(message, {
            mode: 'community',
            autoplay: false,
            scope,
            roomId
          });
          if (scope === 'public') {
            if (isCommunityPublicVisible()) {
              setCommunityPublicUnreadCount(0);
            } else {
              setCommunityPublicUnreadCount(communityPublicUnreadCount + 1);
            }
          }
          if (scope === 'dm' && roomId) {
            upsertCommunityRoom({
              room_id: roomId,
              channel: `private-${roomId}`,
              last_message_preview: message.text,
              last_message_at: new Date().toISOString()
            });
            renderCommunityLists();
          }
        };

        const handleCommunityDmRoomUpsert = (data) => {
          const room = normalizeCommunityRoom(data && data.room);
          if (!room) return;
          const alreadySubscribed = pusherCommunityDmChannels.has(room.roomId);
          upsertCommunityRoom(room);
          if (room.peer && room.peer.id) {
            removeCommunityDmPendingRequestByPeer(room.peer.id);
          }
          if (!alreadySubscribed) {
            syncCommunityDmSubscriptions();
          }
          renderCommunityLists();
        };

        const handleCommunityDmNotice = (data) => {
          const room = normalizeCommunityRoom(data && data.room);
          if (!room || !room.roomId) return;
          const message = data && data.message && typeof data.message === 'object' ? data.message : {};
          const actorId = pickFirstText(message.actor && message.actor.id);
          const alreadySubscribed = pusherCommunityDmChannels.has(room.roomId);
          const existingRoom = communityDmRooms.find((entry) => entry && entry.roomId === room.roomId) || null;
          upsertCommunityRoom(room);
          if (!alreadySubscribed && actorId !== userId && !isVisibleCommunityDmRoom(room.roomId)) {
            const previousUnread = existingRoom ? Math.max(0, Number(existingRoom.unreadCount) || 0) : 0;
            setCommunityRoomUnreadCount(room.roomId, Math.max(1, previousUnread + 1));
          }
          if (!alreadySubscribed) {
            syncCommunityDmSubscriptions();
          }
          renderCommunityLists();
          if (actorId !== userId) {
            markCommunityDmMessageDelivered(room.roomId, normalizeIncoming(message, 'user', {
              mode: 'community',
              viewerId: userId
            }) || message, { silent: true }).catch(() => {});
          }
        };

        const handleCommunityDmRequestUpsert = (data) => {
          const request = normalizeCommunityDmRequest(data && data.request ? data.request : data);
          if (!request || request.status !== 'pending') return;
          upsertCommunityDmRequest(request);
          renderCommunityLists();
          syncCommunityUnreadIndicators();
        };

        const handleCommunityDmRequestResolved = (data) => {
          const requestId = pickFirstText(data && (data.request_id || data.requestId));
          const resolution = pickFirstText(data && (data.resolution || data.action)).toLowerCase();
          const room = normalizeCommunityRoom(data && data.room);
          const wasIncomingPending = requestId
            ? communityDmRequests.some((entry) => entry && entry.requestId === requestId)
            : false;
          clearCommunityDmPendingRequestFromData(data);
          if (requestId) {
            removeCommunityDmRequest(requestId);
          }
          if (room) {
            upsertCommunityRoom(room);
            if (pusherClient && chatMode === 'community') {
              syncCommunityDmSubscriptions();
            }
          }
          renderCommunityLists();
          syncCommunityUnreadIndicators();
          loadCommunityDmRequests({ force: true, silent: true }).catch(() => {});
          if (!wasIncomingPending && resolution === 'declined') {
            presentSystemToast(uiCopy.communityRequestDeclinedNotice || uiCopy.communityRequestDeclined);
          } else if (!wasIncomingPending && resolution === 'blocked') {
            presentSystemToast(uiCopy.communityRequestBlockedNotice || uiCopy.communityRequestBlocked);
          }
        };

        pusherCommunityPublicChannel = pusherClient.subscribe(COMMUNITY_PUBLIC_CHANNEL);
        pusherCommunityPublicChannel.bind('pusher:subscription_succeeded', () => {
          realtimePublicSubscribed = true;
          scheduleRealtimeHealthcheck();
        });
        pusherCommunityPublicChannel.bind('pusher:subscription_error', (status) => {
          realtimePublicSubscribed = false;
          console.warn('[chat] subscription error', status);
          realtimeConnected = false;
          handleCommunityRealtimeDisconnected();
          scheduleRealtimeReconnect();
        });
        pusherCommunityPublicChannel.bind('chat_message', (data) => {
          handleCommunityIncoming(data, 'public', COMMUNITY_PUBLIC_ROOM_ID);
        });
        pusherCommunityPublicChannel.bind('message_moderation_update', (data) => {
          applyCommunityMessageModerationUpdate('public', COMMUNITY_PUBLIC_ROOM_ID, data);
        });
        const communityInboxChannelName = buildCommunityInboxChannelName(userId);
        if (communityInboxChannelName) {
          pusherCommunityInboxChannel = pusherClient.subscribe(communityInboxChannelName);
          pusherCommunityInboxChannel.bind('pusher:subscription_succeeded', () => {
            realtimeInboxSubscribed = true;
            scheduleRealtimeHealthcheck();
          });
          pusherCommunityInboxChannel.bind('pusher:subscription_error', (status) => {
            realtimeInboxSubscribed = false;
            console.warn('[chat] inbox subscription error', status);
            scheduleRealtimeReconnect();
          });
          pusherCommunityInboxChannel.bind('dm_room_upsert', handleCommunityDmRoomUpsert);
          pusherCommunityInboxChannel.bind('dm_message_notice', handleCommunityDmNotice);
          pusherCommunityInboxChannel.bind('dm_request_upsert', handleCommunityDmRequestUpsert);
          pusherCommunityInboxChannel.bind('dm_request_resolved', handleCommunityDmRequestResolved);
        }

        loadCommunityDmRooms({ force: false }).then(() => {
          syncCommunityDmSubscriptions();
        });
        loadCommunityDmRequests({ force: false });
      }

      if (connectedMode === 'community') {
        return;
      }

      const handleIncoming = async (data, fallbackRole) => {
        const messageMode = connectedMode;
        const message = normalizeIncoming(data, fallbackRole, {
          mode: messageMode,
          viewerId: userId
        });
        if (!message) return;
        if (message.role === 'bot') {
          cancelSimulatedReply(messageMode);
          if (messageMode === 'chatbot' && message.limitReached) {
            setChatbotDailyLimitBlocked(true, {
              day: message.day,
              tokenLimitDay: message.tokenLimitDay,
              usedTokensDay: message.usedTokensDay
            });
          }
        }
        const ensuredId =
          message.id && String(message.id).trim() ? String(message.id).trim() : createChatMessageId();
        message.id = ensuredId;
        if (message.role === 'bot' && message.audioUrl) {
          ensurePreparedMessageAudio(ensuredId, message.audioUrl);
        }

        const shouldSyncBotRender = messageMode === 'chatbot' && message.role === 'bot';
        if (shouldSyncBotRender) {
          let rendered = false;
          let renderFallbackTimer = null;
          const renderNow = (options = {}) => {
            const playbackSource = options.playbackSource || '';
            if (rendered) {
              if (playbackSource) {
                setActiveMessagePlayback(message.id, playbackSource);
              }
              return;
            }
            rendered = true;
            if (renderFallbackTimer) {
              clearTimeout(renderFallbackTimer);
              renderFallbackTimer = null;
            }
            setTypingState(messageMode, false);
            appendMessage(message, {
              mode: messageMode,
              autoplay: false
            });
            if (playbackSource) {
              setActiveMessagePlayback(message.id, playbackSource);
            }
          };
          renderFallbackTimer = setTimeout(() => {
            renderNow();
          }, CHATBOT_AUDIO_RENDER_FALLBACK_MS);
          const started = playMessageAudio({
            id: message.id,
            audioUrl: message.audioUrl,
            audioKind: message.audioKind,
            speakText: message.speakText,
            role: message.role,
            mode: messageMode,
            onStart: (actualPlaybackSource) => {
              renderNow({ playbackSource: actualPlaybackSource || 'native' });
            },
            onError: () => {
              renderNow();
            }
          });
          if (!started) {
            renderNow();
          }
          return;
        }
        if (message.role === 'bot') {
          setTypingState(messageMode, false);
        }
        appendMessage(message, {
          mode: messageMode,
          autoplay: messageMode === 'community' ? false : message.role === 'bot'
        });
      };

      pusherChannel = pusherClient.subscribe(channelName);
      pusherChannel.bind('pusher:subscription_succeeded', () => {
        realtimeMainSubscribed = true;
        scheduleRealtimeHealthcheck();
      });
      pusherChannel.bind('pusher:subscription_error', (status) => {
        realtimeMainSubscribed = false;
        console.warn('[chat] subscription error', status);
        realtimeConnected = false;
        if (connectedMode === 'chatbot') {
          handleChatbotRealtimeDisconnected();
        } else if (connectedMode === 'community') {
          handleCommunityRealtimeDisconnected();
        }
        scheduleRealtimeReconnect();
      });
      pusherChannel.bind('chat_message', (data) =>
        handleIncoming(data, connectedMode === 'community' ? 'user' : 'bot')
      );
      if (connectedMode !== 'community') {
        pusherChannel.bind('bot_message', (data) => handleIncoming(data, 'bot'));
      }
    };

    const emitRealtimeMessage = async ({ text }) => {
      const config = getRealtimeConfig();
      if (!config.emitEndpoint || !pusherChannelName) return false;
      if (!lastUserId) return false;
      const userName = getUserDisplayName(window.user || {});
      const payload = {
        channel: pusherChannelName,
        event: 'user_message',
        user_id: String(lastUserId),
        token: window.user && typeof window.user.token === 'string' ? window.user.token : '',
        data: {
          text,
          user_id: lastUserId,
          userId: lastUserId,
          id: lastUserId,
          name: userName,
          user_name: userName,
          userName
        }
      };
      const hasAbortController = typeof AbortController === 'function';
      const controller = hasAbortController ? new AbortController() : null;
      const timeoutId = hasAbortController
        ? setTimeout(() => {
            try {
              controller.abort();
            } catch (_err) {
              // no-op
            }
          }, REALTIME_EMIT_TIMEOUT_MS)
        : null;
      try {
        const response = await fetch(config.emitEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });
        if (!response || !response.ok) {
          throw new Error(`emit_failed_${response ? response.status : 'unknown'}`);
        }
        return true;
      } catch (err) {
        console.warn('[chat] emit error', err);
        return false;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    };

    const openLoginModal = async () => {
      if (typeof window.openLoginModal === 'function') {
        await window.openLoginModal({ locked: false });
        return;
      }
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

    const updateAccessState = (user) => {
      if (accessLoadingTimer) {
        clearTimeout(accessLoadingTimer);
        accessLoadingTimer = null;
      }
      hideLoadingState();
      const userId =
        user && user.id !== undefined && user.id !== null ? String(user.id) : null;
      const loggedIn = Boolean(userId);
      const chatEnabled = isChatEnabledUser(user);
      const userChanged = userId !== lastUserId;
      const chatEnabledChanged = chatEnabled !== lastChatEnabled;
      const isInitialLoad = lastUserId === null;
      const hasStoredMessages =
        chatThreads.catbot.length > 0 ||
        chatThreads.chatbot.length > 0 ||
        chatThreads.community.length > 0;

      if (loginPanel) loginPanel.hidden = loggedIn;
      if (lockedPanel) lockedPanel.hidden = !loggedIn || chatEnabled;
      if (accessPanel) accessPanel.hidden = chatEnabled;
      if (chatPanel) chatPanel.hidden = !chatEnabled;
      updateComposerCardVisibility();

      if (userChanged) {
        setChatbotDailyLimitBlocked(false);
        clearChatbotAlignedTtsLimitStatus();
        loadTalkTimelinesForUser(userId);
        loadCommunityDmPrefs(userId);
        loadCommunityDmPendingRequests(userId);
        communityDmReadRequests.clear();
        communityDmDeliveredAcks.clear();
        communityPublicUnreadCount = 0;
        communityDmRequests = [];
        communityRequestsLoaded = false;
        communityDmBlockedMap = {};
        communityBlocksLoaded = false;
        communityBlocksLoading = false;
        communityDmRooms = [];
        communityRoomsLoaded = false;
        activeCommunityDmRoomId = '';
        communityPresenceUsers = [];
        clearThread();
        updateCommunityViewUi();
      }

      if (!chatEnabled) {
        setChatbotDailyLimitBlocked(false);
        if (userChanged || chatEnabledChanged) {
          resetChatSession({ keepIntro: false, setDefaultHint: false, keepTimeline: true });
        }
        setControlsEnabled(false);
        disconnectRealtime();
      } else {
        if (userChanged || chatEnabledChanged) {
          resetChatSession({ keepIntro: true, setDefaultHint: true, keepTimeline: true });
          renderThread(chatMode);
          ensureIntroMessage(chatMode);
        } else {
          ensureIntroMessage(chatMode);
        }
        setControlsEnabled(true);
        const expectedChannelName = buildChannelName(userId, getRealtimeConfig());
        if (
          userChanged ||
          chatEnabledChanged ||
          !hasReusableRealtimeConnection(expectedChannelName)
        ) {
          connectRealtime(user, { silent: isInitialLoad });
        }
        if (chatMode === 'community') {
          loadCommunityHistory({ force: true });
          if (communityView === 'dm') {
            loadCommunityDmRooms({ force: true });
            loadCommunityDmRequests({ force: true });
            loadCommunityDmBlocks({ force: true });
          }
          scheduleCommunityPresenceHeartbeat({ immediate: true });
        }
      }

      lastUserId = userId;
      lastChatEnabled = chatEnabled;
      applyDebugMode();
      syncCommunityUnreadIndicators(userId);
    };

    recordBtn?.addEventListener('click', () => {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    });

    stopBtn?.addEventListener('click', () => {
      if (isRecording) {
        stopRecording();
      }
    });

    cancelBtn?.addEventListener('click', () => {
      cancelDraft();
    });

    previewBtn?.addEventListener('click', () => {
      const typedText = textInput ? textInput.value.trim() : '';
      const activeText = draftTranscript || typedText;
      if (!activeText) return;
      const audioUrl = draftAudioUrl;
      const speakText = draftSpeakText || activeText;
      playPreviewAudio({ audioUrl, speakText });
    });

    const sendUserText = (userText, payload = {}) => {
      if (!userText) return;
      const messageMode = chatMode;
      const retryMessageId =
        payload && payload.retryMessageId ? String(payload.retryMessageId).trim() : '';
      const outboundMessageId = retryMessageId || createChatMessageId();
      if (messageMode === 'community') {
        if (communityView === 'dm') {
          const roomId = pickFirstText(activeCommunityDmRoomId);
          if (!roomId) {
            setHint(uiCopy.communitySelectChat);
            return;
          }
          const clientMessageId = outboundMessageId;
          clearDraft(false);
          setHint(getDefaultHintForMode('community'));
          appendMessage(
            {
              id: clientMessageId,
              clientMessageId,
              role: 'user',
              text: userText,
              audioUrl: '',
              audioKind: '',
              speakText: '',
              failed: false,
              sendState: 'sending',
              createdAt: new Date().toISOString(),
              actorId: pickFirstText(lastUserId),
              actorName: getUserDisplayName(window.user),
              actorAvatar: getUserPublicAvatar(window.user),
              actorApp: 'cursoingles'
            },
            {
              mode: 'community',
              autoplay: false,
              scope: 'dm',
              roomId,
              sendState: 'sending',
              clientMessageId
            }
          );
          emitCommunityDmMessage({ roomId, text: userText, clientMessageId }).then((result) => {
            if (result && result.ok && result.message) {
              if (result.room) {
                upsertCommunityRoom(result.room);
                setCommunityRoomUnreadCount(roomId, 0);
                renderCommunityLists();
                if (pusherClient && chatMode === 'community') {
                  syncCommunityDmSubscriptions();
                }
              }
              const normalizedMessage = normalizeIncoming(result.message, 'user', {
                mode: 'community',
                viewerId: lastUserId || ''
              });
              if (normalizedMessage) {
                const updated =
                  updateThreadMessage(
                    'community',
                    clientMessageId,
                    (current) => ({
                      ...current,
                      id: pickFirstText(normalizedMessage.id) || current.id,
                      clientMessageId,
                      createdAt: pickFirstText(normalizedMessage.createdAt, current.createdAt),
                      sendState: 'sent',
                      failed: false
                    }),
                    { scope: 'dm', roomId, rerender: true }
                  ) ||
                  updateThreadMessageBy(
                    'community',
                    (current) =>
                      current &&
                      current.role === 'user' &&
                      current.sendState === 'sending' &&
                      normalizeChatText(current.text) === normalizeChatText(normalizedMessage.text),
                    (current) => ({
                      ...current,
                      id: pickFirstText(normalizedMessage.id) || current.id,
                      clientMessageId,
                      createdAt: pickFirstText(normalizedMessage.createdAt, current.createdAt),
                      sendState: 'sent',
                      failed: false
                    }),
                    { scope: 'dm', roomId, rerender: true }
                  );
                if (!updated) {
                  appendMessage(normalizedMessage, {
                    mode: 'community',
                    autoplay: false,
                    scope: 'dm',
                    roomId
                  });
                }
                syncVisibleCommunityDmReadState(roomId, {
                  force: true,
                  silent: true,
                  message: normalizedMessage
                });
              }
              return;
            }
            updateThreadMessage(
              'community',
              clientMessageId,
              (current) => ({
                ...current,
                sendState: 'failed',
                failed: true
              }),
              { scope: 'dm', roomId, rerender: true }
            );
            const reason = pickFirstText(result && (result.reason || (result.data && result.data.error)));
            presentSystemToast(
              reason === 'blocked' || reason === 'disabled'
                ? uiCopy.communityRequestBlockedNotice || uiCopy.communityDmSendError || uiCopy.serverUnavailable
                : uiCopy.communityDmSendError || uiCopy.serverUnavailable
            );
          });
          return;
        }
        if (retryMessageId) {
          updateThreadMessage(
            messageMode,
            retryMessageId,
            (message) => ({
              ...message,
              failed: false
            }),
            { rerender: true }
          );
        }
        clearDraft(false);
        setHint(getDefaultHintForMode('community'));
        emitCommunityMessage({ text: userText }).then((result) => {
          if (result && result.ok && result.message) {
            const normalizedMessage = normalizeIncoming(result.message, 'user', {
              mode: 'community',
              viewerId: lastUserId || ''
            });
            if (normalizedMessage) {
              appendMessage(normalizedMessage, {
                mode: 'community',
                autoplay: false,
                scope: 'public'
              });
            }
            return;
          }
          presentSystemToast(uiCopy.communitySendError || uiCopy.serverUnavailable);
        });
        return;
      }
      if (messageMode === 'chatbot' && isChatbotDailyLimitActive()) {
        setHint(getChatbotDailyLimitHint());
        return;
      }
      if (messageMode === 'chatbot' && !isChatbotRealtimeAvailable()) {
        handleChatbotRealtimeDisconnected({ notify: true });
        return;
      }
      if (messageMode === 'catbot' || messageMode === 'chatbot') {
        awaitingBot[messageMode] = true;
      }
      removeTypingIndicator();
      if (retryMessageId) {
        updateThreadMessage(
          messageMode,
          retryMessageId,
          (message) => ({
            ...message,
            failed: false
          }),
          { rerender: true }
        );
      } else {
        appendMessage(
          {
            id: outboundMessageId,
            role: 'user',
            text: userText,
            audioUrl: payload.audioUrl || '',
            speakText: payload.audioUrl ? '' : payload.speakText || userText,
            failed: false
          },
          { mode: messageMode }
        );
      }
      setTypingState(messageMode, true);
      if (payload.audioUrl) retainedAudioUrls.push(payload.audioUrl);
      clearDraft(false);
      setHint(uiCopy.hintRecordAgain);
      if (messageMode === 'chatbot') {
        if (replyTimers.chatbot) clearTimeout(replyTimers.chatbot);
        replyTimers.chatbot = setTimeout(() => {
          if (!awaitingBot.chatbot) {
            replyTimers.chatbot = null;
            return;
          }
          replyTimers.chatbot = null;
          updateThreadMessage(
            messageMode,
            outboundMessageId,
            (message) => ({
              ...message,
              failed: true
            }),
            { rerender: true }
          );
          handleChatbotServerUnavailable();
        }, CHATBOT_REPLY_TIMEOUT_MS);
      }
      emitRealtimeMessage({ text: userText }).then((ok) => {
        if (ok) return;
        if (messageMode !== 'chatbot') return;
        if (!awaitingBot.chatbot) return;
        updateThreadMessage(
          messageMode,
          outboundMessageId,
          (message) => ({
            ...message,
            failed: true
          }),
          { rerender: true }
        );
        handleChatbotServerUnavailable();
      });
      if (messageMode === 'catbot') {
        if (replyTimers[messageMode]) clearTimeout(replyTimers[messageMode]);
        replyTimers[messageMode] = setTimeout(() => {
          if (!awaitingBot[messageMode]) {
            replyTimers[messageMode] = null;
            return;
          }
          awaitingBot[messageMode] = false;
          setTypingState(messageMode, false);
          const reply = pickBotReply(userText);
          appendMessage(
            { role: 'bot', text: reply, audioUrl: '', speakText: reply },
            { mode: messageMode }
          );
          replyTimers[messageMode] = null;
        }, 700);
      }
    };

    const handleSendPointerDown = (event) => {
      if (!isChatInputActive()) return;
      event.preventDefault();
      keepChatInputFocused({ scroll: true });
    };

    const handleControlPointerDown = (event) => {
      if (!isChatInputActive()) return;
      const target = event.target;
      if (target && target.closest && target.closest('#chat-text-row')) return;
      event.preventDefault();
      keepChatInputFocused({ scroll: true });
    };

    const handleChatPanelPointerDown = (event) => {
      if (!isChatInputActive()) return;
      const target = event.target;
      if (target && target.closest && (
        target.closest('#chat-text-row') ||
        target.closest('#chat-chat-controls') ||
        target.closest('#chat-composer-row') ||
        target.closest('#chat-chat-thread')
      )) {
        return;
      }
      if (textInput && document.activeElement === textInput) {
        textInput.blur();
      }
    };

    const handleViewportChange = () => {
      if (document.body?.classList?.contains('app-android-legacy-webview')) return;
      scheduleChatKeyboardSync();
    };

    const handleWindowPageHide = () => {
      if (chatMode === 'community') {
        leaveCommunityPresence({ keepalive: true, silent: true });
      }
    };

    const refreshCommunityPresenceNow = ({ silent = true } = {}) => {
      if (chatMode !== 'community' || !window.user || window.user.id === undefined || window.user.id === null) {
        return;
      }
      clearTimeout(communityPresenceRefreshDebounceTimer);
      communityPresenceRefreshDebounceTimer = setTimeout(() => {
        communityPresenceRefreshDebounceTimer = null;
        scheduleCommunityPresenceHeartbeat({ immediate: true });
        if (!silent) updateCommunityPresenceUi();
      }, 100);
    };

    const syncCommunityStateAfterResume = async () => {
      if (chatMode !== 'community' || !window.user || window.user.id === undefined || window.user.id === null) {
        return;
      }
      refreshCommunityPresenceNow({ silent: true });
      await loadCommunityDmRooms({ force: true });
      await loadCommunityDmBlocks({ force: true });
      if (communityView === 'dm' && activeCommunityDmRoomId) {
        await loadCommunityDmHistory(activeCommunityDmRoomId, { force: true });
      } else if (communityView === 'public') {
        await loadCommunityHistory({ force: true });
      }
      renderThread('community');
    };

    const handleDocumentVisibilityChange = () => {
      if (document.body?.classList?.contains('app-android-legacy-webview')) return;
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        clearCommunityPresenceHeartbeat();
        sendCommunityPresence({
          action: 'heartbeat',
          keepalive: true,
          silent: true,
          contextOverride: { app_state: 'background' }
        });
        return;
      }
      resetRealtimeConfigRefreshAllowance();
      syncCommunityStateAfterResume();
    };

    const previousTriggerPause = typeof window._trigger_pause === 'function' ? window._trigger_pause : null;

    window._trigger_pause = () => {
      if (typeof previousTriggerPause === 'function') {
        previousTriggerPause();
      }
      sendCommunityPresence({
        action: 'heartbeat',
        keepalive: true,
        silent: true,
        contextOverride: { app_state: 'background' }
      });
    };

    sendBtn?.addEventListener('click', () => {
      const typedText = textInput ? textInput.value.trim() : '';
      const hasDraft = Boolean(draftTranscript);
      const userText = hasDraft ? draftTranscript : typedText;
      if (!userText) return;
      if (!hasDraft) {
        keepChatInputFocused({ scroll: true });
      }
      sendUserText(userText, {
        audioUrl: draftAudioUrl,
        speakText: draftSpeakText || userText
      });
      if (!hasDraft) {
        keepChatInputFocused({ defer: true, scroll: true });
      }
    });

    textInput?.addEventListener('input', () => {
      updateDraftButtons();
    });

    textInput?.addEventListener('focus', () => {
      scheduleChatKeyboardSync();
      scheduleScrollThreadToBottom('auto');
    });

    textInput?.addEventListener('blur', () => {
      scheduleChatKeyboardSync();
      scheduleScrollThreadToBottom('auto');
    });

    textInput?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      const typedText = textInput.value.trim();
      if (!typedText) return;
      event.preventDefault();
      sendUserText(typedText, { audioUrl: '', speakText: typedText });
      keepChatInputFocused({ defer: true, scroll: true });
    });

    loginBtn?.addEventListener('click', () => {
      openLoginModal().catch((err) => {
        console.error('[chat] error abriendo login', err);
      });
    });
    communityDmBackBtn?.addEventListener('click', () => {
      closeCommunityDmRoom();
    });
    communityManageBtn?.addEventListener('click', () => {
      communityDmManageMode = !communityDmManageMode;
      updateCommunityRoomsManageUi();
      renderCommunityLists();
    });
    communityArchivedToggleEl?.addEventListener('ionChange', (event) => {
      const nextValue =
        event && event.detail && event.detail.checked !== undefined
          ? Boolean(event.detail.checked)
          : Boolean(communityArchivedToggleEl.checked);
      communityDmShowArchived = nextValue;
      persistCommunityDmPrefs();
      renderCommunityLists();
    });
    chatPanel?.addEventListener('pointerdown', handleChatPanelPointerDown);
    composerRow?.addEventListener('pointerdown', handleControlPointerDown);
    recordBtn?.addEventListener('pointerdown', handleControlPointerDown);
    stopBtn?.addEventListener('pointerdown', handleControlPointerDown);
    cancelBtn?.addEventListener('pointerdown', handleControlPointerDown);
    previewBtn?.addEventListener('pointerdown', handleControlPointerDown);
    sendBtn?.addEventListener('pointerdown', handleSendPointerDown);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportChange);
      window.visualViewport.addEventListener('scroll', handleViewportChange);
    }
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('pagehide', handleWindowPageHide);
    document.addEventListener('visibilitychange', handleDocumentVisibilityChange);
    threadEl?.addEventListener('scroll', updateChatAutoScroll, { passive: true });

    const initialUser = window.user;
    const initialLoggedIn =
      initialUser && initialUser.id !== undefined && initialUser.id !== null;
    if (initialUser && initialUser.id !== undefined && initialUser.id !== null) {
      loadTalkTimelinesForUser(initialUser.id);
      loadCommunityDmPrefs(initialUser.id);
      loadCommunityDmPendingRequests(initialUser.id);
    } else {
      loadTalkTimelinesForUser(null);
      loadCommunityDmPrefs(null);
      loadCommunityDmPendingRequests(null);
    }
    showLoadingState();
    accessLoadingTimer = setTimeout(() => {
      updateAccessState(window.user);
    }, 180);
    this._userHandler = (event) => updateAccessState(event.detail);
    window.addEventListener('app:user-change', this._userHandler);
    this._tabVisibilityHandler = () => updateAccessState(window.user);
    window.addEventListener('app:tab-visibility-change', this._tabVisibilityHandler);
    const updateCoachAvatar = () => {
      if (!coachAvatar) return;
      if (!coachAvatarMascot) return;
      stopCoachMascotTalk({ settle: false, all: true });
      coachAvatar.hidden = false;
      coachAvatar.classList.remove('coach-avatar-cat', 'coach-avatar-bot', 'coach-avatar-journey', 'is-compact');
      if (chatMode === 'chatbot') {
        coachAvatar.classList.add('coach-avatar-bot');
        coachAvatar.classList.add('is-compact');
      } else if (chatMode === 'catbot') {
        coachAvatar.classList.add('coach-avatar-cat');
        coachAvatar.classList.add('is-compact');
      } else {
        coachAvatar.classList.add('coach-avatar-journey');
        const journeySrc = CHAT_JOURNEY_MASCOT_SRC;
        if (coachAvatarMascot.getAttribute('src') !== journeySrc) {
          coachAvatarMascot.setAttribute('src', journeySrc);
        }
        return;
      }
      preloadCoachMascotFrames();
      const sequence = getCoachMascotSequence();
      const restFrame = Number.isFinite(sequence.restFrame)
        ? sequence.restFrame
        : Math.max(0, (Array.isArray(sequence.framePaths) ? sequence.framePaths.length : 1) - 1);
      renderCoachMascotFrame(restFrame, sequence);
    };

    const updateCoachCopy = () => {
      if (!coachSubtitleEl) return;
      const toolbarTitleEl = this.querySelector('.app-toolbar-title');
      let title, subtitle;
      if (chatMode === 'chatbot') {
        title = uiCopy.coachChatbotTitle;
        subtitle = uiCopy.coachChatbotSubtitle;
      } else if (chatMode === 'community') {
        if (communityView === 'dm') {
          title = uiCopy.coachPrivateTitle || uiCopy.communityChatsTitle;
          subtitle = uiCopy.coachPrivateSubtitle || uiCopy.communitySelectChat;
        } else {
          title = uiCopy.coachCommunityTitle;
          subtitle = uiCopy.coachCommunitySubtitle;
        }
      } else {
        title = uiCopy.coachCatbotTitle;
        subtitle = uiCopy.coachCatbotSubtitle;
      }
      if (coachTitleEl) coachTitleEl.textContent = title;
      if (toolbarTitleEl) toolbarTitleEl.textContent = title;
      coachSubtitleEl.textContent = subtitle;
      if (heroBubbleEl) {
        heroBubbleEl.setAttribute('aria-label', uiCopy.listen || 'Listen');
      }
    };

    const applyLocaleCopy = (nextLocale, options = {}) => {
      const normalized = normalizeCopyLocale(nextLocale || getRuntimeLocale()) || 'en';
      const force = options.force === true;
      const rerenderThread = options.rerenderThread === true;
      if (!force && normalized === uiLocale) return false;

      const previousDefaultHint = defaultHint;
      uiLocale = normalized;
      uiCopy = getChatCopy(uiLocale);
      tokenFmt = new Intl.NumberFormat(uiLocale === 'es' ? 'es-ES' : 'en-US');
      const localeLabelEl = this.querySelector('.app-locale-label');
      if (localeLabelEl) localeLabelEl.textContent = normalized.toUpperCase();
      const toolbarTitleEl = this.querySelector('.app-toolbar-title');
      if (toolbarTitleEl) toolbarTitleEl.textContent = getTabsCopy(normalized).chat;

      if (modeToggle) {
        const catBtn = modeToggle.querySelector('[data-mode="catbot"]');
        const publicBtn = modeToggle.querySelector('[data-mode="public"]');
        const privateBtn = modeToggle.querySelector('[data-mode="private"]');
        const coachBtn = modeToggle.querySelector('[data-mode="coach"]');
        if (catBtn) catBtn.textContent = uiCopy.modeCatbot;
        if (publicBtn) publicBtn.textContent = uiCopy.modePublic;
        if (privateBtn) privateBtn.textContent = uiCopy.modePrivate;
        if (coachBtn) coachBtn.textContent = uiCopy.modeCoach;
      }
      updateModeToggleUi();
      if (communityRequestsTitleEl) communityRequestsTitleEl.textContent = uiCopy.communityRequestsTitle;
      if (communityRoomsTitleEl) communityRoomsTitleEl.textContent = uiCopy.communityChatsTitle;
      if (communityOnlineTitleEl) communityOnlineTitleEl.textContent = uiCopy.communityOnlineUsersTitle;

      if (loadingPanel) {
        const loadingText = loadingPanel.querySelector('span');
        if (loadingText) loadingText.textContent = uiCopy.loadingUser;
      }

      if (loginPanel) {
        const loginText = loginPanel.querySelector('p');
        if (loginText) loginText.textContent = uiCopy.loginRequired;
      }
      if (loginBtn) {
        const loginLabel = loginBtn.querySelector('span');
        if (loginLabel) loginLabel.textContent = uiCopy.loginCta;
      }

      if (lockedPanel) {
        const lockedText = lockedPanel.querySelector('p');
        const lockedMuted = lockedPanel.querySelector('p.muted');
        if (lockedText) lockedText.textContent = uiCopy.planLocked;
        if (lockedMuted) lockedMuted.textContent = uiCopy.planUpgrade;
      }

      if (textInput) {
        textInput.placeholder =
          chatMode === 'community'
            ? communityView === 'dm'
              ? (activeCommunityDmRoomId
                ? (uiCopy.inputPlaceholderCommunityDm || uiCopy.inputPlaceholderCommunity)
                : uiCopy.communitySelectChat)
              : uiCopy.inputPlaceholderCommunity
            : uiCopy.inputPlaceholder;
      }

      if (recordBtn) {
        recordBtn.setAttribute('aria-label', uiCopy.record);
        const recordLabel = recordBtn.querySelector('span');
        if (recordLabel) recordLabel.textContent = uiCopy.record;
      }
      if (stopBtn) stopBtn.setAttribute('aria-label', uiCopy.stop);
      if (cancelBtn) cancelBtn.setAttribute('aria-label', uiCopy.cancel);
      if (previewBtn) {
        previewBtn.setAttribute('aria-label', uiCopy.play);
        const previewLabel = previewBtn.querySelector('span');
        if (previewLabel) previewLabel.textContent = uiCopy.listen;
      }
      if (sendBtn) {
        sendBtn.setAttribute('aria-label', uiCopy.send);
        const sendLabel = sendBtn.querySelector('span');
        if (sendLabel) sendLabel.textContent = uiCopy.send;
      }

      defaultHint = getDefaultHintForMode(chatMode);
      if (hintEl) {
        const currentHint = String(hintEl.dataset.rawHint || hintEl.textContent || '').trim();
        const shouldResetHint =
          !currentHint ||
          currentHint === previousDefaultHint ||
          currentHint === uiCopy.hintDefault;
        if (chatMode === 'chatbot' && isChatbotDailyLimitActive()) {
          setHint(getChatbotDailyLimitHint());
        } else if (shouldResetHint) {
          setHint(defaultHint);
        }
      }

      updateCoachCopy();
      updateCommunityPresenceUi();
      updateCommunityViewUi();
      if (rerenderThread) {
        renderThread(chatMode);
      }
      return true;
    };

    const updateSendButtonIcon = () => {
      if (!sendBtn) return;
      const icon = sendBtn.querySelector('ion-icon');
      if (!icon) return;
      const isInlineTextSend = sendBtn.parentElement === textRow;
      icon.setAttribute('name', isInlineTextSend ? 'paper-plane' : 'arrow-up');
    };

    const updateChatHintVisibility = () => {
      if (!hintEl) return;
      const hideHint =
        chatMode === 'community' && communityView === 'dm' && Boolean(activeCommunityDmRoomId);
      hintEl.hidden = hideHint;
    };

    const updateChatbotOneLineLayout = () => {
      const textVisible = Boolean(textRow && !textRow.hidden);
      const controlsVisible = Boolean(chatControls && !chatControls.hidden);
      const isOneLine =
        chatMode === 'chatbot' &&
        talkState === TALK_STATE_IDLE &&
        textVisible &&
        controlsVisible;
      this.classList.toggle('chat-chatbot-one-line', isOneLine);
    };

    const placeSendButton = () => {
      if (!sendBtn || !textRow || !chatControls) return;
      let target = reviewUi || chatControls;
      if (chatMode === 'community') {
        target = textRow;
      } else if (chatMode === 'chatbot') {
        const reviewTarget = reviewUi || chatControls;
        const hasDraftReview = talkState === TALK_STATE_REVIEW && Boolean(draftTranscript);
        target = hasDraftReview ? reviewTarget : textRow;
      }
      if (sendBtn.parentElement !== target) {
        target.appendChild(sendBtn);
      }
      updateSendButtonIcon();
    };

    const updateChatControlsVisibility = () => {
      const isChatbot = chatMode === 'chatbot';
      const isCommunity = chatMode === 'community';
      if (chatControls) chatControls.hidden = isCommunity;
      if (textRow) textRow.classList.toggle('chat-text-row-inline', isChatbot || isCommunity);
      placeSendButton();
      updateSendButtonIcon();
      setTalkState(talkState);
      updateChatHintVisibility();
      updateChatbotOneLineLayout();
      updateComposerCardVisibility();
      scheduleChatKeyboardSync();
    };

    const updateCommunityViewUi = () => {
      const isCommunity = chatMode === 'community';
      const isCommunityDm = isCommunity && communityView === 'dm';
      const hasActiveCommunityDm = isCommunityDm && Boolean(activeCommunityDmRoomId);
      this.classList.toggle('chat-community-dm-empty', Boolean(isCommunityDm && !hasActiveCommunityDm));
      updateModeToggleUi();
      updateCommunityNavUnreadUi();
      updateCommunityDmBackUnreadUi();
      if (communityDmBackBtn) {
        communityDmBackBtn.setAttribute('aria-label', uiCopy.communityBackToChats || uiCopy.communityTabChats);
        communityDmBackBtn.title = uiCopy.communityBackToChats || uiCopy.communityTabChats;
      }
      if (threadEl) {
        threadEl.hidden = Boolean(isCommunityDm && !hasActiveCommunityDm);
      }
      if (composerRow) {
        composerRow.hidden = Boolean(isCommunityDm && !hasActiveCommunityDm);
      }
      renderCommunityLists();
      if (textInput) {
        if (isCommunity && isCommunityDm) {
          textInput.placeholder = activeCommunityDmRoomId
            ? uiCopy.inputPlaceholderCommunityDm || uiCopy.inputPlaceholderCommunity
            : uiCopy.communitySelectChat;
        } else if (isCommunity) {
          textInput.placeholder = uiCopy.inputPlaceholderCommunity;
        }
      }
      if (textInput) {
        const disableInput = isCommunityDm && !hasActiveCommunityDm;
        textInput.disabled = disableInput;
      }
      if (sendBtn) {
        const disableSend = isCommunityDm && !hasActiveCommunityDm;
        if (disableSend) {
          sendBtn.disabled = true;
        }
      }
      updateChatHintVisibility();
      updateComposerCardVisibility();
    };

    const setCommunityView = (view, options = {}) => {
      const nextView = view === 'dm' ? 'dm' : 'public';
      const changed = communityView !== nextView;
      communityView = nextView;
      if (nextView !== 'dm') {
        communityDmManageMode = false;
      }
      if (nextView === 'public') {
        setCommunityPublicUnreadCount(0);
      } else {
        syncCommunityUnreadIndicators();
      }
      if (changed && nextView === 'dm') {
        loadCommunityDmRooms({ force: !communityRoomsLoaded });
        loadCommunityDmRequests({ force: !communityRequestsLoaded });
        loadCommunityDmBlocks({ force: !communityBlocksLoaded });
        if (activeCommunityDmRoomId) {
          loadCommunityDmHistory(activeCommunityDmRoomId, { force: false });
        }
      }
      if (chatMode === 'community') {
        refreshCommunityPresenceNow({ silent: true });
      }
      updateCoachCopy();
      updateCommunityViewUi();
      updateTextRowVisibility();
      if (options.rerender !== false && chatMode === 'community') {
        renderThread('community');
      }
      if (chatMode === 'community') {
        setHint(getDefaultHintForMode('community'));
      }
      applyControlsEnabled();
      updateDraftButtons();
    };

    const updateTextRowVisibility = (debugOverride) => {
      const isCommunityDmWithoutSelection =
        chatMode === 'community' && communityView === 'dm' && !activeCommunityDmRoomId;
      const isInlineTextMode =
        chatMode === 'chatbot' || (chatMode === 'community' && !isCommunityDmWithoutSelection);
      const collapsed = chatMode === 'chatbot' && talkState !== TALK_STATE_IDLE;
      if (textRow) {
        textRow.hidden = !isInlineTextMode;
        textRow.classList.toggle('is-collapsed', collapsed);
        textRow.classList.toggle('chat-text-row-inline', isInlineTextMode);
      }
      if (!isInlineTextMode && textInput) {
        textInput.value = '';
      }
      if (textInput) {
        textInput.placeholder =
          chatMode === 'community'
            ? communityView === 'dm'
              ? (activeCommunityDmRoomId
                ? (uiCopy.inputPlaceholderCommunityDm || uiCopy.inputPlaceholderCommunity)
                : uiCopy.communitySelectChat)
              : uiCopy.inputPlaceholderCommunity
            : uiCopy.inputPlaceholder;
      }
      updateCommunityPresenceUi();
      updateCommunityViewUi();
      updateChatbotOneLineLayout();
      scheduleChatKeyboardSync();
    };

    const setSurfaceChatMode = (mode, options = {}) => {
      const targetRaw = String(mode || '').trim().toLowerCase();
      const target = targetRaw === 'community' ? (communityView === 'dm' ? 'private' : 'public') : targetRaw;
      if (target === 'coach') {
        if (!isChatbotFeatureEnabled()) {
          setSurfaceChatMode('public', options);
          return;
        }
        setChatMode('chatbot', options);
        return;
      }
      if (target === 'public' || target === 'private') {
        const targetView = target === 'private' ? 'dm' : 'public';
        const isAlreadyCommunity = chatMode === 'community';
        if (communityView !== targetView) {
          setCommunityView(targetView, { rerender: isAlreadyCommunity });
        }
        if (!isAlreadyCommunity) {
          setChatMode('community', { ...options, persist: false });
        }
        if (options.persist !== false) {
          writeDebugChatMode(target);
        }
        updateModeToggleUi();
        return;
      }
      if (target === 'catbot') {
        if (!isCatbotFeatureEnabled()) {
          setSurfaceChatMode('public', options);
          return;
        }
        setChatMode('catbot', options);
      }
    };

    const setChatMode = (mode, { reconnect, persist } = {}) => {
      const normalizedMode =
        mode === 'catbot' && !isCatbotFeatureEnabled()
          ? 'community'
          : mode === 'chatbot' && !isChatbotFeatureEnabled()
          ? 'community'
          : mode;
      if (normalizedMode !== 'catbot' && normalizedMode !== 'chatbot' && normalizedMode !== 'community') return;
      if (chatMode === normalizedMode) return;
      const previousMode = chatMode;
      stopPlayback();
      chatMode = normalizedMode;
      defaultHint = getDefaultHintForMode(normalizedMode);
      if (persist !== false) {
        writeDebugChatMode(normalizedMode);
      }
      updateModeToggleUi();
      updateCoachAvatar();
      updateCoachCopy();
      updateChatControlsVisibility();
      updateTextRowVisibility();
      updateCommunityViewUi();
      renderThread(chatMode);
      ensureIntroMessage(chatMode);
      if (reconnect && lastChatEnabled && window.user) {
        disconnectRealtime();
        connectRealtime(window.user);
      }
      if (normalizedMode === 'community' && lastChatEnabled && window.user) {
        loadCommunityHistory({ force: true });
        if (communityView === 'dm') {
          loadCommunityDmRooms({ force: false });
          if (activeCommunityDmRoomId) {
            loadCommunityDmHistory(activeCommunityDmRoomId, { force: false });
          }
        }
        scheduleCommunityPresenceHeartbeat({ immediate: true });
      } else {
        if (previousMode === 'community') {
          leaveCommunityPresence({ keepalive: true, silent: true });
        }
        clearCommunityPresenceHeartbeat();
      }
      if (normalizedMode === 'community' && (!window.user || window.user.id === undefined || window.user.id === null)) {
        setHint(uiCopy.loginRequired);
      }
      applyControlsEnabled();
      updateDraftButtons();
    };

    const applyCatbotFeatureState = (enabled) => {
      catbotFeatureEnabled = normalizeCatbotFeatureEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.chatCatbotEnabled = catbotFeatureEnabled;
      updateModeToggleUi();
      if (!catbotFeatureEnabled && chatMode === 'catbot') {
        setSurfaceChatMode('public', { reconnect: true, persist: true });
        return;
      }
      updateCommunityViewUi();
      updateTextRowVisibility();
    };

    const applyChatbotFeatureState = (enabled) => {
      chatbotFeatureEnabled = normalizeChatbotFeatureEnabled(enabled);
      window.r34lp0w3r = window.r34lp0w3r || {};
      window.r34lp0w3r.chatChatbotEnabled = chatbotFeatureEnabled;
      updateModeToggleUi();
      if (!chatbotFeatureEnabled && chatMode === 'chatbot') {
        setSurfaceChatMode('public', { reconnect: true, persist: true });
        return;
      }
      updateCommunityViewUi();
      updateTextRowVisibility();
    };

    const applyDebugMode = () => {
      const showModeToggle = lastChatEnabled || CHAT_MODE_TOGGLE_ALWAYS_VISIBLE_FOR_TESTING;
      if (modeToggle) modeToggle.hidden = !showModeToggle;
      if (!showModeToggle) {
        if (textInput) textInput.value = '';
        updateTextRowVisibility(false);
        setSurfaceChatMode('public', { reconnect: true, persist: false });
        renderThread(chatMode);
      } else {
        const preferredMode = readDebugChatMode();
        if (getVisibleChatMode() !== preferredMode) {
          setSurfaceChatMode(preferredMode, { reconnect: true, persist: false });
        } else {
          updateTextRowVisibility(true);
          updateChatControlsVisibility();
        }
      }
      updateDraftButtons();
    };

    modeToggle?.addEventListener('click', (event) => {
      const button = event.target.closest('.chat-mode-btn');
      if (!button) return;
      const mode = button.dataset.mode;
      setSurfaceChatMode(mode, { reconnect: true });
    });

    const waitMs = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, Math.max(0, Number(ms) || 0));
      });

    const estimateHeroBubblePlaybackMs = (text) => {
      const chars = String(text || '').trim().length;
      return Math.min(9500, Math.max(900, Math.round(chars * 72)));
    };

    const playHeroBubbleAudioUrl = async (url, playbackSource = 'polly') =>
      new Promise((resolve) => {
        let settled = false;
        const settle = (ok) => {
          if (settled) return;
          settled = true;
          resolve(Boolean(ok));
        };
        const started = playAudioUrl(url, {
          skipStop: true,
          playbackSource,
          onStart: () => settle(true),
          onError: () => settle(false)
        });
        if (!started) {
          settle(false);
          return;
        }
        setTimeout(() => settle(true), 1800);
      });

    const playHeroBubbleAligned = async (bubbleText, bubbleLang, requestToken) => {
      const bubbleLocale = String(bubbleLang || '')
        .trim()
        .toLowerCase()
        .split('-')[0] || 'en';
      const payload = getAppCopyNarrationPayload(bubbleLocale, bubbleText);
      if (requestToken !== playbackRequestToken) return false;
      if (!payload || payload.ok === false) return false;
      const audioUrl = typeof payload.audio_url === 'string' ? payload.audio_url.trim() : '';
      if (!audioUrl) return false;
      const playbackSource = 'local';
      return playHeroBubbleAudioUrl(audioUrl, playbackSource);
    };

    const playHeroBubbleNative = async (bubbleText, bubbleLang, requestToken) => {
      const ttsPlugin = getNativeTtsPlugin();
      if (!ttsPlugin || typeof ttsPlugin.speak !== 'function') return false;
      const startedAt = Date.now();
      startCoachMascotTalk();
      try {
        await Promise.resolve(
          ttsPlugin.speak({
            text: bubbleText,
            lang: bubbleLang,
            rate: 1.0,
            pitch: 1.0,
            volume: 1.0,
            category: 'ambient',
            queueStrategy: 1
          })
        );
        if (requestToken !== playbackRequestToken) return false;
        const minMs = estimateHeroBubblePlaybackMs(bubbleText);
        const elapsed = Date.now() - startedAt;
        if (elapsed < minMs) {
          await waitMs(minMs - elapsed);
        }
        return requestToken === playbackRequestToken;
      } catch (err) {
        return false;
      } finally {
        if (requestToken === playbackRequestToken) {
          stopCoachMascotTalk({ settle: true });
        }
      }
    };

    const playHeroBubbleWebOnce = async (bubbleText, bubbleLang, voiceWaitMs = 1500) => {
      if (!canSpeak()) return false;
      await waitForDocumentVisible(1800);
      await waitForWebVoices(voiceWaitMs);
      return new Promise((resolve) => {
        let settled = false;
        const settle = (ok) => {
          if (settled) return;
          settled = true;
          resolve(Boolean(ok));
        };
        const started = playSpeechWeb(bubbleText, {
          skipStop: true,
          playbackSource: 'hero',
          ttsLang: bubbleLang,
          onStart: () => settle(true),
          onError: () => settle(false)
        });
        if (!started) {
          settle(false);
          return;
        }
        setTimeout(() => settle(true), 1800);
      });
    };

    const playHeroBubble = async () => {
      const bubbleText = String(coachSubtitleEl?.textContent || '').trim();
      if (!bubbleText) return;
      const bubbleLang = TTS_LANG_BY_LOCALE[uiLocale] || 'en-US';
      stopPlayback();
      const requestToken = playbackRequestToken;

      let started = await playHeroBubbleAligned(bubbleText, bubbleLang, requestToken);
      if (!started && requestToken === playbackRequestToken) {
        started = await playHeroBubbleNative(bubbleText, bubbleLang, requestToken);
      }
      if (!started && requestToken === playbackRequestToken) {
        started = await playHeroBubbleWebOnce(bubbleText, bubbleLang, 1500);
      }
      if (!started && requestToken === playbackRequestToken) {
        await waitMs(450);
        if (requestToken !== playbackRequestToken) return;
        stopPlayback();
        await playHeroBubbleWebOnce(bubbleText, bubbleLang, 3200);
      }
    };

    const handleHeroBubbleActivate = (event) => {
      const target = event && event.target instanceof Element ? event.target : null;
      if (!target) return;
      const inBubble = target.closest('.chat-hero-bubble, .hero-playable-bubble, .journey-plan-bubble');
      if (!inBubble) return;
      if (event.type === 'keydown') {
        const key = event && event.key ? event.key : '';
        if (key !== 'Enter' && key !== ' ') return;
      }
      event.preventDefault();
      playHeroBubble().catch(() => {});
    };

    heroCardEl?.addEventListener('click', handleHeroBubbleActivate);
    heroCardEl?.addEventListener('keydown', handleHeroBubbleActivate);

    catbotFeatureEnabled = getStoredCatbotFeatureEnabled();
    chatbotFeatureEnabled = getStoredChatbotFeatureEnabled();
    window.r34lp0w3r = window.r34lp0w3r || {};
    window.r34lp0w3r.chatCatbotEnabled = catbotFeatureEnabled;
    window.r34lp0w3r.chatChatbotEnabled = chatbotFeatureEnabled;
    applyLocaleCopy(uiLocale, { force: true, rerenderThread: false });
    this.querySelector('.app-locale-btn')?.addEventListener('click', () => {
      const nextLocale = getNextLocaleCode(getActiveLocale() || 'en');
      setLocaleOverride(nextLocale);
      if (window.varGlobal && typeof window.varGlobal === 'object') {
        window.varGlobal.locale = nextLocale;
      }
      window.dispatchEvent(new CustomEvent('app:locale-change', { detail: { locale: nextLocale } }));
    });
    this._localeHandler = (event) => {
      const nextLocale = event && event.detail ? event.detail.locale : '';
      applyLocaleCopy(nextLocale, { rerenderThread: true });
    };
    window.addEventListener('app:locale-change', this._localeHandler);

    this._debugHandler = applyDebugMode;
    window.addEventListener('app:speak-debug', this._debugHandler);
    this._catbotToggleHandler = (event) => {
      const nextEnabled =
        event && event.detail && event.detail.enabled !== undefined
          ? Boolean(event.detail.enabled)
          : getStoredCatbotFeatureEnabled();
      applyCatbotFeatureState(nextEnabled);
    };
    window.addEventListener('app:chat-catbot-enabled-change', this._catbotToggleHandler);
    this._chatbotToggleHandler = (event) => {
      const nextEnabled =
        event && event.detail && event.detail.enabled !== undefined
          ? Boolean(event.detail.enabled)
          : getStoredChatbotFeatureEnabled();
      applyChatbotFeatureState(nextEnabled);
    };
    window.addEventListener('app:chat-chatbot-enabled-change', this._chatbotToggleHandler);
    applyDebugMode();
    updateCoachAvatar();
    updateCoachCopy();
    updateChatControlsVisibility();

    this._talkResetHandler = () => {
      resetChatSession({ keepIntro: true, setDefaultHint: true });
      renderThread(chatMode);
    };
    window.addEventListener('app:talk-timelines-reset', this._talkResetHandler);

    this._tabChangeHandler = (event) => {
      const tab = event && event.detail ? String(event.detail.tab || '').trim().toLowerCase() : '';
      const previousTab = currentAppTab;
      currentAppTab = tab || currentAppTab;
      syncCommunityUnreadStateForCurrentView();
      if (tab !== 'chat') {
        if (chatMode === 'community' && previousTab === 'chat') {
          clearCommunityPresenceHeartbeat();
          leaveCommunityPresence({ keepalive: false, silent: true });
        }
        return;
      }
      if (chatMode === 'community') {
        refreshCommunityPresenceNow({ silent: true });
      }
      measureChatSheetExpandedOffset();
      applyChatSheetState({ animate: false });
      scrollChatTimelineToLatest('auto');
      scheduleChatSheetLayout(0);
    };
    this._tabsEl = document.querySelector('tabs-page');
    this._ionTabsDidChangeHandler = (event) => {
      this._tabChangeHandler(event);
    };
    this._tabsEl?.addEventListener('ionTabsDidChange', this._ionTabsDidChangeHandler);
    window.addEventListener('app:tab-change', this._tabChangeHandler);

    this._tabUserClickHandler = (event) => {
      const tab = event && event.detail ? String(event.detail.tab || '').trim().toLowerCase() : '';
      const previousTab = currentAppTab;
      currentAppTab = tab || currentAppTab;
      syncCommunityUnreadStateForCurrentView();
      if (tab !== 'chat') {
        if (chatMode === 'community' && previousTab === 'chat') {
          clearCommunityPresenceHeartbeat();
          leaveCommunityPresence({ keepalive: false, silent: true });
        }
        return;
      }
      if (chatMode === 'community') {
        refreshCommunityPresenceNow({ silent: true });
      }
      measureChatSheetExpandedOffset();
      applyChatSheetState({ animate: false });
      scrollChatTimelineToLatest('auto');
      scheduleChatSheetLayout(0);
    };
    window.addEventListener('app:tab-user-click', this._tabUserClickHandler);
    this._chatIonRouter = document.querySelector('ion-router');
    this._chatRouteDidChangeHandler = (event) => {
      const to = event && event.detail ? String(event.detail.to || '') : '';
      if (!to.startsWith('/chat')) return;
      if (!this.isConnected) return;
      measureChatSheetExpandedOffset();
      applyChatSheetState({ animate: false });
    };
    this._chatIonRouter?.addEventListener('ionRouteDidChange', this._chatRouteDidChangeHandler);
    this._headerColorHandler = (event) => {
      if (!this.isConnected) return;
      const color = event && event.detail ? event.detail.color : '';
      this.applyHeaderColor(color || getStoredHeaderColor());
    };
    this._cardPaddedHandler = (event) => {
      if (!this.isConnected) return;
      const detail = event && event.detail ? event.detail : {};
      const enabled = typeof detail.enabled === 'boolean' ? detail.enabled : isFreeRideCardPadded();
      this.classList.toggle('is-card-padded', enabled);
      measureChatSheetExpandedOffset();
      applyChatSheetState({ animate: false });
    };
    window.addEventListener('app:free-ride-header-color-change', this._headerColorHandler);
    window.addEventListener('app:free-ride-card-padded-change', this._cardPaddedHandler);
    const syncHeaderRewards = () => {
      if (!this.isConnected) return;
      updateAppHeaderRewards(this, 'chat-reward-badges');
    };
    syncHeaderRewards();
    this._rewardStoreHandler = () => {
      syncHeaderRewards();
    };
    window.addEventListener('app:speak-stores-change', this._rewardStoreHandler);

    this._cleanupChat = () => {
      resetChatSession({ keepIntro: false, setDefaultHint: false });
      disconnectRealtime();
      if (accessLoadingTimer) {
        clearTimeout(accessLoadingTimer);
        accessLoadingTimer = null;
      }
      if (chatKeyboardRaf) {
        cancelAnimationFrame(chatKeyboardRaf);
        chatKeyboardRaf = null;
      }
      if (scrollToBottomTimer) {
        clearTimeout(scrollToBottomTimer);
        scrollToBottomTimer = null;
      }
      if (keyboardOpenScrollTimer) {
        clearTimeout(keyboardOpenScrollTimer);
        keyboardOpenScrollTimer = null;
      }
      setChatKeyboardOffset(0);
      setChatKeyboardState(false, false);
      clearThreadViewportClamp();
      chatPanel?.removeEventListener('pointerdown', handleChatPanelPointerDown);
      composerRow?.removeEventListener('pointerdown', handleControlPointerDown);
      recordBtn?.removeEventListener('pointerdown', handleControlPointerDown);
      stopBtn?.removeEventListener('pointerdown', handleControlPointerDown);
      cancelBtn?.removeEventListener('pointerdown', handleControlPointerDown);
      previewBtn?.removeEventListener('pointerdown', handleControlPointerDown);
      sendBtn?.removeEventListener('pointerdown', handleSendPointerDown);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewportChange);
        window.visualViewport.removeEventListener('scroll', handleViewportChange);
      }
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('pagehide', handleWindowPageHide);
      document.removeEventListener('visibilitychange', handleDocumentVisibilityChange);
      threadEl?.removeEventListener('scroll', updateChatAutoScroll);
      window._trigger_pause = previousTriggerPause || null;
    };
  }

  disconnectedCallback() {
    if (this._cleanupChat) {
      this._cleanupChat();
    }
    if (this._userHandler) {
      window.removeEventListener('app:user-change', this._userHandler);
    }
    if (this._tabVisibilityHandler) {
      window.removeEventListener('app:tab-visibility-change', this._tabVisibilityHandler);
    }
    if (this._debugHandler) {
      window.removeEventListener('app:speak-debug', this._debugHandler);
    }
    if (this._catbotToggleHandler) {
      window.removeEventListener('app:chat-catbot-enabled-change', this._catbotToggleHandler);
    }
    if (this._chatbotToggleHandler) {
      window.removeEventListener('app:chat-chatbot-enabled-change', this._chatbotToggleHandler);
    }
    if (this._localeHandler) {
      window.removeEventListener('app:locale-change', this._localeHandler);
    }
    if (this._talkResetHandler) {
      window.removeEventListener('app:talk-timelines-reset', this._talkResetHandler);
    }
    if (this._tabChangeHandler) {
      window.removeEventListener('app:tab-change', this._tabChangeHandler);
    }
    if (this._ionTabsDidChangeHandler) {
      this._tabsEl?.removeEventListener('ionTabsDidChange', this._ionTabsDidChangeHandler);
    }
    if (this._tabUserClickHandler) {
      window.removeEventListener('app:tab-user-click', this._tabUserClickHandler);
    }
    if (this._chatRouteDidChangeHandler) {
      this._chatIonRouter?.removeEventListener('ionRouteDidChange', this._chatRouteDidChangeHandler);
    }
    if (this._headerColorHandler) {
      window.removeEventListener('app:free-ride-header-color-change', this._headerColorHandler);
    }
    if (this._cardPaddedHandler) {
      window.removeEventListener('app:free-ride-card-padded-change', this._cardPaddedHandler);
    }
    if (this._rewardStoreHandler) {
      window.removeEventListener('app:speak-stores-change', this._rewardStoreHandler);
    }
  }
}

if (!customElements.get('page-chat')) {
  customElements.define('page-chat', PageChat);
}
