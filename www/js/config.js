// Configuración básica para endpoints y entorno
(function () {
  window.env = window.env || 'PRO'; // 'PRO' o 'DEV'
  window.apiPRO = window.apiPRO || 'https://api.curso-ingles.com';
  window.apiDEV = window.apiDEV || 'https://apidev.curso-ingles.com';
  const apiBase = window.env === 'PRO' ? window.apiPRO : window.apiDEV;

  // Identificador de usuario si la app lo establece en runtime
  window.user_id = window.user_id || null;

  window.appMeta = window.appMeta || {
    version: window.APP_VERSION || '5.0.7',
    build: window.APP_BUILD || '999005053'
  };

  const requestTelemetryMetaReady = (async () => {
    try {
      const appPlugin = window.Capacitor && window.Capacitor.Plugins
        ? window.Capacitor.Plugins.App
        : null;
      if (!appPlugin || typeof appPlugin.getInfo !== 'function') return;
      const info = await appPlugin.getInfo();
      if (info && typeof info === 'object') {
        window.appMeta = { ...(window.appMeta || {}), ...info };
      }
    } catch (_err) {
      // Web and partially initialized native bridges keep the configured fallback.
    }
  })();

  const getRequestTelemetryMeta = () => {
    const capacitorPlatform =
      window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
        ? window.Capacitor.getPlatform()
        : 'web';
    const normalizedPlatform = capacitorPlatform === 'ios' || capacitorPlatform === 'android'
      ? capacitorPlatform
      : 'web';
    const meta = window.appMeta || {};
    return {
      platform: normalizedPlatform,
      build: String(meta.build || meta.appBuild || meta.buildNumber || meta.versionCode || '').trim()
    };
  };

  const isSpeakBackendRequest = (input) => {
    try {
      const rawUrl = typeof input === 'string' || input instanceof URL
        ? String(input)
        : String(input && input.url || '');
      if (!/^https?:\/\//i.test(rawUrl)) return false;
      const url = new URL(rawUrl, window.location.href);
      const hostname = String(url.hostname || '').toLowerCase();
      const isLocalBackendHost =
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '10.0.2.2';
      if (isLocalBackendHost) {
        return url.origin !== window.location.origin;
      }
      return (
        hostname === 'curso-ingles.com' ||
        hostname.endsWith('.curso-ingles.com')
      );
    } catch (_err) {
      return false;
    }
  };

  const addRequestTelemetryHeaders = (headersInit) => {
    const headers = new Headers(headersInit || {});
    const meta = getRequestTelemetryMeta();
    if (!headers.has('X-Platform')) headers.set('X-Platform', meta.platform);
    if (meta.build && !headers.has('X-Build')) headers.set('X-Build', meta.build);
    return headers;
  };

  if (typeof window.fetch === 'function' && !window.__speakTelemetryFetchInstalled) {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      if (!isSpeakBackendRequest(input)) return nativeFetch(input, init);
      await requestTelemetryMetaReady;
      const sourceHeaders = init.headers || (input instanceof Request ? input.headers : undefined);
      return nativeFetch(input, { ...init, headers: addRequestTelemetryHeaders(sourceHeaders) });
    };
    window.__speakTelemetryFetchInstalled = true;
  }

  if (typeof window.XMLHttpRequest === 'function' && !window.__speakTelemetryXhrInstalled) {
    const nativeOpen = XMLHttpRequest.prototype.open;
    const nativeSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
      this.__speakTelemetryUrl = url;
      this.__speakTelemetryAsync = arguments.length < 3 || arguments[2] !== false;
      return nativeOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
      if (!isSpeakBackendRequest(this.__speakTelemetryUrl)) {
        return nativeSend.apply(this, arguments);
      }
      const xhr = this;
      const sendArgs = arguments;
      const sendWithTelemetry = () => {
        const meta = getRequestTelemetryMeta();
        try {
          xhr.setRequestHeader('X-Platform', meta.platform);
          if (meta.build) xhr.setRequestHeader('X-Build', meta.build);
        } catch (_err) {
          // The request remains usable if a WebView rejects custom headers.
        }
        return nativeSend.apply(xhr, sendArgs);
      };
      if (!this.__speakTelemetryAsync) return sendWithTelemetry();
      requestTelemetryMetaReady.finally(sendWithTelemetry);
      return undefined;
    };
    window.__speakTelemetryXhrInstalled = true;
  }

  const emitAppMeta = () => {
    try {
      window.dispatchEvent(new CustomEvent('app:meta-change', { detail: window.appMeta }));
    } catch (err) {
      // no-op
    }
  };

  const setAppMeta = (next) => {
    if (!next || typeof next !== 'object') return;
    window.appMeta = { ...(window.appMeta || {}), ...next };
    emitAppMeta();
  };

  window.setAppMeta = window.setAppMeta || setAppMeta;

  window.realtimeConfig = window.realtimeConfig || {};
  if (window.realtimeConfig.key === undefined) {
    window.realtimeConfig.key = window.PUSHER_APP_KEY || 'b74ebb075eea8a8e3ab0';
  }
  if (window.realtimeConfig.wsHost === undefined) {
    window.realtimeConfig.wsHost = window.REALTIME_HOST || 'realtime.curso-ingles.com';
  }
  if (window.realtimeConfig.wssPort === undefined) {
    window.realtimeConfig.wssPort = window.REALTIME_WSS_PORT || 443;
  }
  if (window.realtimeConfig.wsPort === undefined) {
    window.realtimeConfig.wsPort = window.REALTIME_WS_PORT || 80;
  }
  if (window.realtimeConfig.forceTLS === undefined) {
    const forceTLS = window.REALTIME_FORCE_TLS;
    if (forceTLS === undefined || forceTLS === null || forceTLS === '') {
      window.realtimeConfig.forceTLS = true;
    } else if (typeof forceTLS === 'string') {
      window.realtimeConfig.forceTLS = forceTLS.toLowerCase() !== 'false';
    } else {
      window.realtimeConfig.forceTLS = Boolean(forceTLS);
    }
  }
  if (window.realtimeConfig.authEndpoint === undefined) {
    window.realtimeConfig.authEndpoint =
      window.REALTIME_AUTH_ENDPOINT || 'https://realtime.curso-ingles.com/realtime/auth';
  }
  if (window.realtimeConfig.emitEndpoint === undefined) {
    window.realtimeConfig.emitEndpoint =
      window.REALTIME_EMIT_ENDPOINT || 'https://realtime.curso-ingles.com/realtime/emit';
  }
  if (window.realtimeConfig.communityPublicMessagesEndpoint === undefined) {
    window.realtimeConfig.communityPublicMessagesEndpoint =
      window.REALTIME_COMMUNITY_PUBLIC_MESSAGES_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/public/messages';
  }
  if (window.realtimeConfig.communityPublicPresenceEndpoint === undefined) {
    window.realtimeConfig.communityPublicPresenceEndpoint =
      window.REALTIME_COMMUNITY_PUBLIC_PRESENCE_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/public/presence';
  }
  if (window.realtimeConfig.communityRoomsEndpoint === undefined) {
    window.realtimeConfig.communityRoomsEndpoint =
      window.REALTIME_COMMUNITY_ROOMS_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms';
  }
  if (window.realtimeConfig.communityMessagesEndpoint === undefined) {
    window.realtimeConfig.communityMessagesEndpoint =
      window.REALTIME_COMMUNITY_MESSAGES_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/messages';
  }
  if (window.realtimeConfig.communityDmRoomEndpoint === undefined) {
    window.realtimeConfig.communityDmRoomEndpoint =
      window.REALTIME_COMMUNITY_DM_ROOM_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm';
  }
  if (window.realtimeConfig.communityDmReadEndpoint === undefined) {
    window.realtimeConfig.communityDmReadEndpoint =
      window.REALTIME_COMMUNITY_DM_READ_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/read';
  }
  if (window.realtimeConfig.communityDmDeliveredEndpoint === undefined) {
    window.realtimeConfig.communityDmDeliveredEndpoint =
      window.REALTIME_COMMUNITY_DM_DELIVERED_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/delivered';
  }
  if (window.realtimeConfig.communityDmRequestsEndpoint === undefined) {
    window.realtimeConfig.communityDmRequestsEndpoint =
      window.REALTIME_COMMUNITY_DM_REQUESTS_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/requests';
  }
  if (window.realtimeConfig.communityDmRequestAcceptEndpoint === undefined) {
    window.realtimeConfig.communityDmRequestAcceptEndpoint =
      window.REALTIME_COMMUNITY_DM_REQUEST_ACCEPT_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/requests/accept';
  }
  if (window.realtimeConfig.communityDmRequestDeclineEndpoint === undefined) {
    window.realtimeConfig.communityDmRequestDeclineEndpoint =
      window.REALTIME_COMMUNITY_DM_REQUEST_DECLINE_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/requests/decline';
  }
  if (window.realtimeConfig.communityDmRequestBlockEndpoint === undefined) {
    window.realtimeConfig.communityDmRequestBlockEndpoint =
      window.REALTIME_COMMUNITY_DM_REQUEST_BLOCK_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/requests/block';
  }
  if (window.realtimeConfig.communityDmSettingsEndpoint === undefined) {
    window.realtimeConfig.communityDmSettingsEndpoint =
      window.REALTIME_COMMUNITY_DM_SETTINGS_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/settings';
  }
  if (window.realtimeConfig.communityDmBlocksEndpoint === undefined) {
    window.realtimeConfig.communityDmBlocksEndpoint =
      window.REALTIME_COMMUNITY_DM_BLOCKS_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/blocks';
  }
  if (window.realtimeConfig.communityDmUnblockEndpoint === undefined) {
    window.realtimeConfig.communityDmUnblockEndpoint =
      window.REALTIME_COMMUNITY_DM_UNBLOCK_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/community/rooms/dm/blocks/unblock';
  }
  if (window.realtimeConfig.pushRegisterEndpoint === undefined) {
    window.realtimeConfig.pushRegisterEndpoint =
      `${apiBase}/realtime/push/register`;
  }
  if (window.realtimeConfig.chatbotUsageDailyEndpoint === undefined) {
    window.realtimeConfig.chatbotUsageDailyEndpoint =
      window.REALTIME_CHATBOT_USAGE_DAILY_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/chatbot/usage/daily';
  }
  if (window.realtimeConfig.chatbotUsageLimitEndpoint === undefined) {
    window.realtimeConfig.chatbotUsageLimitEndpoint =
      window.REALTIME_CHATBOT_USAGE_LIMIT_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/chatbot/usage/limit';
  }
  if (window.realtimeConfig.openaiModerationEndpoint === undefined) {
    window.realtimeConfig.openaiModerationEndpoint =
      window.REALTIME_OPENAI_MODERATION_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/openai/moderation';
  }
  if (window.realtimeConfig.ttsAlignedEndpoint === undefined) {
    window.realtimeConfig.ttsAlignedEndpoint =
      window.REALTIME_TTS_ALIGNED_ENDPOINT ||
      `${apiBase}/realtime/tts/aligned`;
  }
  if (window.realtimeConfig.ttsUsageDailyEndpoint === undefined) {
    window.realtimeConfig.ttsUsageDailyEndpoint =
      window.REALTIME_TTS_USAGE_DAILY_ENDPOINT ||
      `${apiBase}/realtime/tts/usage/daily`;
  }
  if (window.realtimeConfig.ttsUsageLimitEndpoint === undefined) {
    window.realtimeConfig.ttsUsageLimitEndpoint =
      window.REALTIME_TTS_USAGE_LIMIT_ENDPOINT ||
      `${apiBase}/realtime/tts/usage/limit`;
  }
  if (window.realtimeConfig.pronunciationUsageDailyEndpoint === undefined) {
    window.realtimeConfig.pronunciationUsageDailyEndpoint =
      window.REALTIME_PRONUNCIATION_USAGE_DAILY_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/pronunciation/usage/daily';
  }
  if (window.realtimeConfig.pronunciationUsageLimitEndpoint === undefined) {
    window.realtimeConfig.pronunciationUsageLimitEndpoint =
      window.REALTIME_PRONUNCIATION_USAGE_LIMIT_ENDPOINT ||
      'https://realtime.curso-ingles.com/realtime/pronunciation/usage/limit';
  }
  if (window.realtimeConfig.authToken === undefined) {
    window.realtimeConfig.authToken =
      window.REALTIME_AUTH_TOKEN ||
      'ca6c8ad7c431233c1d891f2bd9eebc1dbb0de269c690de994e2313b8c7e7a50';
  }
  if (window.realtimeConfig.monitorToken === undefined) {
    window.realtimeConfig.monitorToken = window.REALTIME_MONITOR_TOKEN || '';
  }
  if (window.realtimeConfig.enabledTransports === undefined) {
    window.realtimeConfig.enabledTransports = ['ws', 'wss'];
  }
  if (window.realtimeConfig.channelType === undefined) {
    window.realtimeConfig.channelType = 'private';
  }
  if (window.realtimeConfig.channelPrefix === undefined) {
    window.realtimeConfig.channelPrefix = 'coach';
  }

  const resolveRealtimeClientConfigEndpoint = () => {
    const direct =
      window.realtimeConfig.clientConfigEndpoint ||
      window.REALTIME_CLIENT_CONFIG_ENDPOINT ||
      '';
    if (typeof direct === 'string' && direct.trim()) {
      return direct.trim();
    }
    const authEndpoint = window.realtimeConfig.authEndpoint;
    if (typeof authEndpoint === 'string' && authEndpoint.trim()) {
      const trimmed = authEndpoint.trim().replace(/\/+$/, '');
      if (trimmed.endsWith('/auth')) {
        return `${trimmed.slice(0, -5)}/client-config`;
      }
    }
    return 'https://realtime.curso-ingles.com/realtime/client-config';
  };

  const fetchRealtimeClientConfig = async () => {
    const endpoint = resolveRealtimeClientConfigEndpoint();
    if (!endpoint) return window.realtimeConfig;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 4000) : 0;
    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Invalid realtime client config payload');
      }
      window.realtimeConfig = { ...(window.realtimeConfig || {}), ...payload };
      return window.realtimeConfig;
    } catch (err) {
      console.warn('[config] realtime client config fetch failed:', err);
      return window.realtimeConfig;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  window.refreshRealtimeClientConfig = fetchRealtimeClientConfig;

  window.trainingStateConfig = window.trainingStateConfig || {};
  if (window.trainingStateConfig.syncEndpoint === undefined) {
    window.trainingStateConfig.syncEndpoint =
      window.TRAINING_STATE_SYNC_ENDPOINT ||
      `${apiBase}/v5/training/state/sync`;
  }
  if (window.trainingStateConfig.summaryEndpoint === undefined) {
    window.trainingStateConfig.summaryEndpoint =
      window.TRAINING_STATE_SUMMARY_ENDPOINT ||
      `${apiBase}/v5/training/state/summary`;
  }
  if (window.trainingStateConfig.snapshotEndpoint === undefined) {
    window.trainingStateConfig.snapshotEndpoint =
      window.TRAINING_STATE_SNAPSHOT_ENDPOINT ||
      `${apiBase}/v5/training/state`;
  }
  if (window.trainingStateConfig.quickPlayEndpoint === undefined) {
    window.trainingStateConfig.quickPlayEndpoint =
      window.QUICK_PLAY_PROGRESS_ENDPOINT || `${apiBase}/v5/training/quick-play`;
  }

  window.contentConfig = window.contentConfig || {};
  if (window.contentConfig.trainingDataEndpoint === undefined) {
    window.contentConfig.trainingDataEndpoint =
      `${apiBase}/content/training-data`;
  }
  if (window.contentConfig.trainingDataToken === undefined) {
    window.contentConfig.trainingDataToken = window.CONTENT_TRAINING_DATA_TOKEN || '';
  }
  if (window.contentConfig.allowLocalFallback === undefined) {
    const fallbackRaw = window.CONTENT_ALLOW_LOCAL_FALLBACK;
    if (typeof fallbackRaw === 'string') {
      window.contentConfig.allowLocalFallback =
        fallbackRaw.toLowerCase() === '1' ||
        fallbackRaw.toLowerCase() === 'true' ||
        fallbackRaw.toLowerCase() === 'yes';
    } else if (typeof fallbackRaw === 'boolean') {
      window.contentConfig.allowLocalFallback = fallbackRaw;
    } else {
      // Remote-first, but fallback to bundled local JSON if remote fails.
      window.contentConfig.allowLocalFallback = true;
    }
  }
  if (window.contentConfig.referenceTestsUrl === undefined) {
    window.contentConfig.referenceTestsUrl =
      window.REFERENCE_TESTS_URL || '/lessons/contenido_tests_es_en.json';
  }

  window.referenceToolsConfig = window.referenceToolsConfig || {};
  if (window.referenceToolsConfig.translatorEndpoint === undefined) {
    window.referenceToolsConfig.translatorEndpoint =
      window.REFERENCE_TRANSLATOR_ENDPOINT ||
      'https://api.curso-ingles.com/api/v4/tools/translator';
  }

  window.speakSummaryConfig = window.speakSummaryConfig || {};
  if (!window.speakSummaryConfig.range) {
    window.speakSummaryConfig.range = { min: 55, max: 98 };
  }
  if (!window.speakSummaryConfig.rewards) {
    window.speakSummaryConfig.rewards = [
      { icon: 'trophy', label: 'trophy', min: 1, max: 1 }
    ];
  }

  // Seed safe defaults synchronously, then hydrate transport details from the realtime gateway.
  // The chat layer awaits this promise before opening the websocket connection.
  window.realtimeConfigReady = fetchRealtimeClientConfig();
})();
