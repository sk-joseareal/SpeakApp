
// Marcar carga de helpers
console.log(">#C00#> 006.001 _r34lp0w3r_.js >>>");



// Refuerzo temprano: superponer WebView en Android para evitar doble padding en headers
(function ensureStatusBarOverlayEarly() {
  try {
    const c = window.Capacitor;
    const sb = c && c.Plugins ? c.Plugins.StatusBar : null;
    if (c && typeof c.getPlatform === 'function' && c.getPlatform() === 'android' && sb) {
      sb.setOverlaysWebView({ overlay: true });
      try {
        document.documentElement.style.setProperty('--ion-safe-area-top', '0px');
        document.documentElement.style.setProperty('--ion-statusbar-padding', '0px');
      } catch (err) {
        console.log('>#[SB] early css var error', err);
      }
    }
  } catch (e) {
    console.log('>#[SB] early overlay error', e);
  }
})();

// Sustituto para el plugin cordova-plugin-media
window.Media = function(src, successCallback, errorCallback, statusCallback) {
  const audio = new Audio(src);
  audio.preload = 'auto';

  let timer = null;
  let isPlaying = false;

  const self = this;

  // Métodos Cordova-like
  this.play = function() {
    audio.play().then(() => {
      isPlaying = true;
      successCallback && successCallback();
      statusCallback && statusCallback(Media.MEDIA_RUNNING);
      startTimer();
    }).catch(err => {
      errorCallback && errorCallback(err);
      statusCallback && statusCallback(Media.MEDIA_ERROR);
    });
  };

  this.pause = function() {
    audio.pause();
    isPlaying = false;
    statusCallback && statusCallback(Media.MEDIA_PAUSED);
  };

  this.stop = function() {
    audio.pause();
    audio.currentTime = 0;
    isPlaying = false;
    stopTimer();
    statusCallback && statusCallback(Media.MEDIA_STOPPED);
  };

  this.seekTo = function(ms) {
    audio.currentTime = ms / 1000;
  };

  this.getDuration = function() {
    return audio.duration * 1000; // en ms
  };

  this.getCurrentPosition = function(success, error) {
    if (isNaN(audio.currentTime)) {
      error && error("Position not available");
    } else {
      success && success(audio.currentTime * 1000); // en ms
    }
  };

  this.setVolume = function(vol) {
    audio.volume = vol;
  };

  this.release = function() {
    stopTimer();
    audio.src = '';
  };

  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      statusCallback && statusCallback(Media.MEDIA_RUNNING);
    }, 1000);
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  // Eventos internos
  audio.addEventListener('ended', () => {
    isPlaying = false;
    stopTimer();
    statusCallback && statusCallback(Media.MEDIA_STOPPED);
    successCallback && successCallback();
  });

  audio.addEventListener('error', (e) => {
    errorCallback && errorCallback(e);
    statusCallback && statusCallback(Media.MEDIA_ERROR);
  });
};

// Constantes de estado como en Cordova
window.Media.MEDIA_NONE = 0;
window.Media.MEDIA_STARTING = 1;
window.Media.MEDIA_RUNNING = 2;
window.Media.MEDIA_PAUSED = 3;
window.Media.MEDIA_STOPPED = 4;
window.Media.MEDIA_ERROR = 9;




/// -----------------------------------------------------------------------------------

Rlog = function(miString) {
  let div = document.getElementById('r34lp0w3r-log');

  if (typeof miString === 'undefined') {
    if (div) div.innerText = '';
  } else {
    console.log(miString);
    if (div) {
      div.innerText += (div.innerText ? '\n' : '') + miString;
    }
  }
}

async function r34lp0w3r_eval(comando) {
  const logs = [];
  const originalLog = console.log;

  console.log = function() {
    var args = Array.prototype.slice.call(arguments);
    logs.push(args.map(function(a) {
      return (typeof a === 'object') ? JSON.stringify(a, null, 2) : String(a);
    }).join(' '));
    originalLog.apply(console, args);
  };

  function wrapCodigoUsuario(codigo) {
    const lines = codigo.trim().split('\n');
    const ultima = lines[lines.length - 1].trim();
    const puedeSerExpression = !/^\s*(let|const|var|if|for|while|function|class|return|\{|\})\b/.test(ultima);

    if (puedeSerExpression) {
      lines[lines.length - 1] = 'return ' + ultima + ';';
    }

    return lines.join('\n');
  }

  try {
    var wrapped = wrapCodigoUsuario(comando);

    var fn = new Function(`
      "use strict";
      return (async () => {
        ${wrapped}
      })();
    `);

    var result = await fn();

    var output = '';
    if (logs.length > 0) output += logs.join('\n') + '\n';

    if (typeof result !== 'undefined') {
      output += (typeof result === 'object')
        ? JSON.stringify(result, null, 2)
        : String(result);
    }
    return output.trim();

  } catch (e) {
    return "❌ Error: " + e.message;
  } finally {
    console.log = originalLog;
  }
}

async function r34lp0w3r_eval_old(comando) {
  const logs = [];
  const originalLog = console.log;

  console.log = function() {
    var args = Array.prototype.slice.call(arguments);
    logs.push(args.map(function(a) {
      return (typeof a === 'object') ? JSON.stringify(a, null, 2) : String(a);
    }).join(' '));
    originalLog.apply(console, args);
  };

  function wrapCodigoUsuario(codigo) {
    const lines = codigo.trim().split('\n');
    const ultima = lines[lines.length - 1].trim();
    const puedeSerExpression = !/^\s*(let|const|var|if|for|while|function|class|return|\{|\})\b/.test(ultima);

    if (puedeSerExpression) {
      lines[lines.length - 1] = 'return ' + ultima + ';';
    }

    return lines.join('\n');
  }

  try {
    var wrapped = wrapCodigoUsuario(comando);

    var fn = new Function('"use strict";\n' + wrapped);

    var result = fn();

    var output = '';
    if (logs.length > 0) output += logs.join('\n') + '\n';

    if (typeof result !== 'undefined') {
      output += (typeof result === 'object')
        ? JSON.stringify(result, null, 2)
        : String(result);
    }
    return output.trim();

  } catch (e) {
    return "❌ Error: " + e.message;
  } finally {
    console.log = originalLog;
  }
}
window.r34lp0w3r_eval=r34lp0w3r_eval

async function doR34lp0wer_eval() {
  const input = document.getElementById('r34lp0w3r-input').value;
  Rlog()
  try {
    const result = await r34lp0w3r_eval(input);
    Rlog(result);
  } catch (err) {
    Rlog('❌ Error: ' + err.message);
  }
}

function mostrarR34lp0w3r() {
  Rlog()
  Rlog(">#C00#> mostrarR34lp0w3r.")
  let texto
  if (window.r34lp0w3r) {
    texto = `<pre id="r34lp0w3r-json" style="color:#ff0000; text-align:left; margin: 20px auto; max-width: 500px; background:rgba(0,0,0,0.05); border-radius: 4px; padding: 12px;">${JSON.stringify(window.r34lp0w3r, null, 2)}</pre>`;
    Rlog(">#C00#> window.r34lp0w3r:",JSON.stringify(window.r34lp0w3r))
  } else {
    texto = "No se detectó window.r34lp0w3r."
    Rlog(">#C00#> No se detectó window.r34lp0w3r.")
  }
}

/// -----------------------------------------------------------------------------------

/// ----------------------------------------------------------------------------------- Plugin StatusBar

function setStatusBarBlue() { 
  console.log(">#C00.02#> setStatusBarBlue().");
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#043c5d' })");
  window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#043c5d' });
}
function setStatusBarTransparent() {
  console.log(">#C00.02#> setStatusBarTransparent().");
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#00000000'})");
  window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#00000000' });
  
}
function setStatusBarOverlayOn() {
  console.log(">#C00.02#> setStausBarOverlayOn().");
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setOverlaysWebView({ overlay: true }).");
  window.Capacitor.Plugins.StatusBar.setOverlaysWebView({ overlay: true });
}
function setStatusBarOverlayOff() {
  console.log(">#C00.02#> setStausBarOverlayOff().");
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setOverlaysWebView({ overlay: false }).");
  window.Capacitor.Plugins.StatusBar.setOverlaysWebView({ overlay: false });
}
function setStatusBarLight() {
  console.log(">#C00.02#> setStatusBarLight().");
  // Establece el modo claro (texto oscuro sobre fondo claro)
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setStyle({ style: 'LIGHT' })");
  window.Capacitor.Plugins.StatusBar.setStyle({ style: 'LIGHT' });
}
function setStatusBarDark() {
  console.log(">#C00.02#> setStatusBarDark().");
  // Establece el modo oscuro (texto claro sobre fondo oscuro)
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setStyle({ style: 'DARK' })");
  window.Capacitor.Plugins.StatusBar.setStyle({ style: 'DARK' });
}
function setStatusBarHide() {
  console.log(">#C00.02#> setStatusBarHide().");
  // Oculta la status bar
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.hide()");
  window.Capacitor.Plugins.StatusBar.hide();
}
function setStatusBarShow() {
  console.log(">#C00.02#> setStatusBarShow().");
  // Muestra la status bar
  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.show()");
  window.Capacitor.Plugins.StatusBar.show();
}
function arreglaStatusBar() {
  console.log(">#C00.02#> arreglaStatusBar().");
  if ( !window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.StatusBar )
    console.log(">#C00.02#> arreglaStatusBar(): Falta el plugin Status Bar.");
  else      
  {
  //  console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#043c5d' })");
  //  window.Capacitor.Plugins.StatusBar.setBackgroundColor({ color: '#043c5d' }); 
    console.log(">#C00.02#> window.Capacitor.Plugins.StatusBar.setStyle(set{ style: 'DARK' })");
    window.Capacitor.Plugins.StatusBar.setStyle({ style: 'LIGHT' });
  }
}

/// ----------------------------------------------------------------------------------- Logins Sociales

// Guardar el proveedor activo
let currentProvider = null;
let lastProcessedLoginCallbackUrl = '';
const LOGIN_SOCIAL_PROVIDER_STORAGE_KEY = 'appv5:login-social-provider';
const LOGIN_SOCIAL_CALLBACK_PREFIX = 'app://callback';

const readStoredLoginProvider = () => {
  try {
    return localStorage.getItem(LOGIN_SOCIAL_PROVIDER_STORAGE_KEY) || '';
  } catch (err) {
    console.log('>#C02#> loginSocial: error leyendo proveedor almacenado', err);
    return '';
  }
};

const storeCurrentLoginProvider = (provider) => {
  currentProvider = provider || null;
  try {
    if (provider) {
      localStorage.setItem(LOGIN_SOCIAL_PROVIDER_STORAGE_KEY, provider);
    } else {
      localStorage.removeItem(LOGIN_SOCIAL_PROVIDER_STORAGE_KEY);
    }
  } catch (err) {
    console.log('>#C02#> loginSocial: error guardando proveedor almacenado', err);
  }
};

const restoreCurrentLoginProvider = () => {
  if (currentProvider) return currentProvider;
  const storedProvider = readStoredLoginProvider();
  if (storedProvider) {
    currentProvider = storedProvider;
  }
  return currentProvider;
};

const clearCurrentLoginProvider = () => {
  storeCurrentLoginProvider('');
};

const isExpectedLoginCallbackUrl = (infoUrl) => {
  try {
    const parsed = new URL(infoUrl);
    return parsed.href.startsWith(LOGIN_SOCIAL_CALLBACK_PREFIX);
  } catch (err) {
    console.log('>#C02#> loginSocial: callback URL inválida', infoUrl, err);
    return false;
  }
};

const closeSocialLoginBrowser = async () => {
  try {
    if (
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.Browser &&
      typeof window.Capacitor.Plugins.Browser.close === 'function'
    ) {
      await window.Capacitor.Plugins.Browser.close();
    }
  } catch (err) {
    console.log('>#C02#> loginSocial: no se pudo cerrar Browser', err);
  }
};

const handleSocialLoginCallbackUrl = async (infoUrl, options = {}) => {
  const { closeBrowser = false, source = '' } = options || {};
  if (!isExpectedLoginCallbackUrl(infoUrl)) {
    console.log('>#C02#> loginSocial: Ignorando URL no esperada:', infoUrl);
    return false;
  }

  let callbackUrl = '';
  try {
    callbackUrl = new URL(infoUrl).toString();
  } catch (err) {
    console.log('>#C02#> loginSocial: no se pudo normalizar callback URL', infoUrl, err);
    return false;
  }

  if (lastProcessedLoginCallbackUrl === callbackUrl) {
    console.log('>#C02#> loginSocial: callback duplicado ignorado', source || 'unknown');
    if (closeBrowser) {
      await closeSocialLoginBrowser();
    }
    return true;
  }

  if (closeBrowser) {
    await closeSocialLoginBrowser();
  }

  lastProcessedLoginCallbackUrl = callbackUrl;
  restoreCurrentLoginProvider();
  console.log('>#C02#> loginSocial: procesando callback', source || 'unknown', callbackUrl);

  if (window.loginCallbackFromBrowser) {
    window.loginCallbackFromBrowser(callbackUrl);
    return true;
  }

  procesarLoginDesdeCallback(callbackUrl);
  return true;
};

const dispatchLoginEvent = (type, detail) => {
  try {
    window.dispatchEvent(new CustomEvent(type, { detail }));
  } catch (err) {
    console.log('>#C02#> loginSocial: error disparando evento', type, err);
  }
};

const notifyLoginError = (error, message) => {
  const detail = {
    provider: currentProvider || '',
    error: error || '',
    message: message || error || ''
  };
  dispatchLoginEvent('app:login-error', detail);
};

const notifyLoginSuccess = (user) => {
  dispatchLoginEvent('app:login-success', {
    provider: currentProvider || '',
    user
  });
};

const normalizeNativeOpenUrlForDedupe = (url) => {
  try {
    return new URL(url).toString();
  } catch (_err) {
    return String(url || '');
  }
};

const handleMagicLinkUrl = async (url) => {
  try {
    const parsed = new URL(url);
    const token = parsed.searchParams.get('magic_token');
    const uid = parsed.searchParams.get('magic_uid');
    if (!token || !uid) return false;
    console.log('>#magic#> handleMagicLinkUrl: magic_token detectado');
    if (typeof window.doPost !== 'function') return false;
    const deviceContext =
      typeof window.buildAppDeviceContext === 'function'
        ? window.buildAppDeviceContext({ source: 'magic-link-login' })
        : {};
    const result = await window.doPost('/auth/magic/exchange', null, {
      token,
      uid,
      uuid: deviceContext.uuid || window.uuid || localStorage.getItem('uuid') || 'n/a',
      device_context: deviceContext
    });
    if (!result || !result.ok) {
      console.warn('>#magic#> intercambio fallido:', result && result.data && result.data.error);
      return true; // consumido, aunque fallara
    }
    const user = result.data && result.data.user ? { ...result.data.user } : null;
    if (!user) {
      console.warn('>#magic#> sesión sin usuario');
      return true;
    }
    if (typeof window.setUser === 'function') {
      window.setUser(user);
    } else {
      window.user = user;
      try {
        localStorage.setItem('appv5:user', JSON.stringify(user));
      } catch (_) {}
      window.dispatchEvent(new CustomEvent('app:user-change', { detail: user }));
    }
    notifyLoginSuccess(user);
    clearCurrentLoginProvider();
    return true;
  } catch (err) {
    console.warn('>#magic#> handleMagicLinkUrl error:', err);
    return false;
  }
};

window.__pendingNativeOpenUrls = Array.isArray(window.__pendingNativeOpenUrls)
  ? window.__pendingNativeOpenUrls
  : [];

window.__handleNativeOpenUrlFallback = async function(infoUrl, source = 'native-open-url') {
  const normalizedUrl = normalizeNativeOpenUrlForDedupe(infoUrl);
  if (!normalizedUrl) return false;
  const now = Date.now();
  if (
    window.__lastNativeOpenUrlFallback === normalizedUrl &&
    now - (window.__lastNativeOpenUrlFallbackAt || 0) < 4000
  ) {
    console.log('>#C02#> loginSocial: openURL duplicado ignorado', source, normalizedUrl);
    return true;
  }
  window.__lastNativeOpenUrlFallback = normalizedUrl;
  window.__lastNativeOpenUrlFallbackAt = now;
  console.log('>#C02#> loginSocial: procesando openURL', source, normalizedUrl);
  if (await handleMagicLinkUrl(normalizedUrl)) {
    await closeSocialLoginBrowser();
    return true;
  }
  return handleSocialLoginCallbackUrl(normalizedUrl, {
    closeBrowser: true,
    source
  });
};

window.__drainPendingNativeOpenUrlsFallback = function() {
  const pending = Array.isArray(window.__pendingNativeOpenUrls)
    ? window.__pendingNativeOpenUrls.splice(0)
    : [];
  pending.forEach((payload) => {
    const url = payload && payload.url ? payload.url : payload;
    const source = payload && payload.reason ? `pending:${payload.reason}` : 'pending-native-open-url';
    const handled = window.__handleNativeOpenUrlFallback(url, source);
    if (handled && typeof handled.catch === 'function') {
      handled.catch((err) => console.log('>#C02#> loginSocial: error procesando openURL pendiente', err));
    }
  });
};

window.addEventListener('app:native-open-url', (event) => {
  const detail = event && event.detail ? event.detail : {};
  const handled = window.__handleNativeOpenUrlFallback(detail.url, detail.reason || 'native-open-url');
  if (handled && typeof handled.catch === 'function') {
    handled.catch((err) => console.log('>#C02#> loginSocial: error procesando openURL nativo', err));
  }
});

window.__drainPendingNativeOpenUrlsFallback();

function procesarLoginDesdeCallback(url) {
  try {
    restoreCurrentLoginProvider();
    Rlog()
    Rlog(">#C02#> loginSocial: procesarLoginDesdeCallback, >>> URL: " + url);
    const parsed = new URL(url);
    const params = parsed.searchParams;
    if (params.get('error')) {
      const error = params.get('error');
      Rlog('>#C02#> loginSocial: Error recibido en callback: ' + error);
      notifyLoginError(error, error === 'datos_incompletos' ? 'Información incompleta.' : error);
      clearCurrentLoginProvider();
      return;
    }
    Rlog('>#C02#> loginSocial: procesarLoginDesdeCallback: >>> LOGIN OK.');
    // for (const [key, value] of params) {
    //   Rlog('>#C02#> loginSocial: procesarLoginDesdeCallback: >>> ' + key + " : " + value);
    // }
    const loginDataRaw = params.get('loginData');
    if (!loginDataRaw) {
      notifyLoginError('missing_login_data', 'Login sin datos.');
      clearCurrentLoginProvider();
      return;
    }
    let loginData = null;
    try {
      loginData = JSON.parse(loginDataRaw);
    } catch (err) {
      notifyLoginError('invalid_login_data', 'Login inválido.');
      clearCurrentLoginProvider();
      return;
    }
    Rlog('>#C02#> loginSocial: procesarLoginDesdeCallback: >>> loginData:' + JSON.stringify(loginData));
    const user = loginData && loginData.user ? { ...loginData.user } : null;
    if (!user) {
      notifyLoginError('missing_user', 'Login sin usuario.');
      clearCurrentLoginProvider();
      return;
    }

    ensureUserRemoteAvatar(user);

    applyAvatarCacheBust(user);

    if (typeof window.setUser === 'function') {
      window.setUser(user);
    } else {
      window.user = user;
      try {
        localStorage.setItem('appv5:user', JSON.stringify(user));
      } catch (err) {
        console.error('[user] error guardando localStorage', err);
      }
      try {
        window.dispatchEvent(new CustomEvent('app:user-change', { detail: user }));
      } catch (err) {
        console.error('[user] error notificando cambio', err);
      }
    }

    if (typeof refreshUserAvatarLocal === 'function') {
      refreshUserAvatarLocal(user, { force: true });
    }
    if (typeof window.syncDeviceSeen === 'function') {
      window.syncDeviceSeen('login', user);
    }
    notifyLoginSuccess(user);
    clearCurrentLoginProvider();
  } catch (err) {
    Rlog('>#C02#> loginSocial: procesarLoginDesdeCallback: Error procesando callback: ' + JSON.stringify(err));
    notifyLoginError('callback_error', 'Error procesando login.');
    clearCurrentLoginProvider();
  }
}

// En Facebook, si no pones: '?auth_type=reauthenticate', solo te muestra cada vez el ultimo usuario de FB con el que te logueaste, y cancelar.
// Si lo pones, peor: se limita a obligar al usuario a poner de nuevo la contraseña de esa cuenta.
// En Google, si no pones el '&prompt=select_account', hace 'autologin' (Al menos en iOS, en Android en las pruebas no lo hacía).
// Si lo pones te salen las cuentas con las que te has logueado antes, y eliges una o te permite intentar con una nueva.
const oauthProviders = {
  facebook: {
    auth_url: 'https://www.facebook.com/v18.0/dialog/oauth',
    client_id: '220670288122109',
    scope: 'email,public_profile',
    redirect_uri: 'https://api.curso-ingles.com/auth/facebook/callback',
    response_type: 'code'
  },
  google: {
    auth_url: 'https://accounts.google.com/o/oauth2/v2/auth',
    client_id: '183304928018-ombqtp6vmrvm5f12cfvmeievbm9o2ec1.apps.googleusercontent.com',
    scope: 'openid email profile',
    redirect_uri: 'https://api.curso-ingles.com/auth/google/callback',
    response_type: 'code',
    extra: '&prompt=select_account'
  },
  apple: {
    auth_url: 'https://appleid.apple.com/auth/authorize',
    client_id: 'com.sokinternet.testing.loginapple', // 'Apple Service ID'
    scope: 'name email',
    redirect_uri: 'https://api.curso-ingles.com/auth/apple/callback',
    response_type: 'code',
    extra: '&response_mode=form_post'
  }
};

loginSocial = async function (provider) {
  console.log(">###> loginSocial.")
  const cfg = oauthProviders[provider];
  if (!cfg) return console.log('>###> loginSocial: Proveedor no soportado.');
  lastProcessedLoginCallbackUrl = '';
  storeCurrentLoginProvider(provider);


  //  const state = Math.random().toString(36).substring(2);
  const stateObj = {
    locale: window.r34lp0w3r.locale || 'es',
    csrf: Math.random().toString(36).substring(2)
  };
  const state = btoa(JSON.stringify(stateObj));


  const authUrl = cfg.auth_url +
    `?client_id=${encodeURIComponent(cfg.client_id)}` +
    `&redirect_uri=${encodeURIComponent(cfg.redirect_uri)}` +
    `&response_type=${cfg.response_type}` +
    `&scope=${encodeURIComponent(cfg.scope)}` +
    `&state=${encodeURIComponent(state)}` +
    (cfg.extra || '');
  console.log(">###> loginSocial. authUrl:", authUrl);
  try {
    //await window.Capacitor.Plugins.Browser.open({ url: authUrl });
    console.log('>#C02#> loginSocial: Abriendo navegador. url:',authUrl);
    /*
    window.open(authUrl, '_system');
    */
    await window.Capacitor.Plugins.Browser.open({
      url: authUrl,
      //windowName: '_blank', // opcional
      //presentationStyle: 'fullscreen', // opcional
      //openWithSystemBrowser: true // ✅ ESTO es la clave para que abra un Safari externo, no otro WebView dentro de la propia app.
    });

  } catch (err) {
    console.log('>#C02#> loginSocial: Error al abrir navegador:', err);
    clearCurrentLoginProvider();
  }
}

if (!window.loginCallbackFromBrowser) {
  window.loginCallbackFromBrowser = function(infoUrl) {
    procesarLoginDesdeCallback(infoUrl);
  };
}


/// ----------------------------------------------------------------------------------- Plugin AdMob
if (window.Capacitor)
  window.AdMob = Capacitor.Plugins.AdMob;
else
  window.AdMob = false;

async function AdMobInit(test=true) {
  
  console.log(">#C03#> AdMobInit. test:", test);

  // Inicializamos AdMob
  await AdMob.initialize({
    requestTrackingAuthorization: true,
    testingDevices: [],
    initializeForTesting: test
  });

  // Nos aseguramos de no registrar varias veces
  if (window.__admobListenersRegistered) {
    console.log(">#C03#> AdMobInit: Los listeners ya estaban registrados.");
    return;
  }
  window.__admobListenersRegistered = true;

  // Lista de eventos disponibles
  const admobEvents = [

    "onAdLoaded",
    "onAdFailedToLoad",
    "adDidPresentFullScreenContent",
    "didFailToPresentFullScreenContentWithError",

    "adDidDismissFullScreenContent",

    "bannerAdSizeChanged",
    "bannerAdClosed",
    "bannerAdFailedToLoad", // <-
    "bannerAdOpened",
    "bannerAdLoaded",       // <-
    "bannerAdImpression",

    "interstitialAdLoaded",         // <-
    "interstitialAdFailedToLoad",   // <-
    "interstitialAdShowed",
    "interstitialAdFailedToShow",
    "interstitialAdDismissed",      // <-

    "onRewardedVideoAdLoaded",
    "onRewardedVideoAdFailedToLoad",
    "onRewardedVideoAdShowed",
    "onRewardedVideoAdFailedToShow",
    "onRewardedVideoAdDismissed",
    "onRewardedVideoAdReward",
  
    "onRewardedInterstitialAdLoaded",
    "onRewardedInterstitialAdFailedToLoad",
    "onRewardedInterstitialAdShowed",
    "onRewardedInterstitialAdFailedToShow",
    "onRewardedInterstitialAdDismissed",
    "onRewardedInterstitialAdReward"

  ];

  // Registro de todos los eventos
  admobEvents.forEach(function(eventName) {
    AdMob.addListener(eventName, function(data) {
      console.log(">#C03#> Evento de AdMob:", eventName, "data:", JSON.stringify(data));
    });
  });

  console.log(">#C03#> AdMobInit: Listeners de AdMob registrados correctamente.");
}

async function AdMobShowContentForm() {
  console.log(">#C03#> AdMobShowContentForm.")
  // Solicita información de consentimiento
  console.log(">#C03#> AdMobShowContentForm: requestConsentInfo().")
  const consentInfoRaw = await AdMob.requestConsentInfo();
  await window.refreshAnalyticsConsent?.();
  let consentInfo = consentInfoRaw;
  if (typeof consentInfoRaw === 'string') {
    try {
      consentInfo = JSON.parse(consentInfoRaw);
    } catch (err) {
      console.log(">#C03#> AdMobShowContentForm: consentInfo no es JSON válido.", consentInfoRaw);
      consentInfo = {};
    }
  }
  if (!consentInfo || typeof consentInfo !== 'object') {
    consentInfo = {};
  }
  console.log(">#C03#> AdMobShowContentForm. consentInfo:", consentInfo)
  // UMP no permite volver a mostrar el formulario inicial si ya hay una elección.
  if (consentInfo.isConsentFormAvailable && consentInfo.status === 'REQUIRED') {
    console.log(">#C03#> AdMobShowContentForm: showConsentForm().")
    const result = await AdMob.showConsentForm();
    await window.refreshAnalyticsConsent?.();
    window.presentAppToast?.(`Formulario procesado por Google (estado: ${result?.status || 'desconocido'}).`);
  }
  else
  {
    const reason = !consentInfo.isConsentFormAvailable
      ? 'Google no tiene un formulario disponible para esta app.'
      : `Google no requiere el formulario inicial (estado: ${consentInfo.status || 'desconocido'}).`;
    console.log(">#C03#> AdMobShowContentForm: No se muestra el Consent Form.", reason);
    window.presentAppToast?.(reason);
  }
}


async function AdMobShowBanner(test=true)
{
  console.log(">#C03#> AdMobShowBanner. test:",test)
  const platform = window.r34lp0w3r.platform;
  let adId;
  if (test)
    adId = platform === 'ios' ? 'ca-app-pub-3940256099942544/2934735716' : 'ca-app-pub-3940256099942544/6300978111';
  else
    adId = platform === 'ios' ? 'ca-app-pub-7994364056975402/9924846977' : 'ca-app-pub-7994364056975402/2301384119';
  res = await AdMob.showBanner({ adId: adId, adSize: 'SMART_BANNER', position: 'BOTTOM_CENTER', margin: 0, });
}

async function AdMobHideBanner()
{
  console.log(">#C03#> AdMobHideBanner.")
  res = await AdMob.hideBanner();
}

async function AdMobPrepareInterstitial(test=true)
{
  console.log(">#C03#> AdMobPrepareInterstitial test:",test)
  const platform = window.r34lp0w3r.platform;
  let adId;
  if (test)
  {
    adId = platform === 'ios' ? 'ca-app-pub-3940256099942544/4411468910' : 'ca-app-pub-3940256099942544/1033173712'
  }
  else
  {
    adId = platform === 'ios' ? 'ca-app-pub-7994364056975402/1167775318' : 'ca-app-pub-7994364056975402/4260842519';   
  }
  try {
    await AdMob.prepareInterstitial({ adId: adId });
    console.log('>#C03#> Interstitial cargado y listo para mostrar.');
  } catch (err) {
    console.log('>#C03#> No se pudo cargar el Interstitial:', err);
  }
}

async function AdMobShowInterstitial()
{
  console.log(">#C03#> AdMobShowInterstitial.")
  await AdMob.showInterstitial();
}

async function AdMobPrepareRewardInterstitialAd(test=true)
{
  console.log(">#C03#> AdMobPrepareRewardInterstitialAd. test:",test)
  let adId;
  if (test)
  {
    adId = r34lp0w3r.platform === 'ios' ? 'ca-app-pub-3940256099942544/6978759866' : 'ca-app-pub-3940256099942544/5354046379';
  }
  else
  {
    adId = r34lp0w3r.platform === 'ios' ? 'ca-app-pub-???????????????????????????' : 'ca-app-pub-???????????????????????????';
  }    
  try {
    await AdMob.prepareRewardInterstitialAd({ adId: adId });
    console.log('>#C03#> RewardedInterstitial cargado y listo para mostrar.');
  } catch (err) {
    console.log('>#C03#> No se pudo cargar el RewardedInterstitial:', err);
  }
}

async function AdMobShowRewardInterstitialAd()
{
  console.log(">#C03#> AdMobShowRewardInterstitialAd.")
  await AdMob.showRewardInterstitialAd();
}

async function AdMobPrepareRewardVideoAd(test=true)
{
  console.log(">#C03#> AdMobPrepareRewardVideoAd. test:",test)
  let adId
  if (test)
  {
    adId = r34lp0w3r.platform === 'ios' ? 'ca-app-pub-3940256099942544/1712485313' : 'ca-app-pub-3940256099942544/5224354917';
  }
  else
  {
    adId = r34lp0w3r.platform === 'ios' ? 'ca-app-pub-7994364056975402/6919906777' : 'ca-app-pub-7994364056975402/1092865027';
  }
  try {
    await AdMob.prepareRewardVideoAd({ adId: adId });
    console.log('>#C03#> Rewarded cargado y listo para mostrar.');
  } catch (err) {
    console.log('>#C03#> No se pudo cargar el Rewarded:', err);
  }
}

async function AdMobShowRewardVideoAd()
{
  console.log(">#C03#> AdMobShowRewardVideoAd.")
  res =await AdMob.showRewardVideoAd();
}

/// -----------------------------------------------------------------------------------

function logFullObject(label, obj, depth = 2, prefix = '') {
  if (depth < 0 || typeof obj !== 'object' || obj === null) {
    console.log(`${prefix} ${label}:`, obj);
    return;
  }
  console.log(`${prefix} ${label} (tipo ${Array.isArray(obj) ? 'array' : typeof obj}):`);
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];
      const type = typeof value;
      if (type === 'object' && value !== null) {
        logFullObject(`${prefix} ${label}.${key}`, value, depth - 1, prefix + '  ');
      } else {
        console.log(`${prefix} ${label}.${key}:`, value);
      }
    }
  }
}

function queuePushInboxNotification(raw, source) {
  try {
    // Push payloads are still observed by the app, but no notification is created here.
    void raw;
    void source;
  } catch (err) {
    console.error('>#C04#> queuePushInboxNotification error:', err);
  }
}

function setupPushForegroundBellUnlock() {
  if (window.__pushBellUnlockSetup) return;
  window.__pushBellUnlockSetup = true;

  const unlock = function() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!window.__pushBellCtx) {
        window.__pushBellCtx = new Ctx();
      }
      if (window.__pushBellCtx && window.__pushBellCtx.state === 'suspended') {
        window.__pushBellCtx.resume().catch(function() {});
      }
    } catch (err) {
      // no-op
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function playPushForegroundBellWeb() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;

    const ctx = window.__pushBellCtx || (window.__pushBellCtx = new Ctx());
    const renderBell = function() {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.connect(ctx.destination);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

      const toneA = ctx.createOscillator();
      toneA.type = 'sine';
      toneA.frequency.setValueAtTime(1568, now);
      toneA.frequency.exponentialRampToValueAtTime(1319, now + 0.30);
      toneA.connect(master);
      toneA.start(now);
      toneA.stop(now + 0.33);

      const toneB = ctx.createOscillator();
      const toneBGain = ctx.createGain();
      toneBGain.gain.setValueAtTime(0.35, now);
      toneB.type = 'triangle';
      toneB.frequency.setValueAtTime(1047, now + 0.06);
      toneB.frequency.exponentialRampToValueAtTime(880, now + 0.34);
      toneB.connect(toneBGain);
      toneBGain.connect(master);
      toneB.start(now + 0.06);
      toneB.stop(now + 0.35);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(renderBell).catch(function() {});
      return;
    }
    renderBell();
  } catch (err) {
    console.error('>#C04#> playPushForegroundBellWeb error:', err);
  }
}

function playPushForegroundBell() {
  let plugin = null;
  try {
    plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.P4w4Plugin;
  } catch (err) {
    plugin = null;
  }

  if (!plugin || typeof plugin.playNotificationBell !== 'function') {
    console.log('>#C04#> playPushForegroundBell: native not available -> web');
    playPushForegroundBellWeb();
    return;
  }

  console.log('>#C04#> playPushForegroundBell: trying native');
  let done = false;
  const timer = setTimeout(function() {
    if (done) return;
    done = true;
    console.warn('>#C04#> playPushForegroundBell native timeout -> web fallback');
    playPushForegroundBellWeb();
  }, 220);

  plugin.playNotificationBell({ durationMs: 170, vibrate: true }).then(function(result) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (result && result.started === false) {
      console.warn('>#C04#> playPushForegroundBell: native reported no tone -> web fallback', result);
      playPushForegroundBellWeb();
      return;
    }
    console.log('>#C04#> playPushForegroundBell: native success', result || '');
  }).catch(function(err) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    console.warn('>#C04#> playPushForegroundBell native error -> web fallback:', err);
    playPushForegroundBellWeb();
  });
}

window.playPushForegroundBell = playPushForegroundBell;
window.playPushForegroundBellWeb = playPushForegroundBellWeb;

const getPushForegroundToastCloseLabel = () => {
  try {
    const locale = String(window.varGlobal && window.varGlobal.locale ? window.varGlobal.locale : '')
      .trim()
      .toLowerCase();
    return locale.startsWith('en') ? 'Dismiss' : 'Cerrar';
  } catch (_err) {
    return 'Dismiss';
  }
};

const readPushForegroundText = (value) => {
  if (!value || typeof value !== 'object') return { title: '', text: '' };
  const raw = value;
  const data =
    raw.data && typeof raw.data === 'object'
      ? raw.data
      : raw.notification && typeof raw.notification === 'object'
        ? raw.notification.data && typeof raw.notification.data === 'object'
          ? raw.notification.data
          : raw.notification
        : {};
  const title = String(
    raw.title || (raw.notification && raw.notification.title) || data.title || data.alert_title || ''
  ).trim();
  const text = String(
    raw.body ||
      raw.text ||
      raw.subtitle ||
      (raw.notification && raw.notification.body) ||
      (raw.notification && raw.notification.text) ||
      data.body ||
      data.text ||
      data.message ||
      data.alert_body ||
      ''
  ).trim();
  return { title, text };
};

const formatPushForegroundToastMessage = (notification) => {
  const payload = readPushForegroundText(notification);
  const title = String(payload && payload.title ? payload.title : '').trim();
  const text = String(payload && payload.text ? payload.text : '').trim();
  if (title && text) return `${title}\n${text}`;
  if (title) return title;
  if (text) return text;
  return 'New notification';
};

const presentPlainForegroundToast = (message, closeText, onAction) => {
  try {
    if (typeof document === 'undefined' || !document.body) return false;
    const existing = document.getElementById('push-foreground-toast-fallback');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    const toast = document.createElement('div');
    toast.id = 'push-foreground-toast-fallback';
    toast.style.cssText = [
      'position:fixed',
      'left:16px',
      'right:16px',
      'top:16px',
      'z-index:2147483647',
      'display:flex',
      'align-items:flex-start',
      'justify-content:space-between',
      'gap:12px',
      'padding:14px 16px',
      'border-radius:16px',
      'background:rgba(18,28,54,0.96)',
      'color:#fff',
      'box-shadow:0 16px 40px rgba(0,0,0,0.22)',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      'font-size:15px',
      'line-height:1.35',
      'white-space:pre-wrap'
    ].join(';');

    const textEl = document.createElement('div');
    textEl.style.cssText = 'flex:1 1 auto; min-width:0;';
    textEl.textContent = String(message || '').trim() || 'New notification';

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = closeText || 'Cerrar';
    button.style.cssText = [
      'flex:0 0 auto',
      'border:0',
      'border-radius:999px',
      'padding:8px 12px',
      'background:#5f73ff',
      'color:#fff',
      'font-weight:700',
      'font-size:13px',
      'line-height:1',
      'cursor:pointer'
    ].join(';');

    const dismiss = () => {
      if (toast && toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    };

    button.addEventListener('click', dismiss);
    toast.appendChild(textEl);
    if (typeof onAction === 'function') {
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.textContent = getPushForegroundToastOpenLabel();
      openButton.style.cssText = button.style.cssText;
      openButton.addEventListener('click', () => {
        dismiss();
        onAction();
      });
      toast.appendChild(openButton);
    }
    toast.appendChild(button);
    document.body.appendChild(toast);
    return true;
  } catch (err) {
    console.error('>#C04#> presentPlainForegroundToast error:', err);
    return false;
  }
};

function getPushForegroundToastOpenLabel() {
  const locale = String(window.getActiveLocale?.() || window.getAppLocale?.() || window.varGlobal?.locale || 'en')
    .toLowerCase();
  return locale.startsWith('es') ? 'Abrir' : 'Open';
}

function dispatchPushNotificationDestination(notification, source) {
  const data = notification && notification.data && typeof notification.data === 'object'
    ? notification.data
    : {};
  if (!data.speakapp_destination) return false;
  window.__pendingPushDestination = data.speakapp_destination;
  window.dispatchEvent(new CustomEvent('app:push-open', {
    detail: { data, source: String(source || 'push') }
  }));
  return true;
}

function showPushForegroundToast(notification) {
  try {
    const message = formatPushForegroundToastMessage(notification);
    const closeText = getPushForegroundToastCloseLabel();
    const data = notification && notification.data && typeof notification.data === 'object'
      ? notification.data
      : {};
    const onAction = data.speakapp_destination
      ? () => dispatchPushNotificationDestination(notification, 'foreground-toast')
      : null;
    if (typeof window.presentAppToast === 'function' && typeof customElements !== 'undefined' && customElements.get('ion-toast')) {
      window.presentAppToast(message, {
        autoDismiss: false,
        closeText,
        ...(onAction ? { actionText: getPushForegroundToastOpenLabel(), onAction } : {})
      });
      return;
    }
    if (!presentPlainForegroundToast(message, closeText, onAction) && typeof window.alert === 'function') {
      window.alert(message);
    }
  } catch (err) {
    console.error('>#C04#> showPushForegroundToast error:', err);
  }
}



async function PushNotificationsInit()
{
  console.log(">#C04#> PushNotificationsInit.")

  const Push = Capacitor.Plugins.PushNotifications;
  setupPushForegroundBellUnlock();

  // Nos aseguramos de no registrar varias veces
  if (window.__pushListenersRegistered) {
    console.log(">#C04#> PushNotificationsInit: Los listeners ya estaban registrados.");
  } else {
    window.__pushListenersRegistered = true;

    Push.addListener('registration', function(token) {
      logFullObject(">#C04#> PushNotifications: registration. token:",token);
      const platform =
        window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
          ? window.Capacitor.getPlatform()
          : 'unknown';
      const guessedType = platform === 'android'
        ? 'fcm'
        : isLikelyApnsToken(token && token.value)
          ? 'apns'
          : isLikelyFcmToken(token && token.value)
            ? 'fcm'
            : 'registration';
      syncRuntimePushTokenState({
        token: token && token.value,
        token_type: guessedType,
        platform,
        source: 'registration'
      });
      Rlog(">#C04#> PushNotifications: registration. token:" + JSON.stringify(token));

      // Registrarlo en el backend
      if (window.pushTokenReceived) {
        console.log("|||||||||||||||| window.pushTokenReceived(token.value) ||||||||||||||||");
        window.pushTokenReceived({
          token: token.value,
          source: 'registration',
          type: guessedType,
          platform,
          apns_environment: platform === 'ios' && guessedType === 'apns'
            ? pickFirstString(window.__APNsEnvironment, window.__apnsEnvironment)
            : ''
        });
      }

    });

    Push.addListener('registrationError', function(err) {
      logFullObject(">#C04#> PushNotifications: registrationError. err:",err)
    });

    Push.addListener('pushNotificationReceived', function(notification) {
      logFullObject(">#C04#> PushNotifications: pushNotificationReceived. notification:",notification)
      Rlog()
      Rlog(">#C04#> pushNotificationReceived: notification:" + JSON.stringify(notification))
      showPushForegroundToast(notification)
    });

    Push.addListener('pushNotificationActionPerformed', function(action) {
      logFullObject(">#C04#> PushNotifications: pushNotificationActionPerformed. action:",action)
      Rlog()
      Rlog(">#C04#> pushNotificationActionPerformed: action:" + JSON.stringify(action))
      // Dismissals and custom/background actions are not app opens.
      if (action?.actionId !== 'tap') return;
      const notification = action && action.notification ? action.notification : action;
      const platform = window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
        ? window.Capacitor.getPlatform()
        : 'unknown';
      // Prefer FCM's transport ID; on direct APNs pushes Capacitor's request ID
      // is the stable fallback. Never identify a message by its title/campaign.
      const messageId = [notification?.data?.['google.message_id'],
        notification?.data?.['gcm.message_id'], notification?.id]
        .find(value => typeof value === 'string' && value.trim() && value.trim().length <= 100)?.trim();
      if (messageId) {
        // Operational, memory-only protection also covers callbacks retained
        // before Analytics/consent is ready. Persistent protection is gated by
        // consent in analytics.js.
        const handled = window.__handledPushOpenIds = window.__handledPushOpenIds || new Map();
        const key = `${platform}:${messageId}`;
        if (handled.has(key)) return;
        handled.set(key, true);
        if (handled.size > 256) handled.delete(handled.keys().next().value);
      }
      // Same custom data key for Firebase Console and admin sends (FCM/APNs).
      const campaignName = typeof notification?.data?.campaign_name === 'string'
        ? notification.data.campaign_name.trim().slice(0, 100)
        : '';
      const analyticsParams = {
        source: 'fcm_tap',
        platform,
        action_id: 'tap',
        message_id: messageId,
        ...(campaignName ? { campaign_name: campaignName } : {})
      };
      // Keep navigation working for legacy payloads without a usable ID, but
      // do not record an opening we cannot identify/deduplicate.
      if (messageId && typeof window.trackAnalyticsEvent === 'function') {
        window.trackAnalyticsEvent('push_notification_open', analyticsParams);
      } else if (messageId) {
        // The retained native callback may arrive before app.js imports Analytics.
        const pending = window.__pendingPushAnalytics = window.__pendingPushAnalytics || [];
        if (pending.length >= 50) pending.shift();
        pending.push({ name: 'push_notification_open', params: analyticsParams, at: Date.now() });
      }
      dispatchPushNotificationDestination(notification, 'notification-action');
      queuePushInboxNotification(notification, 'pushNotificationActionPerformed')
    });

    console.log(">#C04#> PushNotificationsInit: Listeners de PushNotifications registrados correctamente.");

    // Implementados en AppDelegate.swift

    window.addEventListener('apnsToken', function(e) {
      console.log('>#C04#> apnsToken: 📲 Token APNs obtenido desde nativo:', e.detail.token);
      window.__APNsEnvironment = pickFirstString(e && e.detail && e.detail.environment, e && e.detail && e.detail.apnsEnvironment);
      syncRuntimePushTokenState({
        token: e && e.detail && e.detail.token,
        token_type: 'apns',
        platform: 'ios',
        source: 'apns',
        apns_environment: pickFirstString(window.__APNsEnvironment)
      });
      // Registrarlo en el backend
      if (window.pushTokenReceived) {
        console.log("|||||||||||||||| window.pushTokenReceived(e.detail.token) ||||||||||||||||");
        window.pushTokenReceived({
          token: e.detail.token,
          source: 'apns',
          type: 'apns',
          platform: 'ios',
          apns_environment: pickFirstString(window.__APNsEnvironment)
        });
      }
    });

    window.addEventListener('fcmToken', function(e) {
      console.log('>#C04#> fcmToken: 📲 Token fcm obtenido desde nativo:', e.detail.token);
      syncRuntimePushTokenState({
        token: e && e.detail && e.detail.token,
        token_type: 'fcm',
        platform:
          window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
            ? window.Capacitor.getPlatform()
            : 'unknown',
        source: 'fcm',
        apns_environment: pickFirstString(window.__APNsEnvironment, e && e.detail && e.detail.apnsEnvironment)
      });
      if (window.pushTokenReceived) {
        window.pushTokenReceived({
          token: e.detail.token,
          source: 'fcm',
          type: 'fcm',
          platform:
            window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
              ? window.Capacitor.getPlatform()
              : 'unknown',
          apns_environment: pickFirstString(window.__APNsEnvironment, e && e.detail && e.detail.apnsEnvironment)
        });
      }
    });

    window.addEventListener('pushNotificationTap', function(e) {
      console.log('>#C04#> pushNotificationTap: 📥 Notificación recibida al abrir (nativo):', JSON.stringify(e.detail));
      queuePushInboxNotification(e && e.detail ? e.detail : null, 'pushNotificationTap')
    });

    console.log(">#C04#> PushNotificationsInit: Listeners apnsToken, fcmToken y pushNotificationTap registrados correctamente.");
  }
  // Permiso (obligatorio en Android 13+)
  if (Push && typeof Push.requestPermissions === 'function') {
    console.log(">#C04#> PushNotificationsInit: requestPermissions().");
    Promise.resolve()
      .then(() => Push.requestPermissions())
      .then(function(result) {
        if (result && result.receive === 'granted') {
          console.log('>#C04#> PushNotifications: requestPermissions(): Permiso concedido.');
          if (typeof Push.register === 'function') {
            Push.register();
          }
        } else {
          console.log('>#C04#> PushNotifications: requestPermissions(): Permiso denegado.');
        }
      })
      .catch(function(err) {
        console.log('>#C04#> PushNotifications: requestPermissions() error:', err);
      });
  } else {
    console.log('>#C04#> PushNotificationsInit: requestPermissions() no disponible.');
  }
}

function ensurePushNotificationsInit(retryCount = 0) {
  try {
    const pushPlugin =
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.PushNotifications
        ? window.Capacitor.Plugins.PushNotifications
        : null;
    if (pushPlugin) {
      PushNotificationsInit();
      return;
    }
    if (retryCount < 8) {
      setTimeout(() => ensurePushNotificationsInit(retryCount + 1), 250);
    } else {
      console.log('>#C04#> ensurePushNotificationsInit: PushNotifications no disponible tras reintentos.');
    }
  } catch (err) {
    console.warn('>#C04#> ensurePushNotificationsInit error:', err);
  }
}

function bootstrapPushNotifications() {
  try {
    const pushPlugin =
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.PushNotifications
        ? window.Capacitor.Plugins.PushNotifications
        : null;
    if (!pushPlugin) {
      console.log('>#C04#> PushNotifications bootstrap: plugin no disponible.');
      return;
    }
    ensurePushNotificationsInit();
  } catch (err) {
    console.warn('>#C04#> bootstrapPushNotifications error:', err);
  }
}

if (document && document.readyState && document.readyState !== 'loading') {
  bootstrapPushNotifications();
} else {
  document.addEventListener('DOMContentLoaded', bootstrapPushNotifications, { once: true });
}

document.addEventListener('deviceready', bootstrapPushNotifications);

window.requestBadgeReset = function(reason) {
  try {
    if (window.__badgeResetTimer) {
      clearTimeout(window.__badgeResetTimer);
    }
    window.__badgeResetTimer = setTimeout(function() {
      try {
        if (typeof window.resetBadgeCount === 'function') {
          console.log(`>#C00.05#> requestBadgeReset(${reason || 'unknown'})`);
          window.resetBadgeCount();
        }
      } catch (err) {
        console.warn('>#C00.05#> requestBadgeReset error:', err);
      }
    }, 80);
  } catch (err) {
    console.warn('>#C00.05#> requestBadgeReset scheduling error:', err);
  }
};

async function enviarPush(type,delay = 0) {
  console.log(">#C04#> enviarPush.")
  const destination = 'cursoingles';
  const runtimePushTokens =
    window.r34lp0w3r && window.r34lp0w3r.pushTokens && typeof window.r34lp0w3r.pushTokens === 'object'
      ? window.r34lp0w3r.pushTokens
      : window.r34lp0w3r && window.r34lp0w3r.pushTokens && typeof window.r34lp0w3r.pushTokens === 'object'
        ? window.r34lp0w3r.pushTokens
        : {};
  const token = (
    type == "apns"
      ? (window.__APNsToken || runtimePushTokens.apns)
      : (window.__fcmToken || runtimePushTokens.fcm)
  );
  console.log(">#C04#> enviarPush. type: " + type + " token: " + token + " delay: " + delay + " destination: " + destination);
  if (!token) {
    console.warn('>#C04#> enviarPush: no hay token disponible para', type);
    return { ok: false, type, error: 'token_unavailable' };
  }
  try {
    const response = await fetch('https://api.curso-ingles.com/send_push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type,
        token,
        delay,
        destination
      })
    });
    const data = await response.json();
    console.log(">#C04#> enviarPush: Respuesta del backend:", data);
    return { ...data, ok: response.ok && data?.ok !== false, type };
  } catch (err) {
    console.error(">#C04#> enviarPush: Error al llamar a /send_apns:", err);
    return { ok: false, type, error: err?.message || String(err) };
  }
}

async function enviarPushFCM10() { enviarPush("fcm",10); }
async function enviarPushAPNS10() { enviarPush("apns",10); }
async function enviarPushAuto10() {
  const platform = window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
    ? window.Capacitor.getPlatform()
    : 'unknown';
  const runtimePushTokens = window.r34lp0w3r?.pushTokens || {};
  const types = platform === 'ios' ? ['fcm', 'apns'] : ['fcm'];
  let lastResult = { ok: false, error: 'push_token_unavailable' };
  for (const type of types) {
    const token = type === 'fcm'
      ? (window.__fcmToken || runtimePushTokens.fcm)
      : (window.__APNsToken || runtimePushTokens.apns);
    if (!token) continue;
    lastResult = await enviarPush(type, 10);
    if (lastResult?.ok) return lastResult;
    console.warn('>#C04#> Fallback de push: fallo con', type, '; probando siguiente transporte.');
  }
  return lastResult;
}

/// -----------------------------------------------------------------------------------

// 'Acorta por abajo' el WebView.
async function resizeWebView(offset)
{
  console.log(`>#C00#> Capacitor.Plugins.P4w4Plugin.resizeWebView({ offset: ${offset} }.`);
  await Capacitor.Plugins.P4w4Plugin.resizeWebView({ offset: offset });
}

// 'Acorta por arriba' el WebView.
async function offsetTopWebView(offset)
{
  console.log(`>#C00#> Capacitor.Plugins.P4w4Plugin,offsetTopWebView({ offset: ${offset} }.`);
  await Capacitor.Plugins.P4w4Plugin.offsetTopWebView({ offset: offset });
}


async function getStatusBarHeight()
{
  const info = await Capacitor.Plugins.P4w4Plugin.getStatusBarHeight();

  console.log(">>> typeof info:",typeof info)
  console.log(">>> info:",info)
  console.log(">>> Object.keys(info):",Object.keys(info))
  console.log(">>> typeof info.height:",typeof info.height)
  console.log(">>> info.height:",info.height)

}

async function escondeStatusBar()
{
  if ( !window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.P4w4Plugin )
    console.log("escondeStatusBar: Falta el plugin P4w4Plugin.");
  else
  {
    const info = await Capacitor.Plugins.P4w4Plugin.getStatusBarHeight();
    await Capacitor.Plugins.P4w4Plugin.offsetTopWebView({ offset: info.height });
  }
}

async function setStartupHtml(file)
{
  await Capacitor.Plugins.P4w4Plugin.setStartupHtml({file:file});
}

async function reloadWebView()
{
  await Capacitor.Plugins.P4w4Plugin.reloadWebView();
}

async function restartApp()
{
  await Capacitor.Plugins.P4w4Plugin.restartApp();
}

/// -----------------------------------------------------------------------------------

// Inicializa el sistema de compras dentro de la aplicación.
// Debe ser llamada DESPUÉS del evento 'deviceready'.
function InAppPurchasesInit() {
    console.log(">#C05# A> InAppPurchasesInit() - INICIO");

    if (window.__iapInitInProgress) {
      console.log(">#C05# A1> InAppPurchasesInit() - Inicializacion ya en curso. Se ignora llamada duplicada.");
      return;
    }

    if (window.__iapInitDone) {
      console.log(">#C05# A2> InAppPurchasesInit() - Ya inicializado. Se ignora llamada duplicada.");
      return;
    }

    window.__iapInitInProgress = true;
    try {

    // Crear una referencia local a la tienda.
    const store = window.CdvPurchase.store;

    // Activar logs de depuración del propio plugin.
    store.verbosity = store.DEBUG;

    // 1. DEFINIR LOS PRODUCTOS
    // Lista de todos los productos que la app venderá.
    // Los 'id' deben coincidir EXACTAMENTE con los configurados en App Store Connect y Google Play.

    const applePlatform = CdvPurchase.Platform.APPLE_APPSTORE; // Esto se resolverá a "ios-appstore"
    const googlePlatform = CdvPurchase.Platform.GOOGLE_PLAY;

    console.log(">#C05# Plataforma para registrar productos:", applePlatform);
    console.log(">#C05# Plataforma para registrar productos:", googlePlatform);

    const PRODUCTS = [

      // iOS - testing
      { id: 'premium_month',                          type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'premium_anual',                          type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.testing.forever',        type: store.NON_CONSUMABLE,    platform: applePlatform },

      // iOS - cursoingles
      { id: 'subsyear0',                              type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.cursoingles.subsyear25', type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.cursoingles.subsyear50', type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.cursoingles.subsyear',   type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.cursoingles.subsmonth',  type: store.PAID_SUBSCRIPTION, platform: applePlatform },
      { id: 'com.sokinternet.cursoingles.forever',    type: store.NON_CONSUMABLE,    platform: applePlatform },

      // Android testing
      { id: 'premium_month',    type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_anual',    type: store.PAID_SUBSCRIPTION, platform: googlePlatform },

      // Android cursoingles
      { id: 'infinite_gas',     type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year0',    type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year25',   type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year50',   type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year',     type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year75_2', type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year50_2', type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year25_2', type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_year0_2',  type: store.PAID_SUBSCRIPTION, platform: googlePlatform },
      { id: 'premium_month',    type: store.PAID_SUBSCRIPTION, platform: googlePlatform },

      // Android testing + cursoingles
      { id: 'premium_forever',  type: store.NON_CONSUMABLE,    platform: googlePlatform },      

    ];

    // 2. CONFIGURAR LISTENERS 
    if (!window.__iapListenersBound) {
      console.log(">#C05# E> Registrando listeners...");
      store.when('product').updated(IAPPurchaseUpdated); // También lo lanza para receipts
      store.when('product').initiated(IAPPPurchaseInitiated); // Acaba de empezar el order()
      store.when('product').approved(IAPPurchaseApproved); // Compra aprobada (Ambas plataformas)

      store.when('product').verified(IAPPurchaseVerified); // Compra verificada (iOS): al llamar a verify() en IAPPurchaseApproved se llama a la función que se define en xxxxxx y cuando esa vuelve se lanza el verified.

      //store.when('product').cancelled(IAPPurchaseCancelled); // El usuario ha cancelado la compra
      store.ready(IAPStoreReady);
      store.error(IAPStoreError);
      window.__iapListenersBound = true;
      console.log(">#C05# F> Listeners registrados correctamente.");
    } else {
      console.log(">#C05# Fbis> Listeners ya registrados. Se reutilizan.");
    }

    store.validator = IAPPurchaseVerify;

    console.log(">#C05# FBis> CdvPurchase.Platform: " + JSON.stringify(CdvPurchase.Platform));

    // 3. REGISTRAR LOS PRODUCTOS EN LA TIENDA
    // Le decimos al plugin qué productos debe buscar en las tiendas de Apple/Google.
    if (!window.__iapProductsRegistered) {
      console.log(">#C05# G> Registrando productos en la tienda:",JSON.stringify(PRODUCTS));
      store.register(PRODUCTS);
      window.__iapProductsRegistered = true;
      console.log(">#C05# H> Comando de registro enviado.");
    } else {
      console.log(">#C05# Hbis> Productos ya registrados. Se omite register().");
    }


    // 4. INICIALIZAR LA TIENDA
    // Este comando inicia la comunicación con los servidores de la App Store / Google Play
    // para obtener la información de los productos registrados.
    // Disparará los listeners 'product.updated' que configuramos antes.
    if (!window.__iapStoreInitialized) {
      console.log(">#C05# I> Iniciando la comunicación con la tienda (store.initialize([platforms]))...");
      window.__iapStoreInitializeResult = store.initialize([applePlatform,googlePlatform]);
      window.__iapStoreInitialized = true;
    } else {
      console.log(">#C05# Ibis> Store ya inicializado. Se omite initialize().");
    }

    window.__iapInitDone = true;

    console.log(">#C05# J> InAppPurchasesInit() - FIN");
    } finally {
      window.__iapInitInProgress = false;
    }
}



function logLongString(label, str, chunkSize = 500) {
  const totalChunks = Math.ceil(str.length / chunkSize);
  for (let i = 0; i < totalChunks; i++) {
    const chunk = str.slice(i * chunkSize, (i + 1) * chunkSize);
    console.log(`${label} [${i + 1}/${totalChunks}]: ${chunk}`);
  }
}

const IOS_IAP_PRODUCT_IDS = new Set([
  'premium_month',
  'premium_anual',
  'com.sokinternet.testing.forever',
  'subsyear0',
  'com.sokinternet.cursoingles.subsyear25',
  'com.sokinternet.cursoingles.subsyear50',
  'com.sokinternet.cursoingles.subsyear',
  'com.sokinternet.cursoingles.subsmonth',
  'com.sokinternet.cursoingles.forever'
]);
const IOS_IAP_SUBSCRIPTION_PRODUCT_IDS = new Set([
  'premium_month',
  'premium_anual',
  'subsyear0',
  'com.sokinternet.cursoingles.subsyear25',
  'com.sokinternet.cursoingles.subsyear50',
  'com.sokinternet.cursoingles.subsyear',
  'com.sokinternet.cursoingles.subsmonth'
]);

const getCurrentIapUserId = () => {
  const fromUser =
    window.user && window.user.id !== undefined && window.user.id !== null
      ? String(window.user.id).trim()
      : '';
  const fromGlobal =
    window.user_id !== undefined && window.user_id !== null ? String(window.user_id).trim() : '';
  if (fromUser && fromGlobal && fromUser !== fromGlobal) {
    console.warn('>#V05# IAP userId mismatch; usando window.user.id', { fromUser, fromGlobal });
  }
  return fromUser || fromGlobal;
};

window.__iosIapVerifyInFlightAt = window.__iosIapVerifyInFlightAt || new Map();
window.__iosIapVerifySourceByKey = window.__iosIapVerifySourceByKey || new Map();
window.__iosIapExpectedProductByTransactionId = window.__iosIapExpectedProductByTransactionId || new Map();
const IOS_IAP_VERIFY_IN_FLIGHT_TTL_MS = 30 * 1000;

const normalizeIosIapTransactionId = (transactionId) => {
  const value = String(transactionId || '').trim();
  if (!value || value === 'appstore.application') {
    return '';
  }
  return value;
};

const getIosIapTransactionKey = (transaction, fallbackProductId) => {
  const productId =
    transaction && Array.isArray(transaction.products) && transaction.products[0] && transaction.products[0].id
      ? transaction.products[0].id
      : fallbackProductId || '';
  const transactionId = normalizeIosIapTransactionId(
    transaction && (transaction.transactionId || transaction.id)
      ? transaction.transactionId || transaction.id
      : ''
  );
  return [productId, transactionId].filter(Boolean).join('::');
};

const requestIosTransactionVerification = (transaction, source) => {
  if (!transaction || transaction.platform !== 'ios-appstore' || typeof transaction.verify !== 'function') return;
  const transactionId = normalizeIosIapTransactionId(
    transaction && (transaction.transactionId || transaction.id)
      ? transaction.transactionId || transaction.id
      : ''
  );
  const expectedProductId =
    transaction && Array.isArray(transaction.products) && transaction.products[0] && transaction.products[0].id
      ? transaction.products[0].id
      : '';
  const key = getIosIapTransactionKey(transaction);
  const inFlightAt = key ? window.__iosIapVerifyInFlightAt.get(key) : null;
  if (inFlightAt && Date.now() - inFlightAt < IOS_IAP_VERIFY_IN_FLIGHT_TTL_MS) {
    console.log('>#V05# requestIosTransactionVerification: Verificacion iOS ya en curso:', key);
    if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('ios-validation-skipped', transaction, {
        source: source,
        reason: 'validation_in_flight'
      });
    }
    return;
  }
  if (key) {
    window.__iosIapVerifyInFlightAt.set(key, Date.now());
    window.__iosIapVerifySourceByKey.set(key, source || 'receipt-updated');
  }
  if (transactionId && expectedProductId) {
    window.__iosIapExpectedProductByTransactionId.set(transactionId, expectedProductId);
  }
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('verify-requested', transaction, {
      source: source,
      platform: 'ios-appstore',
      productId: expectedProductId || undefined,
      transactionId: transactionId || undefined
    });
  }
  console.log('>#V05# requestIosTransactionVerification: Llamando a transaction.verify(). source:', source, 'key:', key);
  transaction.verify();
};

// Eso se asigna así: store.validator = IAPPurchaseVerify (sólo se lanzará en iOS)
// OJO: se lanza también para recibos antiguos al refrescar la store: Será un 'recibo general', y esos se tienen que ignorar.
IAPPurchaseVerify = async function(body, callback) {

  console.log(">#V05# IAPPurchaseVerify: receipt callback received");

  const receipt = body && body.transaction && body.transaction.appStoreReceipt;
  const incomingTransactionId =
    body && body.transaction && (body.transaction.transactionId || body.transaction.id)
      ? body.transaction.transactionId || body.transaction.id
      : '';
  const bodyProductId =
    body && Array.isArray(body.products) && body.products[0] && body.products[0].id
      ? body.products[0].id
      : undefined;
  const expectedProductId = incomingTransactionId
    ? window.__iosIapExpectedProductByTransactionId.get(incomingTransactionId)
    : undefined;
  const transactionProductId = body && body.transaction && Array.isArray(body.transaction.products) && body.transaction.products[0]
    ? body.transaction.products[0].id : undefined;
  let productId = expectedProductId || transactionProductId || bodyProductId;
  if (expectedProductId && bodyProductId && expectedProductId !== bodyProductId) {
    console.warn('>#V05# IAPPurchaseVerify: Corrigiendo productId iOS usando transactionId.', {
      transactionId: incomingTransactionId,
      expectedProductId,
      bodyProductId
    });
  }
  const verifyKey = getIosIapTransactionKey(body && body.transaction, productId);
  const source =
    (verifyKey && window.__iosIapVerifySourceByKey.get(verifyKey)) ||
    (isRestoreWindowOpen() ? 'restore' : 'approved');
  const normalizedIncomingId = normalizeIosIapTransactionId(incomingTransactionId);
  const verificationMode = source === 'restore' ? 'restore' : normalizedIncomingId ? 'purchase' : 'status';
  if (verificationMode === 'status' || (verificationMode === 'restore' && !normalizedIncomingId)) productId = undefined;
  const transactionType = body && body.transaction && body.transaction.type ? String(body.transaction.type) : '';
  const productType =
    body && Array.isArray(body.products) && body.products[0] && body.products[0].type
      ? String(body.products[0].type)
      : '';

  if (!receipt || (verificationMode === 'purchase' && !productId)) {
    console.log(">#V05# IAPPurchaseVerify: No hay receipt o productId. Se devuelve error.");
    callback({ ok: false, error: "Missing receipt or productId" });
    return;
  }

  if (verificationMode === 'purchase' && !IOS_IAP_PRODUCT_IDS.has(productId)) {
    console.log(
      ">#V05# IAPPurchaseVerify: Ignorando recibo iOS no-IAP.",
      JSON.stringify({ productId, transactionType, productType })
    );
    if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('ios-ignored', body && body.transaction ? body.transaction : body, {
        source: source,
        success: false,
        reason: 'unknown_ios_product',
        productId: productId
      });
    }
    callback({ ok: false, ignored: true, error: 'Ignored unknown iOS product' });
    return;
  }

  const userId = getCurrentIapUserId();
  if (!userId) {
    console.log(">#V05# IAPPurchaseVerify: No hay usuario activo. No se envia al backend.");
    if (source === 'restore') {
      notifyIapLoginRequired({ source });
    }
    callback({ ok: false, error: "Missing active user" });
    return;
  }

  console.log(">#V05# IAPPurchaseVerify: productID: " + productId + " Envío al backend.");

  try {
    const url = ( window.env === 'PRO' ? window.apiPRO : window.apiDEV ) + '/iap/verify-ios';
    const normalizedProducts = Array.isArray(body && body.products)
      ? body.products.filter((item) => item && item.id === productId)
      : [];
    const payloadProducts =
      normalizedProducts.length > 0
        ? normalizedProducts
        : body && Array.isArray(body.products) && body.products.length > 0
        ? [{ ...body.products[0], id: productId }]
        : [{ id: productId }];
    const payload = {
      ...body,
      verificationMode,
      products: productId ? payloadProducts : [],
      transaction: {
        ...(body && body.transaction ? body.transaction : {}),
        products: productId ? [{ id: productId }] : [],
        productId: productId,
        product_id: productId
      },
      userId: userId
    };
    const eventItem = body && body.transaction ? body.transaction : body;

    const res = await fetch( url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const response = await res.json();
    if (verificationMode === 'status') {
      // A valid application receipt is not a purchase or an entitlement grant.
      if (verifyKey) {
        window.__iosIapVerifySourceByKey.delete(verifyKey);
        window.__iosIapVerifyInFlightAt.delete(verifyKey);
      }
      if (incomingTransactionId) window.__iosIapExpectedProductByTransactionId.delete(incomingTransactionId);
      callback(response);
      return;
    }
    const transaction = response && response.data && response.data.transaction ? response.data.transaction : {};
    const responseProductId = transaction && transaction.productId ? String(transaction.productId) : '';
    const resolvedProductId = responseProductId || productId || '';
    const canonicalOriginalTransactionId = normalizeIosIapTransactionId(transaction && transaction.originalTransactionId);
    const canonicalTransactionId = normalizeIosIapTransactionId(transaction && (transaction.transactionId || transaction.id));
    const canonicalResponseId = normalizeIosIapTransactionId(response && response.data && response.data.id);
    const isSubscription =
      /subscription/i.test(productType) ||
      IOS_IAP_SUBSCRIPTION_PRODUCT_IDS.has(resolvedProductId) ||
      (transaction && transaction.expiresDateMs !== undefined && transaction.expiresDateMs !== null);
    const FOREVER_TS = new Date('2099-12-31T23:59:59Z').getTime();
    const expiresMs =
      transaction && transaction.expiresDateMs !== undefined && transaction.expiresDateMs !== null
        ? parseInt(transaction.expiresDateMs, 10)
        : undefined;

    let result;

    if (response.ok) {
      console.log( '>#V05# IAPPurchaseVerify: Compra validada correctamente: response.ok:', response.ok );
      console.log( '>#V05# IAPPurchaseVerify: Compra validada correctamente: response.data.id:', response.data.id );

      Object.keys(transaction).forEach((k) => {
        if (k === "appStoreReceipt" && typeof transaction[k] === 'string') {
          console.log( '>#V05# IAPPurchaseVerify: transaction.' + k + ':', transaction[k].substring(0, 20) + "..." );
        } else {
          console.log( '>#V05# IAPPurchaseVerify: transaction.' + k + ':', transaction[k] );
        }
      });

      if (isSubscription && expiresMs) {
        result = {
          register_ok: true,
          purchase_id: canonicalOriginalTransactionId || canonicalTransactionId || canonicalResponseId || resolvedProductId,
          purchase_expires: expiresMs,
          purchase_expires_human: new Date(expiresMs).toISOString()
        };
      } else if (!isSubscription && response.data && response.data.id) {
        result = {
          register_ok: true,
          purchase_id: canonicalOriginalTransactionId || canonicalTransactionId || canonicalResponseId || productId,
          purchase_expires: FOREVER_TS,
          purchase_expires_human: new Date(FOREVER_TS).toISOString()
        };
      } else {
        console.log('>#V05# IAPPurchaseVerify: Respuesta iOS OK sin entitlement usable. No se concede premium.');
        result = {
          register_ok: false,
          error: 'Missing iOS entitlement data'
        };
      }
    } else {
      console.log( '>#V05# IAPPurchaseVerify: Compra NO validada correctamente: ' + JSON.stringify( response.error ) );
      const errorExpiryMs =
        response &&
        response.error &&
        (response.error.expiryTimeMillis !== undefined || response.error.expiresDateMs !== undefined)
          ? parseInt(response.error.expiryTimeMillis || response.error.expiresDateMs, 10)
          : null;
      result = {
        register_ok: false,
        error: response.error || 'iOS backend validation failed'
      };
      const errorPurchaseId = response && response.error && (
        response.error.purchaseId ||
        response.error.purchase_id ||
        response.error.originalTransactionId ||
        response.error.transactionId
      );
      if (errorPurchaseId) result.purchase_id = errorPurchaseId;
      if (Number.isFinite(errorExpiryMs) && errorExpiryMs > 0) {
        result.purchase_id =
          errorPurchaseId ||
          (response.error && response.error.raw && response.error.raw.original_transaction_id) ||
          productId;
        result.purchase_expires = errorExpiryMs;
        result.purchase_expires_human = new Date(errorExpiryMs).toISOString();
      }
      if (!result.purchase_id) {
        result.purchase_id =
          canonicalOriginalTransactionId ||
          canonicalTransactionId ||
          canonicalResponseId ||
          resolvedProductId ||
          productId;
      }
    }

    result.source = source;
    notifyIapOwnershipConflict(result, { source });

    if (result && (result.register_ok || result.purchase_expires) && window._trigger_gotPremium) {
      console.log( '>#V05# IAPPurchaseVerify: Informando a la App ( window._trigger_gotPremium( result ) ).' );
      window._trigger_gotPremium( result );
    } else if (result && result.register_ok) {
      console.log( "|||||||||||||||| NO se encontró window._trigger_gotPremium ||||||||||||||||" );
    } else {
      console.log( '>#V05# IAPPurchaseVerify: No se informa premium porque no hay entitlement usable.' );
    }

    if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('ios-validated', eventItem, {
        source: source,
        success: Boolean(result && result.register_ok),
        error: result && result.error ? result.error : undefined,
        productId: productId,
        transactionId:
          body && body.transaction && (body.transaction.transactionId || body.transaction.id)
            ? body.transaction.transactionId || body.transaction.id
            : undefined,
        purchase_id: result && result.purchase_id ? result.purchase_id : undefined,
        purchase_expires: result && result.purchase_expires ? result.purchase_expires : undefined
      });
      if (source === 'restore') {
        window.emitIapStoreEvent('restore-result', eventItem, {
          success: Boolean(result && result.register_ok),
          productId: productId,
          transactionId:
            body && body.transaction && (body.transaction.transactionId || body.transaction.id)
              ? body.transaction.transactionId || body.transaction.id
              : undefined,
          purchase_id: result && result.purchase_id ? result.purchase_id : undefined,
          purchase_expires: result && result.purchase_expires ? result.purchase_expires : undefined
        });
        window.__iapRestoreRequestedAt = 0;
      }
    }

    callback(response);
    if (verifyKey) {
      window.__iosIapVerifySourceByKey.delete(verifyKey);
      window.__iosIapVerifyInFlightAt.delete(verifyKey);
    }
    if (incomingTransactionId) {
      window.__iosIapExpectedProductByTransactionId.delete(incomingTransactionId);
    }
  } catch (err) {
    console.log( '>#V05# IAPPurchaseVerify: Error verificando recibo.' );
    console.log( '>#V05# IAPPurchaseVerify: - message:', err.message );
    console.log( '>#V05# IAPPurchaseVerify: - stack:', err.stack );
    console.log( '>#V05# IAPPurchaseVerify: - name:', err.name );
    console.log( '>#V05# IAPPurchaseVerify: - full error:', err );
    if (source === 'restore') {
      window.__iapRestoreRequestedAt = 0;
    }
    if (verifyKey) {
      window.__iosIapVerifySourceByKey.delete(verifyKey);
      window.__iosIapVerifyInFlightAt.delete(verifyKey);
    }
    if (incomingTransactionId) {
      window.__iosIapExpectedProductByTransactionId.delete(incomingTransactionId);
    }
    callback({ ok: false, error: err.message });
  }
};

IAPPurchaseVerified = async function(item) {

  console.log(">#V05# LISTENER IAPPurchaseVerified: item:",JSON.stringify(item));
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('verified', item, {
      status: 'verified',
      transactionId: item && item.transactionId ? item.transactionId : undefined
    });
  }

  console.log(">#V05# LISTENER IAPPurchaseVerified: Llamando a item.finish().");
  item.finish()

}



// Listeners de IAP ------------------------------------------

window.emitIapStoreEvent = function(type, item, extra) {
  try {
    const extraProductId =
      extra && typeof extra === 'object' && extra.productId ? String(extra.productId) : undefined;
    const extraTransactionId =
      extra && typeof extra === 'object' && extra.transactionId ? String(extra.transactionId) : undefined;
    const detail = {
      type: String(type || '').trim() || 'unknown',
      at: new Date().toISOString(),
      platform:
        item && typeof item === 'object' && item.platform ? item.platform : undefined,
      className:
        item && typeof item === 'object' && item.className ? item.className : undefined,
      productId:
        extraProductId ||
        (item &&
        typeof item === 'object' &&
        Array.isArray(item.products) &&
        item.products[0] &&
        item.products[0].id
          ? item.products[0].id
          : item && item.id
          ? item.id
          : undefined),
      transactionId:
        extraTransactionId ||
        (item && typeof item === 'object' && item.transactionId ? item.transactionId : undefined),
      state: item && typeof item === 'object' && item.state ? item.state : undefined,
      message:
        item && typeof item === 'object' && item.message ? item.message : undefined,
      extra: extra && typeof extra === 'object' ? extra : {}
    };
    window.__lastIapStoreEvent = detail;
    window.dispatchEvent(new CustomEvent('app:iap-store-event', { detail }));
  } catch (err) {
    console.error('[iap] error emitiendo app:iap-store-event', err);
  }
};

window.__iapRestoreRequestedAt = 0;

function isRestoreWindowOpen() {
  return Boolean(window.__iapRestoreRequestedAt) && (Date.now() - window.__iapRestoreRequestedAt) < 60000;
}

window.__androidIapValidationCache = window.__androidIapValidationCache || new Map();
window.__androidIapValidationPending = window.__androidIapValidationPending || new Map();
const ANDROID_IAP_VALIDATION_CACHE_KEY = 'appv5:android-iap-validation-cache';
const ANDROID_IAP_VALIDATION_CACHE_TTL_MS = 5 * 60 * 1000;

const getAndroidIapValidationKey = (item) => {
  const nativePurchase = item && item.nativePurchase ? item.nativePurchase : {};
  const token = nativePurchase.purchaseToken || (item && item.purchaseId) || '';
  const transactionId = (item && item.transactionId) || nativePurchase.orderId || '';
  const userId = getCurrentIapUserId() || '';
  const productId =
    item && Array.isArray(item.products) && item.products[0] && item.products[0].id
      ? item.products[0].id
      : nativePurchase.productId || '';
  return [userId, productId, transactionId, token].filter(Boolean).join('::');
};

const readStoredAndroidIapValidationCache = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(ANDROID_IAP_VALIDATION_CACHE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_err) {
    return {};
  }
};

const writeStoredAndroidIapValidationCache = (cache) => {
  try {
    localStorage.setItem(ANDROID_IAP_VALIDATION_CACHE_KEY, JSON.stringify(cache || {}));
  } catch (_err) {
    // no-op
  }
};

const rememberAndroidIapValidation = (key, result) => {
  if (!key) return;
  const entry = {
    at: Date.now(),
    result
  };
  window.__androidIapValidationCache.set(key, entry);
  const stored = readStoredAndroidIapValidationCache();
  stored[key] = entry;
  writeStoredAndroidIapValidationCache(stored);
};

const readRecentAndroidIapValidation = (key) => {
  if (!key) return null;
  let entry = window.__androidIapValidationCache.get(key);
  if (!entry) {
    const stored = readStoredAndroidIapValidationCache();
    entry = stored[key] || null;
    if (entry) {
      window.__androidIapValidationCache.set(key, entry);
    }
  }
  if (!entry) return null;
  if (Date.now() - entry.at > ANDROID_IAP_VALIDATION_CACHE_TTL_MS) {
    window.__androidIapValidationCache.delete(key);
    const stored = readStoredAndroidIapValidationCache();
    delete stored[key];
    writeStoredAndroidIapValidationCache(stored);
    return null;
  }
  return entry.result || null;
};

const IAP_OWNERSHIP_CONFLICT_ACK_KEY = 'appv5:iap-ownership-conflict-ack';

function hasIapOwnershipConflictAck() {
  try {
    return localStorage.getItem(IAP_OWNERSHIP_CONFLICT_ACK_KEY) === '1';
  } catch (_err) {
    return false;
  }
}

function setIapOwnershipConflictAck() {
  try {
    localStorage.setItem(IAP_OWNERSHIP_CONFLICT_ACK_KEY, '1');
  } catch (_err) {
    // no-op
  }
}

function clearIapOwnershipConflictAck() {
  try {
    localStorage.removeItem(IAP_OWNERSHIP_CONFLICT_ACK_KEY);
  } catch (_err) {
    // no-op
  }
}

const notifyIapOwnershipConflict = (result, options = {}) => {
  if (!result || typeof window === 'undefined') return;
  if (typeof window.isIapOwnershipConflict !== 'function') return;
  if (!window.isIapOwnershipConflict(result.error)) return;
  const conflict = result.error && typeof result.error === 'object' ? result.error : {};
  window.__lastIapOwnershipConflict = {
    at: new Date().toISOString(),
    source: options && options.source ? options.source : 'iap',
    error: result.error,
    productId: conflict.productId || conflict.product_id || undefined,
    transactionId: conflict.transactionId || conflict.transaction_id || undefined,
    purchaseId: conflict.purchaseId || conflict.purchase_id || undefined,
    purchaseExpires: conflict.expiryTimeMillis || conflict.expiresDateMs || undefined
  };
  if (hasIapOwnershipConflictAck()) return;

  const activeLocaleRaw =
    (window.r34lp0w3r && window.r34lp0w3r.locale) ||
    (window.varGlobal && window.varGlobal.locale) ||
    'es';
  const activeLocale = String(activeLocaleRaw || '').trim().toLowerCase();
  const isEnglish = activeLocale.startsWith('en');
  const purchaseId = result.purchase_id ? String(result.purchase_id) : '';
  const ownedProducts = result.error && Array.isArray(result.error.ownedProducts)
    ? result.error.ownedProducts
    : [];
  const productLabels = {
    'com.sokinternet.cursoingles.subsmonth': isEnglish ? 'monthly' : 'mensual',
    'com.sokinternet.cursoingles.subsyear': isEnglish ? 'annual' : 'anual',
    'com.sokinternet.cursoingles.forever': isEnglish ? 'lifetime' : 'vitalicia'
  };
  const ownedProductsText = ownedProducts
    .map((productId) => productLabels[productId] || productId)
    .join(isEnglish ? ', ' : ', ');
  const message = isEnglish
    ? (ownedProductsText
        ? `This Apple account already has these purchases: ${ownedProductsText}. They are linked to another account.`
        : purchaseId
        ? `This subscription is already linked to another account. ID: ${purchaseId}.`
        : 'This subscription is already linked to another account.')
    : (ownedProductsText
        ? `Esta cuenta de Apple ya tiene estas compras: ${ownedProductsText}. Están vinculadas a otra cuenta.`
        : purchaseId
        ? `Esta suscripción ya está vinculada a otra cuenta. ID: ${purchaseId}.`
        : 'Esta suscripción ya está vinculada a otra cuenta.');

  if (typeof document !== 'undefined' && document.body && typeof customElements !== 'undefined' && customElements.get('ion-toast')) {
    try {
      const toast = document.createElement('ion-toast');
      toast.message = message;
      toast.duration = 0;
      toast.position = 'top';
      toast.buttons = [{ text: 'OK', role: 'cancel' }];
      document.body.appendChild(toast);
      toast.present().catch(() => {});
      toast.addEventListener(
        'didDismiss',
        () => {
          setIapOwnershipConflictAck();
          toast.remove();
        },
        { once: true }
      );
    } catch (_err) {
      if (typeof window.presentAppToast === 'function') {
        window.presentAppToast(message, { duration: 0, closeText: 'OK' });
      } else if (typeof window.alert === 'function') {
        window.alert(message);
      }
    }
  } else if (typeof window.presentAppToast === 'function') {
    window.presentAppToast(message, { duration: 0, closeText: 'OK' });
    setIapOwnershipConflictAck();
  } else if (typeof window.alert === 'function') {
    window.alert(message);
    setIapOwnershipConflictAck();
  }

  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('ownership-conflict', null, {
      source: options && options.source ? options.source : 'iap',
      productId: conflict.productId || conflict.product_id || undefined,
      transactionId: conflict.transactionId || conflict.transaction_id || undefined,
      purchase_id: purchaseId || undefined,
      error: result.error
    });
  }
};

const notifyIapLoginRequired = (options = {}) => {
  if (typeof window === 'undefined') return;
  const message = 'Inicia sesión para restaurar o vincular compras a esta cuenta.';

  if (typeof window.presentAppToast === 'function') {
    window.presentAppToast(message, { duration: 4200 });
  }

  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('iap-login-required', null, {
      source: options && options.source ? options.source : 'iap',
      error: 'Missing active user'
    });
  }
};

async function validateAndroidPurchaseWithBackend(item, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const source = opts.source || 'unknown';
  const finishAfterSuccess = opts.finishAfterSuccess !== false;

  if (!item || item.platform !== 'android-playstore') {
    throw new Error('Android purchase expected');
  }

  const nativePurchase = item.nativePurchase || {};
  const packageName = nativePurchase.packageName;
  const transactionId = item.transactionId || nativePurchase.orderId;
  const productId =
    item &&
    Array.isArray(item.products) &&
    item.products[0] &&
    item.products[0].id
      ? item.products[0].id
      : nativePurchase.productId;
  const token = nativePurchase.purchaseToken;
  const userId = getCurrentIapUserId();
  const validationKey = getAndroidIapValidationKey(item);

  if (!packageName || !transactionId || !productId || !token) {
    throw new Error(
      'Missing Android purchase data: ' +
        JSON.stringify({ packageName, transactionId, productId, token: Boolean(token) })
    );
  }
  if (!userId) {
    notifyIapLoginRequired({ source });
    throw new Error('Missing active user for Android purchase validation');
  }

  let isSubscription = true;
  try {
    const st = window.CdvPurchase && window.CdvPurchase.store;
    const prod = st && st.get && st.get(productId);
    if (prod && prod.type) {
      isSubscription = /subscription/i.test(prod.type);
    }
  } catch (e) {
    // Mantener compatibilidad: suscripción por defecto.
  }

  const url = (window.env === 'PRO' ? window.apiPRO : window.apiDEV) + '/iap/verify';

  const recentResult = readRecentAndroidIapValidation(validationKey);
  if (recentResult) {
    console.log('>#V05# validateAndroidPurchaseWithBackend: Validacion Android duplicada ignorada:', validationKey);
    if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('android-validation-skipped', item, {
        source: source,
        success: Boolean(recentResult.register_ok),
        reason: 'recently_validated',
        purchase_id: recentResult.purchase_id,
        purchase_expires: recentResult.purchase_expires
      });
    }
    return recentResult;
  }

  const pendingValidation = validationKey
    ? window.__androidIapValidationPending.get(validationKey)
    : null;
  if (pendingValidation) {
    console.log('>#V05# validateAndroidPurchaseWithBackend: Validacion Android ya en curso:', validationKey);
    if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('android-validation-skipped', item, {
        source: source,
        success: true,
        reason: 'validation_in_flight'
      });
    }
    return pendingValidation;
  }

  console.log(
    '>#V05# validateAndroidPurchaseWithBackend:',
    'source:',
    source,
    'userId:',
    userId,
    'packageName:',
    packageName,
    'transactionId:',
    transactionId,
    'productId:',
    productId,
    'token:',
    token
  );

  const validationPromise = (async () => {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: userId,
      packageName: packageName,
      transactionId: transactionId,
      productId: productId,
      purchaseToken: token,
      isSubscription: isSubscription,
      transaction: item
    })
  });
  const data = await response.json();
  let result;

  if (data.success) {
    const raw = (data.details && data.details.raw) || {};
    const FOREVER_TS = new Date('2099-12-31T23:59:59Z').getTime();

    if (isSubscription && raw.expiryTimeMillis) {
      result = {
        register_ok: data.details.status === 'VALID',
        purchase_id: raw.orderId || transactionId || productId,
        purchase_expires: parseInt(raw.expiryTimeMillis, 10),
        purchase_expires_human: new Date(parseInt(raw.expiryTimeMillis, 10)).toISOString()
      };
    } else {
      result = {
        register_ok: true,
        purchase_id: raw.orderId || transactionId || productId,
        purchase_expires: FOREVER_TS,
        purchase_expires_human: new Date(FOREVER_TS).toISOString()
      };
    }

    if (finishAfterSuccess && !item.isAcknowledged && typeof item.finish === 'function') {
      console.log('>#V05# validateAndroidPurchaseWithBackend: Llamando a item.finish() tras validacion OK.');
      const finishResult = item.finish();
      if (finishResult && typeof finishResult.then === 'function') {
        await finishResult;
      }
      console.log('>#V05# validateAndroidPurchaseWithBackend: item.finish() completado.');
    } else if (item.isAcknowledged) {
      console.log('>#V05# validateAndroidPurchaseWithBackend: Compra ya acknowledged; no hace falta finish().');
    }
  } else {
    console.error('>#V05# validateAndroidPurchaseWithBackend: Compra NO validada:' + JSON.stringify(data.error));
    const errorExpiryMs =
      data &&
      data.error &&
      data.error.expiryTimeMillis !== undefined &&
      data.error.expiryTimeMillis !== null
        ? parseInt(data.error.expiryTimeMillis, 10)
        : null;
    result = {
      register_ok: false,
      error: data && data.error ? data.error : 'Android backend validation failed',
      purchase_id:
        data && data.error && data.error.raw && data.error.raw.orderId
          ? data.error.raw.orderId
          : transactionId || productId
    };
    if (Number.isFinite(errorExpiryMs) && errorExpiryMs > 0) {
      result.purchase_expires = errorExpiryMs;
      result.purchase_expires_human = new Date(errorExpiryMs).toISOString();
    }
  }

  result.source = source;
  notifyIapOwnershipConflict(result, { source });

  if (typeof window.emitIapStoreEvent === 'function') {
      window.emitIapStoreEvent('android-validated', item, {
        source: source,
        success: Boolean(result && result.register_ok),
        error: result && result.error ? result.error : undefined,
        purchase_id: result && result.purchase_id ? result.purchase_id : undefined,
        purchase_expires: result && result.purchase_expires ? result.purchase_expires : undefined
      });
    if (source === 'approved') {
      window.emitIapStoreEvent('approved-result', item, {
        success: Boolean(result && result.register_ok),
        purchase_id: result && result.purchase_id ? result.purchase_id : undefined,
        purchase_expires: result && result.purchase_expires ? result.purchase_expires : undefined
      });
    } else if (source === 'restore') {
      window.emitIapStoreEvent('restore-result', item, {
        success: Boolean(result && result.register_ok),
        purchase_id: result && result.purchase_id ? result.purchase_id : undefined,
        purchase_expires: result && result.purchase_expires ? result.purchase_expires : undefined
      });
    }
  }

  if (window._trigger_gotPremium) {
    window._trigger_gotPremium(result);
  }

  if (result && (result.register_ok || result.purchase_expires)) {
    rememberAndroidIapValidation(validationKey, result);
  }

  return result;
  })();

  if (validationKey) {
    window.__androidIapValidationPending.set(validationKey, validationPromise);
  }

  try {
    return await validationPromise;
  } finally {
    if (validationKey && window.__androidIapValidationPending.get(validationKey) === validationPromise) {
      window.__androidIapValidationPending.delete(validationKey);
    }
  }
}

// Listener general para cuando la información de CUALQUIER producto se actualiza.
// Se dispara después de 'store.initialize()' para cada producto registrado y válido.
function IAPPurchaseUpdated(item) {

  console.log(">#V05# LISTENER IAPPurchaseUpdated: item:",JSON.stringify(item));
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('updated', item);
  }
  const className = (item && typeof item === 'object' && 'platform' in item) ? item.className : undefined;
  const platform = (item && typeof item === 'object' && 'platform' in item) ? item.platform : undefined;
  console.log(">#V05# LISTENER IAPPurchaseUpdated: className:",className,"platform:",platform);

  /* Android - Product
  {
    "className": "Product",
    "title": "Premium Month",
    "description": "",
    "platform": "android-playstore",
    "type": "paid subscription",
    "id": "premium_month",
    "offers": [
      {
        "className": "Offer",
        "id": "premium_month@montly",
        "pricingPhases": [
          {
            "price": "€1.19",
            "priceMicros": 1190000,
            "currency": "EUR",
            "billingPeriod": "P1M",
            "billingCycles": 0,
            "recurrenceMode": "INFINITE_RECURRING",
            "paymentMode": "PayAsYouGo"
          }
        ],
        "productId": "premium_month",
        "productType": "paid subscription",
        "platform": "android-playstore",
        "type": "subs",
        "tags": [],
        "token": "Aezw0sk4eGYv78oihNgPfOqJkdvYGoGbZWfulF+5j2m19SBV5+xaBwjCfrw8MtpXr7CszOus7SzbqZ8="
      }
    ]
  }
  */
  /* iOS - Product
  {
    "className": "Product",
    "title": "Year Premium",
    "description": "Unlimited full year access.",
    "platform": "ios-appstore",
    "type": "paid subscription",
    "id": "premium_anual",
    "group": "21704713",
    "offers": [
      {
        "className": "Offer",
        "id": "$",
        "pricingPhases": [
          {
            "price": "1,99 €",
            "priceMicros": 1990000,
            "currency": "EUR",
            "billingPeriod": "P1Y",
            "paymentMode": "PayAsYouGo",
            "recurrenceMode": "INFINITE_RECURRING"
          }
        ],
        "productId": "premium_anual",
        "productType": "paid subscription",
        "productGroup": "21704713",
        "platform": "ios-appstore",
        "offerType": "Default"
      }
    ],
    "raw": {
      "id": "premium_anual",
      "description": "Unlimited full year access.",
      "introPrice": null,
      "introPricePaymentMode": null,
      "billingPeriodUnit": "Year",
      "countryCode": "ES",
      "introPricePeriodUnit": null,
      "discounts": [],
      "title": "Year Premium",
      "price": "1,99 €",
      "billingPeriod": 1,
      "group": "21704713",
      "priceMicros": 1990000,
      "currency": "EUR",
      "introPricePeriod": null,
      "introPriceMicros": null
    },
    "countryCode": "ES"
  }  
  */

  if (className === 'Product') {

    const platform = item.platform;
    const productId = item.id;
    let token;
    // En Android parece que las ofertas tienen token y en iOS no.
    if (item.offers.length>0)
    {
      if ('token' in item.offers[0] ) token = item.offers[0].token;
      var prodPrice = item.offers[0].pricingPhases[0].price      
      if ( prodPrice && prodPrice.length>0 )
      {
        // Asegura que window.subsStorePrice existe
        if (!window.subsStorePrice) {
          window.subsStorePrice = {};
        }

        // Guarda el precio
        window.subsStorePrice[ productId ] = prodPrice;

        //alert( "LISTENER IAPPurchaseUpdated: Producto: platform: " + platform + " productId: " + productId + "prodPrice: " + prodPrice );
      }
      console.log( ">#V05# LISTENER IAPPurchaseUpdated: Producto: platform:", platform, "productId:", productId, "offers[0].token:", token, "item.offers[0].pricingPhases[0].price:", prodPrice );      
    }

  }

  /* Android - Receipt
  {
    "className": "Receipt",
    "transactions": [
      {
        "className": "Transaction",
        "transactionId": "GPA.3377-0876-2409-33983",
        "state": "approved",
        "products": [{"id": "premium_month"}],
        "platform": "android-playstore",
        "nativePurchase": {
          "orderId": "GPA.3377-0876-2409-33983",
          "packageName": "com.sokinternet.testing",
          "productId": "premium_month",
          "purchaseTime": 1750156743664,
          "purchaseState": 0,
          "purchaseToken": "hhomamnibiadhfgdpjkfhfod.AO-J1OxN3kT4vV0xQBO-IwDBG5KIzbhGyZ36Tc3aIfhHMJToPl6xwGvPs6_dB4Wd3e7OxX8uP35VQnAIvo5KNHJQ4u8UdTdilVM4rLN3kqPS2HHP71SgEb4",
          "quantity": 1,
          "autoRenewing": true,
          "acknowledged": true,
          "productIds": ["premium_month"],
          "getPurchaseState": 1,
          "developerPayload": "",
          "accountId": "",
          "profileId": "",
          "signature": "nJhUn1uvGyOuzEMzDITVI+d+uBUqYtHHPhk3gdkwUiqJpEOIjJd/ru5fWFXofhnxYO7In3gXUpQLFcMDQA9C7QYiYiPiFrB9ujFiML6Y8bc2K11PmnZVlJR88ZaLfPaHpl8T9uOzjYJkf5Ack4AJP2kcgJ09ME9l/NOwrAg6bJ5CboksHi1QUEcKkCHo2T+TzbX5tHwZf99AxElIOORPAt/5wlQWHV8bmRr5SG0Wfy0G0cnk+b2D/ZjUr/bNJZj3ftOrPAAfpIyrlAegLdJz6oY6lk2pqTc1zrOfneKouC7FVLAUGl/uNuGumWGl01DGZS81J0RQoRqZEBPe3+fyAA==",
          "receipt": "{\"orderId\":\"GPA.3377-0876-2409-33983\",\"packageName\":\"com.sokinternet.testing\",\"productId\":\"premium_month\",\"purchaseTime\":1750156743664,\"purchaseState\":0,\"purchaseToken\":\"hhomamnibiadhfgdpjkfhfod.AO-J1OxN3kT4vV0xQBO-IwDBG5KIzbhGyZ36Tc3aIfhHMJToPl6xwGvPs6_dB4Wd3e7OxX8uP35VQnAIvo5KNHJQ4u8UdTdilVM4rLN3kqPS2HHP71SgEb4\",\"quantity\":1,\"autoRenewing\":true,\"acknowledged\":true}"
        },
        "purchaseId": "hhomamnibiadhfgdpjkfhfod.AO-J1OxN3kT4vV0xQBO-IwDBG5KIzbhGyZ36Tc3aIfhHMJToPl6xwGvPs6_dB4Wd3e7OxX8uP35VQnAIvo5KNHJQ4u8UdTdilVM4rLN3kqPS2HHP71SgEb4",
        "purchaseDate": "2025-06-17T10:39:03.664Z",
        "isPending": false,
        "isAcknowledged": true,
        "renewalIntent": "Renew"
      }
    ],
    "platform": "android-playstore",
    "purchaseToken": "hhomamnibiadhfgdpjkfhfod.AO-J1OxN3kT4vV0xQBO-IwDBG5KIzbhGyZ36Tc3aIfhHMJToPl6xwGvPs6_dB4Wd3e7OxX8uP35VQnAIvo5KNHJQ4u8UdTdilVM4rLN3kqPS2HHP71SgEb4",
    "orderId": "GPA.3377-0876-2409-33983"
  }
  */
  /* iOS - Receipt (Parece que este viene siempre aun que no se haya llegado a comprar nunca)
  {
    "className": "Receipt",
    "transactions": [],
    "platform": "ios-appstore"
  }  
  */

  else if (className === 'Receipt') {

    let purchaseToken, orderId; // Del propio Receipt

    if (platform == "android-playstore")
    {
      purchaseToken = item.purchaseToken;
      orderId = item.orderId;
    } 
    else // ios-appstore
    {

    }
    console.log(">#V05# LISTENER IAPPurchaseUpdated: Recibo: platform:", platform, "purchaseToken:", purchaseToken, "orderId:", orderId );
    console.log(">#V05# LISTENER IAPPurchaseUpdated: Recibo: transactions.length:", item.transactions.length);
    if (item.transactions.length>0)
    {
      var idx = 0;
      item.transactions.forEach(function(transaction) {
        var productId, isAcknowledged, state;

        if (
          transaction &&
          Array.isArray(transaction.products) &&
          transaction.products[0]
        ) {
          productId = transaction.products[0].id;
        } else {
          productId = undefined;
        }

        isAcknowledged = transaction.isAcknowledged;
        state = transaction.state;

        console.log(
          ">#V05# LISTENER IAPPurchaseUpdated: Recibo.transactions[" + idx + "]: productId:",
          productId,
          "isAcknowledged:",
          isAcknowledged,
          "state:",
          state
        );

        idx += 1;
      });

      if (platform === 'android-playstore') {
        const restoreWindowOpen = isRestoreWindowOpen();
        item.transactions.forEach(function(transaction) {
          if (!transaction) return;
          const isRestorableAndroidTransaction =
            transaction.state === 'approved' ||
            (restoreWindowOpen && transaction.state === 'finished');
          if (!isRestorableAndroidTransaction) return;
          validateAndroidPurchaseWithBackend(transaction, {
            source: restoreWindowOpen ? 'restore' : 'receipt-updated',
            finishAfterSuccess: true
          }).catch(function(err) {
            console.error('>#V05# LISTENER IAPPurchaseUpdated: Error validando receipt Android:', err);
          });
        });
        if (restoreWindowOpen) {
          window.__iapRestoreRequestedAt = 0;
        }
      } else if (platform === 'ios-appstore') {
        const restoreWindowOpen = isRestoreWindowOpen();
        item.transactions.forEach(function(transaction) {
          if (!transaction) return;
          const isRestorableIosTransaction =
            transaction.state === 'approved' ||
            (restoreWindowOpen && transaction.state === 'finished');
          if (!isRestorableIosTransaction) return;
          requestIosTransactionVerification(transaction, restoreWindowOpen ? 'restore' : 'receipt-updated');
        });
        if (restoreWindowOpen) {
          window.__iapRestoreRequestedAt = 0;
        }
      }
    }

  }

  else {
    console.log(">#V05# LISTENER IAPPurchaseUpdated: ❓ Objeto inesperado (className no es Product ni Receipt).");
  }

}

// Se acaba de lanzar la order()
function IAPPPurchaseInitiated(item) {

  console.log(">#V05# LISTENER IAPPPurchaseInitiated: item: " + JSON.stringify(item));
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('initiated', item, {
      status: 'initiated'
    });
  }

}

// Listener general para cuando una compra es APROBADA por la tienda.
async function IAPPurchaseApproved(item) {

  console.log(">#V05# LISTENER IAPPurchaseApproved: item: " + JSON.stringify(item));
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('approved', item, {
      status: 'approved'
    });
  }

  // Aquí la tienda (App Store o Play Store) dan por correcta la compra.
  // Es el momento de ponerle Premium al usuario.

  // Pero nosotros lo hacemos tras registrarla en el backend.




  /* Android Sandbox
  {
    "className": "Transaction",
    "transactionId": "GPA.3339-1025-0076-66574",
    "state": "approved",
    "products": [
      {
        "id": "premium_month"
      }
    ],
    "platform": "android-playstore",
    "nativePurchase": {
      "orderId": "GPA.3339-1025-0076-66574",
      "packageName": "com.sokinternet.testing",
      "productId": "premium_month",
      "purchaseTime": 1750234097034,
      "purchaseState": 0,
      "purchaseToken": "klicimplbdcahahijanklmjk.AO-J1Owe-XS6990brrbJfzywIAuiH-RcXqA-UXzYX8GwcRF_P_Mc8JGkKxfpIjM6G3sbTk4g4YK-0I9PLW37fB7ZDPukK5rJlcW5l8eMn-qbWMSvWSMErzk",
      "quantity": 1,
      "autoRenewing": true,
      "acknowledged": false,
      "productIds": [
        "premium_month"
      ],
      "getPurchaseState": 1,
      "developerPayload": "",
      "accountId": "",
      "profileId": "",
      "signature": "1shEO1PhAfXEil8RGnEwwtGk0VXQcgTcuIQezLuhLpc8MgloEWxziBZlVjxN4idDSvZM8Me62HuIDN8vnyae7ERVBlJUf5MfehpbM4z6YKO5Go9x7QGKUQbd6Fnu1wAil3tIB0g4ak2huGungofROLmc6LZcdDnMdjvNjaDaRoPrKDYbJOvMGlUu/6VuvHf8bGfnpTtMYJyfZlyBoz/Up3yzro4AssTGcDCjQTqAvTzndU2pzwEh5kXBBC9JBaw9jHSux+K8SOpYuqd7giETMjSCfOvgqy6X1RopsIcYNechJgN61idix4tYCXnLJzVaMTo/bHknQk33p86e7UWRhg==",
      "receipt": "{\"orderId\":\"GPA.3339-1025-0076-66574\",\"packageName\":\"com.sokinternet.testing\",\"productId\":\"premium_month\",\"purchaseTime\":1750234097034,\"purchaseState\":0,\"purchaseToken\":\"klicimplbdcahahijanklmjk.AO-J1Owe-XS6990brrbJfzywIAuiH-RcXqA-UXzYX8GwcRF_P_Mc8JGkKxfpIjM6G3sbTk4g4YK-0I9PLW37fB7ZDPukK5rJlcW5l8eMn-qbWMSvWSMErzk\",\"quantity\":1,\"autoRenewing\":true,\"acknowledged\":false}"
    },
    "purchaseId": "klicimplbdcahahijanklmjk.AO-J1Owe-XS6990brrbJfzywIAuiH-RcXqA-UXzYX8GwcRF_P_Mc8JGkKxfpIjM6G3sbTk4g4YK-0I9PLW37fB7ZDPukK5rJlcW5l8eMn-qbWMSvWSMErzk",
    "purchaseDate": "2025-06-18T08:08:17.034Z",
    "isPending": false,
    "isAcknowledged": false,
    "renewalIntent": "Renew"
  }
  */

  //
  // En Android la transaction ya contiene el recibo. Se puede validar ya en el backend, y se puede llamar a finish().
  //
  if (item.platform === "android-playstore")
  {
    try {
      await validateAndroidPurchaseWithBackend(item, {
        source: 'approved',
        finishAfterSuccess: true
      });
    } catch (err) {
      console.error('>#V05# LISTENER IAPPurchaseApproved: Error validando Android:', err);
      if (typeof window.emitIapStoreEvent === 'function') {
        window.emitIapStoreEvent('approved-result', item, {
          success: false,
          error: err && err.message ? err.message : String(err)
        });
      }
    }
  }


  /* iOS Sandbox
  {
    "className": "Transaction",
    "transactionId": "2000000943778600",
    "state": "approved",
    "products": [
      {
        "id": "premium_month",
        "offerId": ""
      }
    ],
    "platform": "ios-appstore",
    "purchaseDate": "2025-06-19T06:28:08.000Z"
  }
  */
  //
  // En iOS, se llama a verify(), llamará a la función de verificación que se define con: store.validator = IAPPurchaseVerify
  // que es la que recibe el recibo y un callback(), Esa función lo pasa al backend (es lo que se ha de verificar) y llama al callback con el resultado 
  // ( que si contiene { ok: true }) lanza store("product").verified y su listener llama a finish()
  //
  else if (item.platform === "ios-appstore")
  {
    console.log(">#V05# LISTENER IAPPurchaseApproved: platform: " + item.platform + " Llamando a transaction.verify().")
    requestIosTransactionVerification(item, 'approved');
  }


  else
  {
    console.log(">#V05# LISTENER IAPPurchaseApproved: platform: " + item.platform + " Plataforma desconocida.")
  }




}

// Compra cancelada (Sólo iOS, en Android se llama a error con message USER_CANCELED)
// function IAPPurchaseCancelled(item) {
// 
//   console.log(">#V05# LISTENER IAPPurchaseCancelled: item:" + JSON.stringify(item));
// 
// }

// Listener para store.ready()
function IAPStoreReady() {
  console.log(">#V05# LISTENER 'window.CdvPurchase.store.ready'.");
  console.log(">#V05# LISTENER 'window.CdvPurchase.store.ready': window.CdvPurchase.store.products:" + JSON.stringify(window.CdvPurchase.store.products));
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('ready', null, {
      productCount:
        window.CdvPurchase && window.CdvPurchase.store && Array.isArray(window.CdvPurchase.store.products)
          ? window.CdvPurchase.store.products.length
          : 0
    });
  }
  window.CdvPurchase.store.products.forEach( function(product) {
    if (product.owned) {
      console.log(">#V05# LISTENER 'window.CdvPurchase.store.ready': Propietario del producto:", product.id);
    }
  });

  try {
    const localReceipts = Array.isArray(window.CdvPurchase.store.localReceipts)
      ? window.CdvPurchase.store.localReceipts
      : [];
    console.log(">#V05# LISTENER 'window.CdvPurchase.store.ready': localReceipts.length:", localReceipts.length);
    localReceipts.forEach(function(receipt, receiptIdx) {
      if (!receipt || receipt.platform !== 'ios-appstore' || !Array.isArray(receipt.transactions)) return;
      console.log(
        ">#V05# LISTENER 'window.CdvPurchase.store.ready': iOS localReceipt[" + receiptIdx + "] transactions:",
        receipt.transactions.length
      );
      receipt.transactions.forEach(function(transaction) {
        const productId =
          transaction && Array.isArray(transaction.products) && transaction.products[0] && transaction.products[0].id
            ? transaction.products[0].id
            : '';
        console.log(
          ">#V05# LISTENER 'window.CdvPurchase.store.ready': iOS local tx:",
          JSON.stringify({
            productId: productId,
            transactionId: transaction && (transaction.transactionId || transaction.id),
            state: transaction && transaction.state
          })
        );
        if (!transaction || transaction.state !== 'approved') return;
        if (!productId || !IOS_IAP_PRODUCT_IDS.has(productId)) return;
        requestIosTransactionVerification(transaction, 'ready-receipt');
      });
    });
  } catch (err) {
    console.error(">#V05# LISTENER 'window.CdvPurchase.store.ready': Error inspeccionando localReceipts iOS:", err);
  }
}

// Listener para manejar errores globales de la tienda.
function IAPStoreError(error) {
  console.log(">#V05# LISTENER 'window.CdvPurchase.store.error': error.message:", error.message);
  if (typeof window.emitIapStoreEvent === 'function') {
    window.emitIapStoreEvent('error', error, {
      code: error && error.code ? error.code : undefined,
      message: error && error.message ? error.message : undefined
    });
  }
  if (error.message === "USER_CANCELED") // Android, en iOS se llama a IAPPurchaseCancelled desde store.when('product').cancelled()
    console.log(">#V05# LISTENER 'window.CdvPurchase.store.error': Compra cancelada por el usuario.");
  if (error.message === "ITEM_ALREADY_OWNED")
    console.log(">#V05# LISTENER 'window.CdvPurchase.store.error': Producto ya poseido.");
}

// Botones de IAP --------------------------------------------

// Lista de productos
function IAPgetProducts() {

  /*
  [
    {
      "className": "Product",
      "title": "Premium Month",
      "description": "",
      "platform": "android-playstore",
      "type": "paid subscription",
      "id": "premium_month",
      "offers": [
        {
          "className": "Offer",
          "id": "premium_month@montly",
          "pricingPhases": [
            {
              "price": "€1.19",
              "priceMicros": 1190000,
              "currency": "EUR",
              "billingPeriod": "P1M",
              "billingCycles": 0,
              "recurrenceMode": "INFINITE_RECURRING",
              "paymentMode": "PayAsYouGo"
            }
          ],
          "productId": "premium_month",
          "productType": "paid subscription",
          "platform": "android-playstore",
          "type": "subs",
          "tags": [],
          "token": "Aezw0sk4eGYv78oihNgPfOqJkdvYGoGbZWfulF+5j2m19SBV5+xaBwjCfrw8MtpXr7CszOus7SzbqZ8="
        }
      ]
    },
    {
      "className": "Product",
      "title": "Premium Anual",
      "description": "",
      "platform": "android-playstore",
      "type": "paid subscription",
      "id": "premium_anual",
      "offers": [
        {
          "className": "Offer",
          "id": "premium_anual@premiumanual",
          "pricingPhases": [
            {
              "price": "€2.39",
              "priceMicros": 2390000,
              "currency": "EUR",
              "billingPeriod": "P1M",
              "billingCycles": 0,
              "recurrenceMode": "INFINITE_RECURRING",
              "paymentMode": "PayAsYouGo"
            }
          ],
          "productId": "premium_anual",
          "productType": "paid subscription",
          "platform": "android-playstore",
          "type": "subs",
          "tags": [],
          "token": "Aezw0smW5d7ONlvzIL/N5KjJr+438kMe3/WzM3t2zYXN0tFJQtY8dduwK4uoWStDgf3omSw9Q9UImTGvLoacmOrIfQ=="
        }
      ]
    }
  ]
  */

  Rlog()
  // Rlog(">#V05# IAPgetProducts. window.CdvPurchase.store.products:" + JSON.stringify(window.CdvPurchase.store.products));

  console.log( ">#V05# IAPgetProducts. window.CdvPurchase.store.products:" );
  window.CdvPurchase.store.products.forEach( function( product ) {
    console.log( ">#V05# IAPgetProducts. -> " + product.id );
    Rlog( ">#V05# IAPgetProducts. -> " + product.id )
  } );

};

// Lanzar compra
async function IAPbuyProduct(productId) {
    Rlog()
    Rlog(">#V05#> IAPbuyProduct(): Comprar el producto: " + productId);
    window.__iapPurchaseInitiatedAt = Date.now();
    const store = window.CdvPurchase.store;
    let product = store.get(productId);
    Rlog(">#V05#> IAPbuyProduct(): typeof product: " + (typeof product))
    if (!product) {
        Rlog('>#V05#> IAPbuyProduct(): !product: El producto no se ha encontrado.');
        return;
    }
    if (product.platform === 'android-playstore' && typeof store.update === 'function') {
        Rlog(">#V05#> IAPbuyProduct(): Refrescando detalles de Google Play antes de comprar.");
        try {
            await Promise.resolve(store.update());
            product = store.get(productId);
            if (!product) {
                Rlog('>#V05#> IAPbuyProduct(): El producto ha desaparecido tras refrescar los detalles.');
                return;
            }
        } catch (err) {
            Rlog(">#V05#> IAPbuyProduct(): No se pudieron refrescar los detalles: " + (err && err.message ? err.message : String(err)));
            return;
        }
    }
    if (!product.canPurchase) {
        Rlog('>#V05#> IAPbuyProduct(): !product.canPurchase: Este producto no está disponible para la compra en este momento.');
        return;
    }
    const offer = product && product.offers && product.offers[0];
    if (!offer)
    {
        Rlog(">#V05#> IAPbuyProduct(): Error: La 'oferta' no se ha encontrado.");
        return;      
    }
    Rlog(">#V05#> IAPbuyProduct(): window.CdvPurchase.store.order(offer): " + JSON.stringify(offer));
    window.CdvPurchase.store.order(offer);
}



// Comprobar posesión
function IAPcheckOwned(productId)
{

  /*
  {
    "className": "Product",
    "title": "Premium Month",
    "description": "",
    "platform": "android-playstore",
    "type": "paid subscription",
    "id": "premium_month",
    "offers": [
      {
        "className": "Offer",
        "id": "premium_month@montly",
        "pricingPhases": [
          {
            "price": "€1.19",
            "priceMicros": 1190000,
            "currency": "EUR",
            "billingPeriod": "P1M",
            "billingCycles": 0,
            "recurrenceMode": "INFINITE_RECURRING",
            "paymentMode": "PayAsYouGo"
          }
        ],
        "productId": "premium_month",
        "productType": "paid subscription",
        "platform": "android-playstore",
        "type": "subs",
        "tags": [],
        "token": "Aezw0sk4eGYv78oihNgPfOqJkdvYGoGbZWfulF+5j2m19SBV5+xaBwjCfrw8MtpXr7CszOus7SzbqZ8="
      }
    ]
  }
  */

  Rlog()
  Rlog(">#V05#> IAPcheckOwned(): " + productId);
  const product = window.CdvPurchase.store.get(productId);
  Rlog(">#V05#> IAPcheckOwned(): typeof product" + ( typeof product ))
  if (!product) {
      Rlog('>#V05#> IAPcheckOwned(): Error: El producto no se ha encontrado.')
      return;
  }
  Rlog('>#V05#> IAPcheckOwned(): store.owned(produc). product:' + JSON.stringify(product));
  Rlog(">#V05#> IAPcheckOwned(): store.owned(product):" + ( window.CdvPurchase.store.owned(product)))

}

// Restaurar compras
function IAPrestorePurchases() {
    Rlog()
    Rlog(">#V05#> IAPrestorePurchases: window.CdvPurchase.store.restorePurchases().");
    clearIapOwnershipConflictAck();
    if (!getCurrentIapUserId()) {
      notifyIapLoginRequired({ source: 'manual-restore' });
      window.emitIapStoreEvent('restore-call-result', null, {
        source: 'manual',
        success: false,
        error: 'Missing active user'
      });
      return Promise.resolve({ skipped: true, error: 'Missing active user' });
    }
    window.__iapRestoreRequestedAt = Date.now();
    window.emitIapStoreEvent('restore-requested', null, { source: 'manual', restoreWindowMs: 60000 });

    try {
      const result = window.CdvPurchase.store.restorePurchases();
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            window.emitIapStoreEvent('restore-call-result', null, { source: 'manual', success: true });
          })
          .catch((err) => {
            window.emitIapStoreEvent('restore-call-result', null, {
              source: 'manual',
              success: false,
              error: err && err.message ? err.message : String(err)
            });
          });
      } else {
        window.emitIapStoreEvent('restore-call-result', null, { source: 'manual', success: true, sync: true });
      }
      return result;
    } catch (err) {
      window.emitIapStoreEvent('restore-call-result', null, {
        source: 'manual',
        success: false,
        error: err && err.message ? err.message : String(err)
      });
      throw err;
    }
}

// Refrescar store
function IAPUpdate() {
    Rlog()
    Rlog(">#V05#> IAPRefresh: window.CdvPurchase.store.update().");
    window.emitIapStoreEvent('refresh-requested', null, { source: 'manual' });

    try {
      const result = window.CdvPurchase.store.update();
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            window.emitIapStoreEvent('refresh-call-result', null, { source: 'manual', success: true });
          })
          .catch((err) => {
            window.emitIapStoreEvent('refresh-call-result', null, {
              source: 'manual',
              success: false,
              error: err && err.message ? err.message : String(err)
            });
          });
      } else {
        window.emitIapStoreEvent('refresh-call-result', null, { source: 'manual', success: true, sync: true });
      }
      return result;
    } catch (err) {
      window.emitIapStoreEvent('refresh-call-result', null, {
        source: 'manual',
        success: false,
        error: err && err.message ? err.message : String(err)
      });
      throw err;
    }
}

async function testBackend(platform) {

  Rlog()
  Rlog(">#V05# testBackend")

  let item;
  if (platform == "android-playstore")
    item = {"className":"Transaction","transactionId":"GPA.3357-3762-0146-41549","state":"approved","products":[{"id":"premium_month"}],"platform":"android-playstore","nativePurchase":{"orderId":"GPA.3357-3762-0146-41549","packageName":"com.sokinternet.testing","productId":"premium_month","purchaseTime":1750245802935,"purchaseState":0,"purchaseToken":"hmfainpchpojhmhmcleohafh.AO-J1Oz-KQSKw1_VqmgsSkvbltOFDGsm826JXdd3Z9pm8LVQPVAwvbKIy8yEI-a76QbubMzNaKoab1BNpM-sAIZGgkhT1N0_xbvIJ_TjV9bH8A8RsnFu8_I","quantity":1,"autoRenewing":true,"acknowledged":false,"productIds":["premium_month"],"getPurchaseState":1,"developerPayload":"","accountId":"","profileId":"","signature":"PHfAuXZIF5miv7jrQ+s8ciJoky5nmMVUXNhvpgV/eISZwydSp5jW4BaZY/BIxgUywEv/LhzAgG02pUDDf7EZqyVqgtBGoKy1JRADWmeOyf3fjzm0C0Hp5qIkd8jRHCWboeoWRP3U9bYTS8k/jpxPouMMMRYWVRfJyTh3fGf1A41P4o9PGnVydhBGAcPQzZcOYvdJQDbAkg4vxH9U0o6By+1Wcc3ci1C1XGDDAcPxU36u+VFxs/UfZleL+4DuDUOhTnE0m6obdks/vIOlTAQibJWD3jQ9AO2azac/JSfE8mSeMoauXFrV1BcT3KG+qn+K5bZ+JXIB8RKF4p0eWYTb4A==","receipt":"{\"orderId\":\"GPA.3357-3762-0146-41549\",\"packageName\":\"com.sokinternet.testing\",\"productId\":\"premium_month\",\"purchaseTime\":1750245802935,\"purchaseState\":0,\"purchaseToken\":\"hmfainpchpojhmhmcleohafh.AO-J1Oz-KQSKw1_VqmgsSkvbltOFDGsm826JXdd3Z9pm8LVQPVAwvbKIy8yEI-a76QbubMzNaKoab1BNpM-sAIZGgkhT1N0_xbvIJ_TjV9bH8A8RsnFu8_I\",\"quantity\":1,\"autoRenewing\":true,\"acknowledged\":false}"},"purchaseId":"hmfainpchpojhmhmcleohafh.AO-J1Oz-KQSKw1_VqmgsSkvbltOFDGsm826JXdd3Z9pm8LVQPVAwvbKIy8yEI-a76QbubMzNaKoab1BNpM-sAIZGgkhT1N0_xbvIJ_TjV9bH8A8RsnFu8_I","purchaseDate":"2025-06-18T11:23:22.935Z","isPending":false,"isAcknowledged":false,"renewalIntent":"Renew"}

  // Copiado de IAPPurchaseApproved
  if (item.platform === "android-playstore")
  {
    const url = ( window.env === 'PRO' ? window.apiPRO : window.apiDEV ) + '/iap/verify';
    const userId = window.user_id;

    const packageName = item.nativePurchase.packageName;
    const transactionId = item.transactionId;
    const productId = item.products[0].id;
    const token = item.nativePurchase.purchaseToken;

    // Determinar si el producto es suscripción o no‑consumible
    let isSubscription = true;
    try {
      const st = window.CdvPurchase && window.CdvPurchase.store;
      const prod = st && st.get && st.get(productId);
      if (prod && prod.type) {
        isSubscription = /subscription/i.test(prod.type);
      }
    } catch (e) { }

    Rlog(">#V05# testBackend: " + item.platform + "userId:" + userId + " packageName:" + packageName + " transactionId: " + transactionId + " productId: " + productId + " token:" + token );

    // Android
    const response = await fetch( url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: userId,                         // El id del usuario que ha efectuado la compra.
        packageName: packageName,               // El nombre de tu paquete Android.
        transactionId: transactionId,           // El Orden number que muestra al usuario en los emails y en la Store.
        productId: productId,                   // El ID del producto comprado.
        purchaseToken: token,                   // El token que devuelve Google al hacer la compra.
        isSubscription: isSubscription,         // true si es suscripción, false si es producto único.
        transaction: item                       // La transacción entera.
      })
    });
    const data = await response.json();
    if (data.success) {
      Rlog('>#V05# testBackend: Compra validada correctamente: ' + JSON.stringify(data.details));      
    } else {
      Rlog('>#V05# testBackend: Error al validar la compra: ' + JSON.stringify(data.error));
    }
  }

}

/// ----------------------------------------------------------------------------------- Para el plugin de Cordova

document.addEventListener('deviceready', function () {

  console.log(">#C00#> deviceready >>>");

  if ( window.CdvPurchase && window.CdvPurchase.store ) {
    console.log( ">#C00#> deviceready : Plugin de compras cargado." );
    InAppPurchasesInit();
  } else {
    console.log( ">#C00#> deviceready : Plugin de compras NO cargado. plugins Capacitor: " );
  }

  // Forzar overlay de StatusBar en Android para evitar doble padding del header.
  // A veces Android coloca el WebView debajo de la barra y se suma el safe-area.
  // Con esto superponemos el WebView a la barra y alineamos el toolbar.
  try {
    if (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android') {
      const detectLegacyAndroidEarly = () => {
        if (document.body && document.body.classList.contains('app-android-legacy-webview')) return true;
        const ua = String(navigator.userAgent || '');
        const m = ua.match(/Android\s+(\d+)/i);
        const androidMajor = m ? Number(m[1]) : 0;
        return Number.isFinite(androidMajor) && androidMajor > 0 && androidMajor <= 12;
      };
      const legacyAndroid = detectLegacyAndroidEarly();
      if (legacyAndroid) {
        return;
      }
      const sb = window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.StatusBar : null;
      if (sb) {
        sb.setOverlaysWebView({ overlay: true });
        sb.getInfo()
          .then((info) => console.log('>#[SB] info', info))
          .catch(() => {});
        // Segundo intento con pequeño retardo, por si el primero se pierde durante la carga.
        // IMPORTANTE: el estilo definitivo de iconos y color lo gobierna app.js según la ruta
        // real. Aquí solo reforzamos el overlay para no pisar la decisión posterior con un path
        // transitorio como '/' antes del redirect a /tabs.
        setTimeout(() => {
          try {
            const path = (window.location.hash || '').replace('#', '') || '/';
            console.log('[chrome] _r34lp0w3r deviceready retry overlay', JSON.stringify({ path }));
            sb.setOverlaysWebView({ overlay: true });
            if (typeof window.scheduleAppChromeSync === 'function') {
              window.scheduleAppChromeSync(path);
            }
            sb.getInfo()
              .then((info) => console.log('>#[SB] info (retry)', info))
              .catch(() => {});
          } catch (e) {
            console.log('>#[SB] retry error', e);
          }
        }, 150);
      }
    }
  } catch (err) {
    console.log('>#[SB] error forzando overlay/status', err);
  }

});

/// ----------------------------------------------------------------------------------- Para los plugins de Capacitor

window.apiDEV = 'https://apidev.curso-ingles.com';
window.apiPRO = 'https://api.curso-ingles.com'; 
window.env = 'PRO'; // 'PRO' o 'DEV'  

window.varGlobal = {
  apiURL: window.env === 'PRO' ? window.apiPRO : window.apiDEV,
  auth_key: '3fD8i03kNCqxj/2hyDR2Ngytgez0DFXjimBYF5HjfHf3Td2kU5lXVSqBv1S\\nxZ9rj7UZ6lGMUdspSqPIGArs8w',
  locale: "es"
};

const USER_STORAGE_KEY = 'appv5:user';
const USER_SESSION_STORAGE_KEY = 'appv5:user:session';
const PUSH_TOKEN_STORAGE_KEY = 'appv5:push-tokens';
const SESSION_INVALIDATION_LOG_KEY = 'appv5:session-invalidation-log';
const SESSION_INVALIDATION_CONFIRM_WINDOW_MS = 45000;
window.user = window.user || null;

const getRuntimePushTokenState = () => {
  window.r34lp0w3r = window.r34lp0w3r || {};
  if (!window.r34lp0w3r.pushTokens || typeof window.r34lp0w3r.pushTokens !== 'object') {
    window.r34lp0w3r.pushTokens = {
      apns: '',
      fcm: '',
      lastSource: '',
      lastPlatform: '',
      lastToken: '',
      lastType: '',
      updatedAt: ''
    };
  }
  return window.r34lp0w3r.pushTokens;
};

const emitPushTokenStateChange = (detail) => {
  try {
    window.dispatchEvent(new CustomEvent('app:push-token-change', { detail }));
  } catch (_err) {
    // no-op
  }
};

const isLikelyApnsToken = (value) => {
  const token = String(value || '').trim();
  if (!token) return false;
  if (token.includes(':')) return false;
  return /^[0-9a-f]{32,}$/i.test(token);
};

const isLikelyFcmToken = (value) => {
  const token = String(value || '').trim();
  if (!token) return false;
  return token.includes(':') || token.includes('APA91');
};

const syncRuntimePushTokenState = (record) => {
  const safeRecord = record && typeof record === 'object' ? record : {};
  const next = { ...getRuntimePushTokenState() };
  const token = pickFirstString(safeRecord.token, safeRecord.value);
  const tokenType = pickFirstString(safeRecord.token_type, safeRecord.type).toLowerCase();
  const platform = pickFirstString(safeRecord.platform).toLowerCase();
  const tokenLooksApns = isLikelyApnsToken(token);
  const tokenLooksFcm = isLikelyFcmToken(token);
  if (token) {
    if (tokenType === 'apns' || (platform === 'ios' && tokenLooksApns)) {
      next.apns = token;
      window.__APNsToken = token;
    }
    if (tokenType === 'fcm' || platform === 'android' || tokenType === 'registration' || (platform === 'ios' && tokenLooksFcm)) {
      next.fcm = token;
      window.__fcmToken = token;
    }
    next.lastToken = token;
    next.lastType = tokenType;
    next.lastPlatform = platform;
    next.lastSource = pickFirstString(safeRecord.source);
    next.updatedAt = pickFirstString(safeRecord.updated_at, new Date().toISOString());
  }
  window.r34lp0w3r.pushTokens = next;
  emitPushTokenStateChange({ ...next });
  return next;
};

const readUserFromStorage = (storage, key) => {
  try {
    if (!storage || typeof storage.getItem !== 'function') return null;
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.error('[user] error leyendo localStorage', err);
    return null;
  }
};

const readSessionUser = () => readUserFromStorage(window.sessionStorage, USER_SESSION_STORAGE_KEY);

const readLocalUser = () => readUserFromStorage(window.localStorage, USER_STORAGE_KEY);

const readStoredUser = () => readSessionUser() || readLocalUser();

const writeUserToStorage = (storage, key, user) => {
  try {
    if (!storage) return;
    if (user) {
      storage.setItem(key, JSON.stringify(user));
    } else {
      storage.removeItem(key);
    }
  } catch (err) {
    console.error('[user] error guardando localStorage', err);
  }
};

const writeStoredUser = (user, options = {}) => {
  const syncLocal = options.syncLocal !== false;
  writeUserToStorage(window.sessionStorage, USER_SESSION_STORAGE_KEY, user);
  if (syncLocal) {
    writeUserToStorage(window.localStorage, USER_STORAGE_KEY, user);
  }
};

const parseUserPremiumExpiry = (user) => {
  if (!user || typeof user !== 'object') return null;
  const raw = user.expires_date || user.expiresDate || '';
  if (!raw) return null;
  const numeric = Number(raw);
  const date = Number.isFinite(numeric) && numeric > 0 ? new Date(numeric) : new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

const normalizeUserPremiumState = (user) => {
  if (!user || typeof user !== 'object') return null;
  const normalized = { ...user };
  const expires = parseUserPremiumExpiry(normalized);
  normalized.premium = Boolean(expires && expires.getTime() > Date.now());
  if (!normalized.premium) {
    delete normalized.purchase_id;
  }
  return normalized;
};

const refreshCurrentUserPremiumState = () => {
  if (!window.user || typeof window.user !== 'object') return false;
  const wasPremium = window.user.premium === true;
  const nextUser = normalizeUserPremiumState(window.user);
  const isPremium = nextUser && nextUser.premium === true;
  const purchaseChanged = (window.user.purchase_id || '') !== (nextUser && nextUser.purchase_id || '');
  if (wasPremium === isPremium && !purchaseChanged) return false;
  window.setUser(nextUser);
  return true;
};

window.refreshCurrentUserPremiumState = refreshCurrentUserPremiumState;

const resetSpeakOnLogout = () => {
  // Preserve local training progress and pending sync queue across logout.
  // Clearing here can drop completed work if the last sync has not reached
  // the backend yet. The next login already has conflict handling.
  try {
    localStorage.removeItem('appv5:speak-sync-conflict');
  } catch (err) {
    console.error('[speak] error limpiando estado transitorio en logout', err);
  }
};

const notifyUserChange = (user) => {
  try {
    window.dispatchEvent(new CustomEvent('app:user-change', { detail: user }));
  } catch (err) {
    console.error('[user] error notificando cambio', err);
  }
};

const readSessionInvalidationSessionKey = () => {
  const user = window.user;
  if (!user || user.id === undefined || user.id === null) return '';
  const userId = String(user.id).trim();
  const token = typeof user.token === 'string' ? user.token.trim() : '';
  if (!userId) return '';
  return `${userId}::${token}`;
};

const clearPendingSessionInvalidation = () => {
  window.r34lp0w3r = window.r34lp0w3r || {};
  window.r34lp0w3r.__sessionInvalidationPending = {
    sessionKey: '',
    firstAt: 0,
    source: '',
    error: ''
  };
};

const appendSessionInvalidationLog = (entry) => {
  try {
    const current = JSON.parse(localStorage.getItem(SESSION_INVALIDATION_LOG_KEY) || '[]');
    const safe = Array.isArray(current) ? current : [];
    safe.push(entry);
    while (safe.length > 20) safe.shift();
    localStorage.setItem(SESSION_INVALIDATION_LOG_KEY, JSON.stringify(safe));
  } catch (err) {
    console.error('[session] error guardando log de invalidación', err);
  }
};

window.requestSessionInvalidation = (source, detail = {}) => {
  const sessionKey = readSessionInvalidationSessionKey();
  if (!sessionKey) {
    return { ok: false, skipped: 'no-user' };
  }
  const forceLogout = detail && detail.force === true;
  window.r34lp0w3r = window.r34lp0w3r || {};
  const pending =
    window.r34lp0w3r.__sessionInvalidationPending &&
    typeof window.r34lp0w3r.__sessionInvalidationPending === 'object'
      ? window.r34lp0w3r.__sessionInvalidationPending
      : { sessionKey: '', firstAt: 0, source: '', error: '' };
  const now = Date.now();
  const normalizedSource = String(source || 'unknown').trim() || 'unknown';
  const errorText =
    typeof detail.error === 'string'
      ? detail.error
      : detail.error && detail.error.message
      ? String(detail.error.message)
      : detail.code
      ? String(detail.code)
      : '';

  appendSessionInvalidationLog({
    ts: new Date(now).toISOString(),
    source: normalizedSource,
    endpoint: detail.endpoint ? String(detail.endpoint) : '',
    status: detail.status !== undefined && detail.status !== null ? Number(detail.status) || 0 : 0,
    error: errorText
  });

  const confirmed =
    forceLogout ||
    pending.sessionKey === sessionKey &&
    pending.firstAt > 0 &&
    now - pending.firstAt <= SESSION_INVALIDATION_CONFIRM_WINDOW_MS;

  if (confirmed) {
    console.warn('[session] invalidación confirmada, forzando logout', {
      source: normalizedSource,
      previousSource: pending.source,
      endpoint: detail.endpoint || '',
      error: errorText
    });
    clearPendingSessionInvalidation();
    if (typeof window.setUser === 'function') {
      window.setUser(null);
    } else {
      window.user = null;
      notifyUserChange(null);
    }
    return { ok: true, loggedOut: true, confirmed: true };
  }

  window.r34lp0w3r.__sessionInvalidationPending = {
    sessionKey,
    firstAt: now,
    source: normalizedSource,
    error: errorText
  };
  console.warn('[session] invalidación pendiente de confirmación', {
    source: normalizedSource,
    endpoint: detail.endpoint || '',
    status: detail.status || 0,
    error: errorText
  });
  return { ok: true, loggedOut: false, pending: true };
};

window.getSessionInvalidationLog = () => {
  try {
    const current = JSON.parse(localStorage.getItem(SESSION_INVALIDATION_LOG_KEY) || '[]');
    return Array.isArray(current) ? current : [];
  } catch (err) {
    return [];
  }
};

window.setUser = (user) => {
  window.user = normalizeUserPremiumState(user);
  window.user_id =
    window.user && window.user.id !== undefined && window.user.id !== null
      ? String(window.user.id).trim()
      : null;
  ensureUserRemoteAvatar(window.user);
  writeStoredUser(window.user);
  clearPendingSessionInvalidation();
  if (!window.user) {
    resetSpeakOnLogout();
  }
  notifyUserChange(window.user);
};

window.__premiumExpiryRefreshTimer = window.__premiumExpiryRefreshTimer || null;
if (!window.__premiumExpiryRefreshTimer) {
  window.__premiumExpiryRefreshTimer = setInterval(() => {
    if (typeof window.refreshCurrentUserPremiumState === 'function') {
      window.refreshCurrentUserPremiumState();
    }
  }, 60 * 1000);
}

const readStoredPushTokens = () => {
  try {
    const raw = window.localStorage.getItem(PUSH_TOKEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error('[push] error leyendo tokens almacenados', err);
    return [];
  }
};

const writeStoredPushTokens = (records) => {
  try {
    const safeRecords = Array.isArray(records) ? records : [];
    window.localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, JSON.stringify(safeRecords));
  } catch (err) {
    console.error('[push] error guardando tokens', err);
  }
};

const getCurrentPushUserId = () => {
  const direct =
    window.user && window.user.id !== undefined && window.user.id !== null
      ? String(window.user.id).trim()
      : '';
  if (direct) return direct;
  if (window.user_id !== undefined && window.user_id !== null) {
    const text = String(window.user_id).trim();
    if (text) return text;
  }
  return '';
};

const pickFirstString = (...values) => {
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value === undefined || value === null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return '';
};

const normalizeAppDeviceUuid = (value) => {
  const text = pickFirstString(value);
  if (!text) return '';
  const lowered = text.toLowerCase();
  if (lowered === 'undefined' || lowered === 'null' || lowered === 'n/a') return '';
  return text;
};

const buildAppDeviceContext = (extra = {}) => {
  const meta = window.appMeta && typeof window.appMeta === 'object' ? window.appMeta : {};
  const platform =
    window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
      ? window.Capacitor.getPlatform()
      : 'browser';
  const nativeInsets =
    (window.r34lp0w3r && window.r34lp0w3r.nativeSystemInsets) ||
    (window.r34lp0w3r && window.r34lp0w3r.nativeStatusBar) ||
    window.__lastNativeSystemInsetsInfo ||
    window.__lastNativeStatusBarInfo ||
    {};
  const appVersion = pickFirstString(
    meta.version,
    meta.appVersion,
    meta.versionName,
    meta.versionString,
    extra.app_version,
    extra.appVersion
  );
  const appBuild = pickFirstString(
    meta.build,
    meta.appBuild,
    meta.buildNumber,
    meta.versionCode,
    extra.app_build,
    extra.appBuild
  );
  return {
    uuid: normalizeAppDeviceUuid(extra.uuid || window.uuid || window.localStorage.getItem('uuid')),
    platform: pickFirstString(extra.platform, platform),
    os_name: pickFirstString(extra.os_name, extra.osName, nativeInsets.platform, platform),
    os_version: pickFirstString(extra.os_version, extra.osVersion, nativeInsets.osVersion),
    app_version: appVersion,
    app_build: appBuild,
    user_agent: pickFirstString(
      extra.user_agent,
      typeof navigator !== 'undefined' ? navigator.userAgent : ''
    ),
    source: pickFirstString(extra.source)
  };
};

window.buildAppDeviceContext = buildAppDeviceContext;

const normalizePushTokenType = (value, platformHint = '', sourceHint = '') => {
  const safePlatform = String(platformHint || '').trim().toLowerCase();
  const safeValue = String(value || sourceHint || '').trim().toLowerCase();
  if (safeValue === 'apns') return 'apns';
  if (safeValue === 'fcm') return 'fcm';
  if (safeValue === 'registration') {
    if (safePlatform === 'android') return 'fcm';
    if (safePlatform === 'ios') return 'apns';
  }
  if (safePlatform === 'android') return 'fcm';
  if (safePlatform === 'ios') return 'apns';
  return '';
};

const normalizePushTokenInput = (input) => {
  const source = input && typeof input === 'object' ? input : { token: input };
  const token = pickFirstString(source.token, source.value);
  if (!token) return null;
  const platform =
    pickFirstString(
      source.platform,
      window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
        ? window.Capacitor.getPlatform()
        : ''
    ).toLowerCase() || 'unknown';
  const tokenType = normalizePushTokenType(source.type, platform, source.source);
  const uuid = window.uuid || window.localStorage.getItem('uuid') || '';
  const userId = getCurrentPushUserId();
  if (!uuid && !userId) return null;
  return {
    key: `${tokenType || 'auto'}:${token}`,
    token,
    token_type: tokenType,
    platform,
    apns_environment: pickFirstString(source.apns_environment, source.apnsEnvironment),
    source: pickFirstString(source.source, 'push'),
    uuid,
    user_id: userId,
    destination: pickFirstString(source.destination, 'cursoingles'),
    app: 'cursoingles',
    updated_at: new Date().toISOString()
  };
};

const upsertStoredPushToken = (record) => {
  if (!record || !record.key) return;
  const current = readStoredPushTokens();
  const next = [];
  let replaced = false;
  for (const entry of current) {
    if (!entry || entry.key !== record.key) {
      next.push(entry);
      continue;
    }
    next.push({
      ...entry,
      ...record,
      synced_at: entry.synced_at || '',
      synced_user_id: entry.synced_user_id || ''
    });
    replaced = true;
  }
  if (!replaced) {
    next.push({
      ...record,
      synced_at: '',
      synced_user_id: ''
    });
  }
  writeStoredPushTokens(next);
};

const shouldSyncStoredPushToken = (record) => {
  if (!record || !record.token) return false;
  const currentUserId = getCurrentPushUserId();
  const expectedUserId = currentUserId || pickFirstString(record.user_id);
  const syncedUserId = pickFirstString(record.synced_user_id);
  const syncedAt = Date.parse(pickFirstString(record.synced_at));
  const updatedAt = Date.parse(pickFirstString(record.updated_at));
  if (!pickFirstString(record.uuid, window.uuid || window.localStorage.getItem('uuid') || '')) return false;
  if (!Number.isFinite(syncedAt)) return true;
  if (Number.isFinite(updatedAt) && updatedAt > syncedAt) return true;
  return expectedUserId !== syncedUserId;
};

const registerPushTokenRemote = async (record) => {
  if (!record || !record.token) return { ok: false, error: 'token_required' };
  const endpoint =
    (window.realtimeConfig && window.realtimeConfig.pushRegisterEndpoint) ||
    ((window.env === 'DEV' ? window.apiDEV : window.apiPRO) || 'https://api.curso-ingles.com') + '/realtime/push/register';
  const headers = { 'Content-Type': 'application/json' };
  const rtToken = (window.realtimeConfig && window.realtimeConfig.authToken) || '';
  if (rtToken) headers['x-rt-token'] = rtToken;
  const payload = {
    token: record.token,
    token_type: record.token_type,
    platform: record.platform,
    apns_environment: pickFirstString(record.apns_environment),
    source: record.source,
    destination: record.destination || 'cursoingles',
    uuid: pickFirstString(record.uuid, window.uuid || window.localStorage.getItem('uuid') || ''),
    user_id: getCurrentPushUserId() || pickFirstString(record.user_id),
    app: 'cursoingles'
  };
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data || data.ok === false) {
    return {
      ok: false,
      status: res.status,
      error: (data && (data.error || data.message)) || 'push_register_failed'
    };
  }
  return { ok: true, data };
};

let pushTokenSyncInFlight = false;
const flushStoredPushTokens = async () => {
  if (pushTokenSyncInFlight) return;
  if (window.navigator && window.navigator.onLine === false) return;
  const platform =
    window.Capacitor && typeof window.Capacitor.getPlatform === 'function'
      ? window.Capacitor.getPlatform()
      : 'browser';
  if (platform === 'browser' || platform === 'web') return;

  const records = readStoredPushTokens();
  if (!records.length) return;

  pushTokenSyncInFlight = true;
  try {
    const next = [];
    for (const entry of records) {
      if (!entry || !entry.token) continue;
      const normalized = normalizePushTokenInput(entry);
      if (!normalized) {
        next.push(entry);
        continue;
      }
      const merged = {
        ...entry,
        ...normalized
      };
      if (!shouldSyncStoredPushToken(merged)) {
        next.push(merged);
        continue;
      }
      try {
        const result = await registerPushTokenRemote(merged);
        if (result.ok) {
          next.push({
            ...merged,
            synced_at: new Date().toISOString(),
            synced_user_id: getCurrentPushUserId() || pickFirstString(merged.user_id)
          });
        } else {
          console.warn('[push] registro remoto fallido', result);
          next.push(merged);
        }
      } catch (err) {
        console.warn('[push] error registrando token remoto', err);
        next.push(merged);
      }
    }
    writeStoredPushTokens(next);
  } finally {
    pushTokenSyncInFlight = false;
  }
};

window.pushTokenReceived = (input) => {
  const record = normalizePushTokenInput(input);
  if (!record) return;
  syncRuntimePushTokenState(record);
  upsertStoredPushToken(record);
  flushStoredPushTokens();
};

window.flushPushTokenRegistrations = flushStoredPushTokens;

const hydrateRuntimePushTokensFromStorage = () => {
  try {
    const records = readStoredPushTokens();
    if (!records.length) return;
    const sorted = records
      .filter((entry) => entry && entry.token)
      .slice()
      .sort((a, b) => {
        const aTime = Date.parse(pickFirstString(a.updated_at, a.synced_at, ''));
        const bTime = Date.parse(pickFirstString(b.updated_at, b.synced_at, ''));
        return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
      });
    let merged = null;
    for (const entry of sorted.reverse()) {
      if (!entry || !entry.token) continue;
      const normalized = { ...entry };
      if (normalized.token_type === 'apns' && !isLikelyApnsToken(normalized.token)) {
        normalized.token_type = isLikelyFcmToken(normalized.token) ? 'fcm' : '';
      }
      if (merged) {
        syncRuntimePushTokenState({
          token: normalized.token,
          token_type: normalized.token_type,
          type: normalized.token_type,
          platform: normalized.platform,
          source: normalized.source,
          updated_at: normalized.updated_at || normalized.synced_at || ''
        });
      } else {
        merged = normalized;
        syncRuntimePushTokenState({
          token: normalized.token,
          token_type: normalized.token_type,
          type: normalized.token_type,
          platform: normalized.platform,
          source: normalized.source,
          updated_at: normalized.updated_at || normalized.synced_at || ''
        });
      }
    }
  } catch (err) {
    console.error('[push] error hidratando estado de tokens', err);
  }
};
hydrateRuntimePushTokensFromStorage();

window.addEventListener('app:user-change', () => {
  flushStoredPushTokens();
});

window.addEventListener('online', () => {
  flushStoredPushTokens();
});

setTimeout(() => {
  flushStoredPushTokens();
}, 1200);

const isAvatarS3Url = (url) =>
  typeof url === 'string' && url.includes('s3.amazonaws.com/') && url.includes('/avatars/');

const addAvatarCacheBust = (url) => {
  if (!isAvatarS3Url(url)) return url;
  const base = url.replace(/([?&])ts=\d+(&|$)/, (_, pre, post) => post ? pre : '').replace(/[?&]$/, '');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}ts=${Date.now()}`;
};

const addLocalCacheBust = (url) => {
  if (!url || typeof url !== 'string') return url;
  const [base, rawQuery] = url.split('?');
  const params = new URLSearchParams(rawQuery || '');
  params.set('ts', Date.now().toString());
  return `${base}?${params.toString()}`;
};

const applyAvatarCacheBust = (user) => {
  if (!user) return;
  if (user.image) {
    const nextImage = addAvatarCacheBust(String(user.image));
    if (nextImage !== user.image) {
      user.image = nextImage;
    }
  }
  if (user.image_local && typeof user.image_local === 'string' && user.image_local.startsWith('http')) {
    const nextLocal = addAvatarCacheBust(user.image_local);
    if (nextLocal !== user.image_local) {
      user.image_local = nextLocal;
    }
  }
};

const getCanonicalAvatarUrlFromFile = (userId, avatarFileName) => {
  const safeUserId = userId !== undefined && userId !== null ? String(userId).trim() : '';
  const safeAvatarFileName =
    typeof avatarFileName === 'string' ? avatarFileName.trim() : '';
  if (!safeAvatarFileName) return '';
  if (/^(https?:\/\/|data:image\/)/i.test(safeAvatarFileName)) {
    return safeAvatarFileName;
  }
  const initialsMatch = safeAvatarFileName.match(/^initials:([a-z0-9]{1,3}):([a-f0-9]{6})$/i);
  if (initialsMatch) {
    let initials = String(initialsMatch[1] || '')
      .replace(/[^a-z0-9]/gi, '')
      .toUpperCase()
      .slice(0, 3);
    let color = String(initialsMatch[2] || '')
      .replace(/[^a-f0-9]/gi, '')
      .toLowerCase()
      .slice(0, 6);
    if (!initials) initials = '?';
    color = color.padEnd(6, '7');
    const fontSize = initials.length >= 3 ? 42 : 54;
    const svg = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">',
      `<rect width="128" height="128" rx="64" fill="#${color}"/>`,
      `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700">${initials}</text>`,
      '</svg>'
    ].join('');
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }
  if (!safeUserId) return '';
  if (/^avatarv4\./i.test(safeAvatarFileName)) {
    return `https://s3.amazonaws.com/sk.assets/avatars/${safeUserId}/${safeAvatarFileName}`;
  }
  return `https://s3.amazonaws.com/sk.audios.dev/avatars/${safeUserId}/original/${safeAvatarFileName}`;
};

const AVATAR_COLORS = [
  '0f766e', '1d4ed8', '7c3aed', 'be185d', 'c2410c', '15803d', 'b45309', '334155'
];
const deriveUserInitials = (user) => {
  const first = String(user && user.first_name || '').trim();
  const last = String(user && user.last_name || '').trim();
  if (first && last) return (first[0] + last[0]).toUpperCase();
  const full = String(user && (user.name || first || last) || '').trim();
  if (full) {
    const parts = full.split(/[\s._-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts[0].length >= 2) return (parts[0][0] + parts[0][parts[0].length - 1]).toUpperCase();
    return parts[0][0].toUpperCase();
  }
  const emailLocal = String(user && user.email || '').split('@')[0];
  if (emailLocal) {
    const parts = emailLocal.split(/[._-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    if (parts[0].length >= 2) return (parts[0][0] + parts[0][parts[0].length - 1]).toUpperCase();
    if (parts[0]) return parts[0][0].toUpperCase();
  }
  return '?';
};
const buildFallbackAvatarSvg = (user) => {
  const initials = deriveUserInitials(user);
  const id = Math.abs(Number(user && user.id) || 0);
  const color = AVATAR_COLORS[id % AVATAR_COLORS.length] || AVATAR_COLORS[0];
  const fontSize = initials.length >= 3 ? 42 : 54;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">',
    `<rect width="128" height="128" rx="64" fill="#${color}"/>`,
    `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700">${initials}</text>`,
    '</svg>'
  ].join('');
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};
const ensureUserRemoteAvatar = (user) => {
  if (!user || typeof user !== 'object') return user;
  const avatarFileName =
    typeof user.avatar_file_name === 'string' ? user.avatar_file_name.trim() : '';
  const userId =
    user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
  const resolved = getCanonicalAvatarUrlFromFile(userId, avatarFileName) || buildFallbackAvatarSvg(user);
  // Preserve existing ?ts= cache-bust if present on the current image (only for remote URLs)
  const existingTs = typeof user.image === 'string'
    ? (user.image.match(/[?&]ts=(\d+)/) || [])[1] : null;
  user.image = (existingTs && !/^data:image\//i.test(resolved))
    ? resolved + (resolved.includes('?') ? '&' : '?') + 'ts=' + existingTs
    : resolved;
  return user;
};

const getCanonicalOriginalAvatarUrl = (user) => {
  if (!user || typeof user !== 'object') return '';
  const avatarFileName =
    typeof user.avatar_file_name === 'string' ? user.avatar_file_name.trim() : '';
  const userId =
    user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
  return getCanonicalAvatarUrlFromFile(userId, avatarFileName);
};

window.applyAvatarCacheBust = applyAvatarCacheBust;
window.addLocalCacheBust = addLocalCacheBust;

window.loadUser = () => {
  const storedFromSession = readSessionUser();
  const stored = storedFromSession || readLocalUser();
  if (stored) {
    window.user = normalizeUserPremiumState(stored);
    window.user_id =
      window.user && window.user.id !== undefined && window.user.id !== null
        ? String(window.user.id).trim()
        : null;
    ensureUserRemoteAvatar(window.user);
    applyAvatarCacheBust(window.user);
    writeStoredUser(window.user, { syncLocal: !storedFromSession });
  } else if (!window.user) {
    window.user = null;
    window.user_id = null;
  }
  notifyUserChange(window.user);
  if (window.user) {
    refreshUserAvatarLocal(window.user, { force: true });
  }
  return window.user;
};

const getUserAvatarRemoteCandidates = (user) => {
  if (!user) return [];
  ensureUserRemoteAvatar(user);
  const candidates = [];
  const pushCandidate = (url) => {
    const text = typeof url === 'string' ? url.trim() : '';
    if (!text || candidates.includes(text)) return;
    candidates.push(text);
  };
  pushCandidate(getCanonicalOriginalAvatarUrl(user));
  if (!user.image) return candidates;
  const raw = String(user.image);
  const isS3 = raw.includes('s3.amazonaws.com/');
  const hasAudios = raw.includes('sk.audios.dev');
  const hasAssets = raw.includes('sk.assets');
  if (isS3 && (hasAudios || hasAssets) && raw.includes('/avatars/')) {
    let assetsUrl = raw;
    let originalUrl = raw;
    if (hasAudios) {
      assetsUrl = raw.replace('sk.audios.dev', 'sk.assets').replace('/original/', '/');
      originalUrl = raw;
    } else {
      assetsUrl = raw;
      originalUrl = raw.replace('sk.assets', 'sk.audios.dev');
      if (!originalUrl.includes('/original/')) {
        originalUrl = originalUrl.replace(/\/avatars\/([^/]+)\//, '/avatars/$1/original/');
      }
    }
    const shouldPreferOriginal =
      hasAudios ||
      /\/original\//i.test(raw) ||
      /\/image\.(gif|png|jpe?g|webp)(\?|$)/i.test(raw);
    (shouldPreferOriginal ? [originalUrl, assetsUrl] : [assetsUrl, originalUrl]).forEach(pushCandidate);
  } else {
    pushCandidate(raw);
  }
  return candidates;
};

const getUserAvatarRemote = (user) => {
  const candidates = getUserAvatarRemoteCandidates(user);
  return candidates[0] || '';
};

window.getUserAvatarRemoteCandidates = getUserAvatarRemoteCandidates;

const getUserAvatarPath = (user) => {
  if (!user) return '';
  if (user.image_path) return user.image_path;
  if (user.id !== undefined && user.id !== null) {
    return `avatars/${user.id}.jpg`;
  }
  if (typeof user.image_local === 'string') {
    const match = user.image_local.match(/\/avatars\/[^/?#]+/);
    if (match) return match[0].replace(/^\//, '');
  }
  return '';
};

const buildUserIdentitySignature = (user) => {
  if (!user || typeof user !== 'object') return '';
  const id = user.id !== undefined && user.id !== null ? String(user.id).trim() : '';
  const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  const token = typeof user.token === 'string' ? user.token.trim() : '';
  return [id, email, token].join('::');
};

const isStillSameCurrentUser = (expectedSignature) => {
  if (!expectedSignature) return false;
  return buildUserIdentitySignature(window.user) === expectedSignature;
};

const refreshUserAvatarLocal = async (user, options = {}) => {
  const fs =
    window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.Filesystem : null;
  if (!fs || !user) return;

  const force = !!options.force;
  const expectedUserSignature = buildUserIdentitySignature(user);
  const directory = 'DATA';
  const path = getUserAvatarPath(user);
  if (!path) return;

  let localPath = '';
  let localUrl = '';

  try {
    await fs.stat({ path, directory });
    const { uri } = await fs.getUri({ path, directory });
    localUrl =
      window.Capacitor && typeof window.Capacitor.convertFileSrc === 'function'
        ? window.Capacitor.convertFileSrc(uri)
        : uri;
    localPath = localUrl;
    const bustedLocal = addLocalCacheBust(localUrl);
    if (!force && bustedLocal && (user.image_local !== bustedLocal || user.image_path !== path)) {
      user.image_local = bustedLocal;
      user.image_path = path;
      if (isStillSameCurrentUser(expectedUserSignature)) {
        window.setUser(user);
      }
    }
    if (!force) return;
  } catch (err) {
    // no-op
  }

  const remotes = getUserAvatarRemoteCandidates(user);
  if (!remotes.length) return;

  // If there are no real remote URLs (only data: SVG fallbacks), the user has no real avatar.
  // Skip the download/local-file path — using the stale local file would show a broken image.
  const hasRealRemote = remotes.some(r => /^https?:\/\//i.test(r));
  if (!hasRealRemote) {
    if (user.image_local || user.image_path) {
      user.image_local = '';
      user.image_path = '';
      if (isStillSameCurrentUser(expectedUserSignature)) {
        window.setUser(user);
      }
    }
    return;
  }

  if (window.navigator && window.navigator.onLine === false) {
    if (localUrl) {
      const bustedLocal = addLocalCacheBust(localUrl);
      if (bustedLocal && (user.image_local !== bustedLocal || user.image_path !== path)) {
        user.image_local = bustedLocal;
        user.image_path = path;
        window.setUser(user);
      }
    }
    return;
  }

  try {
    await fs.mkdir({ path: 'avatars', directory, recursive: true });
  } catch (err) {
    // no-op
  }

  let downloaded = false;
  for (const remote of remotes) {
    try {
      const uri = await download(remote, path, directory, { noCache: true });
      const local =
        window.Capacitor && typeof window.Capacitor.convertFileSrc === 'function'
          ? window.Capacitor.convertFileSrc(uri)
          : uri;
      if (local) {
        user.image_local = addLocalCacheBust(local);
        user.image_path = path;
        if (isStillSameCurrentUser(expectedUserSignature)) {
          window.setUser(user);
        }
      }
      downloaded = true;
      break;
    } catch (err) {
      // try next candidate
    }
  }
  if (!downloaded) {
    const fallbackRemote = remotes[0];
    if (force && fallbackRemote && user.image_local !== fallbackRemote) {
      user.image_local = fallbackRemote;
      if (isStillSameCurrentUser(expectedUserSignature)) {
        window.setUser(user);
      }
      return;
    }
    if (localUrl) {
      const bustedLocal = addLocalCacheBust(localUrl);
      if (bustedLocal && (user.image_local !== bustedLocal || user.image_path !== path)) {
        user.image_local = bustedLocal;
        user.image_path = path;
        if (isStillSameCurrentUser(expectedUserSignature)) {
          window.setUser(user);
        }
      }
      return;
    }
    if (localPath && (user.image_local !== localPath || user.image_path !== path)) {
      user.image_local = addLocalCacheBust(localPath);
      user.image_path = path;
      if (isStillSameCurrentUser(expectedUserSignature)) {
        window.setUser(user);
      }
    } else if (fallbackRemote && (user.image_local !== fallbackRemote || user.image_path !== path)) {
      user.image_local = fallbackRemote;
      user.image_path = path;
      if (isStillSameCurrentUser(expectedUserSignature)) {
        window.setUser(user);
      }
    }
  }
};

window.loadUser();

async function download(url, path, directory = 'DATA', options = {}) {
  console.log('>#[FS] download:', url, '->', directory + '/' + path);
  const fs =
    window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.Filesystem : null;
  if (!fs) throw new Error('Filesystem plugin no disponible');

  const fetchOptions = options && options.noCache ? { cache: 'no-store' } : undefined;
  const res = await fetch(url, fetchOptions);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const blob = await res.blob();
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  await fs.writeFile({ path, data: base64, directory, recursive: true });
  const { uri } = await fs.getUri({ path, directory });
  return uri; // usa Capacitor.convertFileSrc(uri) para mostrarlo en <img>
}


async function sendMail() {

  console.log(">#C02#> sendMail.");

  const platform = (window.r34lp0w3r && window.r34lp0w3r.platform) || 'unknown';
  const uuid = window.uuid || localStorage.getItem('uuid') || 'n/a';  
  const meta = window.appMeta || {};
  const version =
    meta.version || meta.appVersion || meta.versionName || meta.versionString || '';
  const build = meta.build || meta.appBuild || meta.buildNumber || meta.versionCode || '';
  const versionLabel = version && build ? `v${version} (${build})` : version ? `v${version}` : build ? `build ${build}` : 'v n/d';
  const storedUser = window.user || (typeof readStoredUser === 'function' ? readStoredUser() : null);
  let userRef = '';
  if (storedUser && storedUser.id !== undefined && storedUser.id !== null) {
    userRef = String(storedUser.id);
  } else if (window.user_id !== undefined && window.user_id !== null) {
    userRef = String(window.user_id);
  }

  const txtSubject = "I have commentaries.";
  const email = "contact@sokinternet.com";
  const subjectSuffix = `${uuid} ${versionLabel}${userRef ? ` ${userRef}` : ''}`;
  const subject = encodeURIComponent(`${txtSubject} (${subjectSuffix})`);
  const mailtoURL = `mailto:${email}?subject=${subject}`;

  console.log(">#C02#> sendMail (window.location.href='" + mailtoURL + "').");
  window.location.href = mailtoURL;

}

async function goWebLegal() {

  console.log(">#C02#> goWebLegal.");
  
  const url = "https://www.curso-ingles.com/en/support/legal-data";
  if (window.Capacitor) {
    console.log(">#C02#> goWebLegal (window.open(" + url + ", '_system')).");
    window.open(url, '_system'); // funciona en apps nativas
  } else {
    console.log(">#C02#> goWebLegal (window.open(" + url + ", '_blank')).");
    window.open(url, '_blank');  // para navegador
  }

}

function deviceId() {
  const context = buildAppDeviceContext();
  const pieces = [
    context.platform || 'unknown',
    context.os_version ? `os/${context.os_version}` : '',
    context.app_version ? `app/${context.app_version}` : '',
    context.app_build ? `build/${context.app_build}` : '',
    context.uuid || ''
  ].filter(Boolean);
  return pieces.join(' ');
}

async function doPost( endpoint, userInfo, data ) {
  console.log(">#C02#> doPost.");

  if (!data) data={};

  // Si endpoint contiene ya un '?', se pone el timestamp con '&', si no con '?'
  if (endpoint.indexOf("?")>-1)
    var char="&";
  else
    var char="?";

  // Timestamp
  const timestamp = Math.round(+new Date()/1000);
  data["timestamp"] = timestamp;
  // user_id & user_token
  if (userInfo)
  {
    let user_id = userInfo.id;
    let token = userInfo.token;
    data["user_id"] = userInfo.id;
    data["token"] = userInfo.token;
  }

  console.log(">#C02#> doPost. endpoint:", endpoint);          
  console.log(">#C02#> doPost. data: ",JSON.stringify(data));

  /*
  if (userInfo)
    var hash = CryptoJS.HmacSHA256(endpoint.toLowerCase()+"?timestamp="+timestamp+"&user_id="+user_id+"&token="+token, varGlobal.auth_key);
  else
    var hash = CryptoJS.HmacSHA256(endpoint.toLowerCase()+"?timestamp="+timestamp, varGlobal.auth_key);
  */
  var hash = "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";
  console.log(">#C02#> doPost. hash:", hash);  

  //var signature = CryptoJS.enc.Base64.stringify(hash);  
  var signature = hash;
  console.log(">#C02#> doPost. signature:", signature);

  const headers = {
    "Content-Type": "application/json",
    "Authorization": signature,
    "X-Platform": deviceId()
  };

  const url = varGlobal.apiURL + endpoint;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(data)
    });

    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch (err) {
        payload = text;
      }
    }

    const result = {
      ok: response.ok,
      status: response.status,
      data: payload
    };

    if (result.ok) {
      if (result.data && result.data.error) {
        console.log(">#C02#> doPost. error in data:", JSON.stringify(result.data.error));
        result.ok = false;
        if (typeof result.data.error === 'string' && result.data.error.includes('(002)')) {
          if (typeof window.requestSessionInvalidation === 'function') {
            window.requestSessionInvalidation('doPost', {
              endpoint,
              status: response.status,
              error: result.data.error,
              code: '002'
            });
          }
        }
      } else {
        console.log(">#C02#> doPost. success:", JSON.stringify(result));
      }
    } else {
      console.log(">#C02#> doPost. error:", JSON.stringify(result));
    }

    return result;
  } catch (err) {
    console.log(">#C02#> doPost. error:", err);
    return {
      ok: false,
      status: 0,
      error: err && err.message ? err.message : String(err)
    };
  }

}

async function syncDeviceSeen(source = 'startup', userInfo = null, eventMetadata = {}) {
  try {
    const metadata = eventMetadata && typeof eventMetadata === 'object' ? eventMetadata : {};
    const context = buildAppDeviceContext({ source, ...metadata });
    if (!context.uuid) return { ok: false, skipped: 'missing_uuid' };
    const data = {
      uuid: context.uuid,
      device_context: { ...context, ...metadata, source },
      device_event: source,
      timestamp: Math.round(+new Date() / 1000)
    };
    if (userInfo && userInfo.id !== undefined && userInfo.id !== null && userInfo.token) {
      data.user_id = userInfo.id;
      data.token = userInfo.token;
    }
    const response = await fetch(varGlobal.apiURL + '/v5/device/seen', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        'X-Platform': deviceId()
      },
      body: JSON.stringify(data)
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : {};
    if (response.ok && payload && payload.appConfig &&
        payload.appConfig.interstitialAds && typeof payload.appConfig.interstitialAds === 'object') {
      window.interstitialAdsBackendConfig = payload.appConfig.interstitialAds;
      window.interstitialAdsBackendAt = Date.now();
      window.dispatchEvent(new CustomEvent('app:interstitial-config-change'));
    }
    const result = { ok: response.ok && !(payload && payload.error), status: response.status, data: payload };
    if (!result.ok || (payload && payload.device_error)) {
      console.warn('[device] syncDeviceSeen response:', result);
    }
    return result;
  } catch (err) {
    console.warn('[device] syncDeviceSeen failed:', err);
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

window.syncDeviceSeen = syncDeviceSeen;


document.addEventListener('DOMContentLoaded', async function() {

  console.log(">#C00#> DOMContentLoaded >>>");

//arreglaStatusBar(); // Solo en iOS tiene efecto
//escondeStatusBar();


  const plugins = window.Capacitor && window.Capacitor.Plugins || {};
  console.log('>#C00#> Plugins disponibles:', JSON.stringify(Object.keys(plugins)));

  // Mostrar información del dispositivo (Viene del inicializador nativo de la app)
  mostrarR34lp0w3r();

  //
  ///// PushNotifications
  if (plugins.PushNotifications)
    ensurePushNotificationsInit()
  else
    console.log('>#C04#> PushNotifications no disponible.');
  /////
  //

  //
  ///// Magic links y callbacks nativos se registran a nivel global antes de DOMContentLoaded.
  if (typeof window.__drainPendingNativeOpenUrlsFallback === 'function') {
    window.__drainPendingNativeOpenUrlsFallback();
  }

  ///// Registrar los listeners de Capacitor.App
  if (plugins.App && typeof plugins.App.addListener === 'function') {
    console.log(">#C02#> Plugin App (loginSocial): 📲 Registrando listener appUrlOpen.");

    // Registrar el listener para appUrlOpen para manejar URLs con esquema app://
    plugins.App.addListener('appUrlOpen', async function(info) {
      console.log(">#C02#> Plugin App (loginSocial): 📥 appUrlOpen ACTIVADO con URL:", info.url);
      await window.__handleNativeOpenUrlFallback(info.url, 'appUrlOpen');
    });

    if (typeof plugins.App.getLaunchUrl === 'function') {
      try {
        const launchData = await plugins.App.getLaunchUrl();
        if (launchData && launchData.url) {
          console.log('>#C02#> Plugin App (loginSocial): getLaunchUrl detectó URL:', launchData.url);
          await window.__handleNativeOpenUrlFallback(launchData.url, 'getLaunchUrl');
        }
      } catch (err) {
        console.log('>#C02#> Plugin App (loginSocial): Error en getLaunchUrl:', err);
      }
    }

    // Registrar el listener appStateChange para pause y resume
    console.log(">#C02#> Plugin App: 📲 Registrando listener appStateChange.");
    plugins.App.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        console.log('--- Capacitor.Plugins.App.appStateChange: App resumed ---');
        if (typeof window.requestBadgeReset === 'function') {
          window.requestBadgeReset('appStateChange:resume');
        }
        if (typeof window.refreshCurrentUserPremiumState === 'function') {
          window.refreshCurrentUserPremiumState();
        }
      } else {
        console.log('--- Capacitor.Plugins.App.appStateChange: App paused ---');
        // Implementado en index.js
        if (window._trigger_pause) {
          console.log("|||||||||||||||| window._trigger_pause ||||||||||||||||")
          window._trigger_pause();
        }
      }
    });
  } else {
    console.log('>#C02#> loginSocial: Plugin App no disponible o sin método addListener.');
  }
  /////
  //

  //
  ///// Registrar los listeners de Capacitor.Network
  if (plugins.Network && typeof plugins.Network.addListener === 'function') {
    console.log(">#C02#> Plugin Network: 📲 Registrando listener networkStatusChange.");
    plugins.Network.addListener('networkStatusChange', status => {
      if (status.connected) {
        console.log('--- Capacitor.Plugins.Network.networkStatusChange: App connected ---');
        // Implementado en index.js
        if (window._trigger_online) {
          console.log("|||||||||||||||| window._online ||||||||||||||||")
          window._trigger_online();
        }
      } else {
        console.log('--- Capacitor.Plugins.Network.networkStatusChange: App disconnected ---');
        // Implementado en index.js
        if (window._trigger_offline) {
          console.log("|||||||||||||||| window._trigger_offline ||||||||||||||||")
          window._trigger_offline();
        }
      }
    });
  } else {
    console.log('>#C02#> loginSocial: Plugin Network no disponible o sin método addListener.');
  }
  /////
  //


  //
  ///// SplashScreen
  setTimeout(() => {    
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SplashScreen) {
      window.Capacitor.Plugins.SplashScreen.hide();
      console.log('>#C00.03#> Ocultando el splash.');
    } else {
      console.log('>#C00.03#> SplashScreen plugin no disponible.');
    }
  }, 500); // espera para que se note
  /////
  //


  //
  ///// eventos de Cordova.Plugins.Keyboard
  const Keyboard = plugins.Keyboard;
  const getRuntimePlatform = () => {
    const cap = window.Capacitor;
    if (cap && typeof cap.getPlatform === 'function') {
      return cap.getPlatform();
    }
    return (window.r34lp0w3r && window.r34lp0w3r.platform) || 'unknown';
  };
  const isLegacyAndroid = () =>
    Boolean(document.body && document.body.classList.contains('app-android-legacy-webview'));
  if (Keyboard) {
    Keyboard.addListener('keyboardWillShow', async (info) => {
      console.log(">#C00.04#> Cordova.Plugins.Keyboard.keyboardWillShow(info). info:",JSON.stringify(info));
    })

    Keyboard.addListener('keyboardDidShow', async info => {
      console.log(">#C00.04#> Cordova.Plugins.Keyboard.keyboardDidShow(info). info:",JSON.stringify(info));

      const platform = getRuntimePlatform();
      if (platform !== 'android') return;
      if (isLegacyAndroid()) return;

      // Se supone que no debería, pero viene en dp:
      const rawHeight = info && typeof info.keyboardHeight === 'number' ? info.keyboardHeight : 0;
      const keyboardHeightPx = Math.round(rawHeight * window.devicePixelRatio);
      console.log(`>#C00.04#> Redimensionando WebView ${keyboardHeightPx} px (${rawHeight} dp).`);

      const plugin =
        window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.P4w4Plugin : null;
      if (plugin && typeof plugin.resizeWebView === 'function') {
        await plugin.resizeWebView({ offset: keyboardHeightPx });
      }
      window.__keyboardHeight = keyboardHeightPx;
    })
    Keyboard.addListener('keyboardWillHide', async info => {
      console.log(">#C00.04#> Cordova.Plugins.Keyboard.keyboardWillHide(info). info:",JSON.stringify(info));

      const platform = getRuntimePlatform();
      if (platform !== 'android') return;
      if (isLegacyAndroid()) return;

      const offset = typeof window.__keyboardHeight === 'number' ? -window.__keyboardHeight : 0;
      console.log(`>#C00.04#> Restaurando WebView ${offset} px.`);
      const plugin =
        window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.P4w4Plugin : null;
      if (plugin && typeof plugin.resizeWebView === 'function') {
        await plugin.resizeWebView({ offset });
      }
      window.__keyboardHeight = 0;
    })

    Keyboard.addListener('keyboardDidHide', async info => {
      console.log(">#C00.04#> Cordova.Plugins.Keyboard.keyboardDidHide(info). info:",JSON.stringify(info));
    })
  }
  /////
  //


  //
  ///// Sólo para browser  
  ///// Lanzar evento deviceready() -> Aqui arriba hay un listener y en index.js está el de app.deviceready(), que también se disparará
  if ( !window.Capacitor )
  {
    (function () {
      
      //const yaLanzado = window._devicereadyLanzado || false;

      //const cordovaReal = typeof cordova === 'object' && typeof cordova.plugins === 'object';

      //if (!cordovaReal && !yaLanzado) {

        console.log(">>>>>")
        console.log(">>>>>")
        console.log('>>>>> [WEB] Lanzando evento deviceready() manualmente');
        console.log(">>>>>")
        console.log(">>>>>")

        //window._devicereadyLanzado = true;

        window.addEventListener('load', function () {
          setTimeout(() => {
            const evt = document.createEvent('Event');
            evt.initEvent('deviceready', true, true);
            document.dispatchEvent(evt);
          }, 100);
        });

      //}

    })();
  }
  /////
  //


  // Eliminar el número badge (notificaciones push) en iOS
  /////
  window.resetBadgeCount = function() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.P4w4Plugin ) {
      console.log(">#C00.05#> window.Capacitor.Plugins.P4w4Plugin.resetBadgeCount().");
      window.Capacitor.Plugins.P4w4Plugin.resetBadgeCount();
    } else {
      console.log(">#C00.05#> No existe window.Capacitor.Plugins.P4w4Plugin.resetBadgeCount().");
    }
  }
  if (typeof window.requestBadgeReset === 'function') {
    window.requestBadgeReset('boot');
  }
  /////
  //

  // En v5 se encarga init.js de lo que hacia la app angular.
  //app.initialize()

  console.log(">#C00#> DOMContentLoaded <<<");

})

document.addEventListener('deviceready', function() {
  try {
    console.log('>#C04#> deviceready: reintentando init de PushNotifications.');
    ensurePushNotificationsInit();
  } catch (err) {
    console.warn('>#C04#> deviceready push init error:', err);
  }
});
console.log(">#C00#> 006.001 _r34lp0w3r_.js <<<")
