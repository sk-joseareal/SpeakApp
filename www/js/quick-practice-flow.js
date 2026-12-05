import { getLocalizedContentField } from './data/training-data.js';
import { getSpeakSessionAudioPayload } from './data/speak-audio.js';
import { getPictogramAsset } from './data/pictogram-images.js?v=3bf8a42d3cff';
import { trackAnalyticsEvent } from './analytics.js';
import { renderAppHeader } from './components/app-header.js';
import { getHomeCopy } from './content/copy.js';

const PROGRESS_KEY = 'appv5:quick-practice-progress';
const INTRO_HIDDEN_KEY = 'appv5:quick-practice-intro-hidden';
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const shuffle = (length) => {
  const values = Array.from({ length }, (_, index) => index);
  for (let index = values.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [values[index], values[other]] = [values[other], values[index]];
  }
  return values;
};

export class QuickPracticeFlow {
  constructor(home, route, locale) {
    this.home = home;
    this.route = route;
    this.locale = locale;
    this.phase = 'intro';
    this.moduleIndex = 0;
    this.sessionIndex = 0;
    this.order = [];
    this.round = 0;
    this.firstTry = 0;
    this.moduleJustCompleted = false;
    this.attempt = 0;
    this.replays = 0;
    this.wrong = new Set();
    this.activeMark = null;
    this.playing = false;
    this.timer = null;
    this.audio = null;
    this.audioToken = 0;
    this.reviewPaused = false;
    this.pickResumePoint();
    if (localStorage.getItem(INTRO_HIDDEN_KEY) === '1') {
      this.startSession('intro-skipped');
    } else {
      trackAnalyticsEvent('quick_session_start_shown', { session_id: this.session?.id || '' });
    }
  }

  get isSpanish() { return this.locale === 'es'; }
  get modules() { return Array.isArray(this.route.modules) ? this.route.modules : []; }
  get module() { return this.modules[this.moduleIndex]; }
  get sessions() { return Array.isArray(this.module?.sessions) ? this.module.sessions : []; }
  get session() { return this.sessions[this.sessionIndex]; }
  get words() { return Array.isArray(this.session?.speak?.spelling?.words) ? this.session.speak.spelling.words.slice(0, 4) : []; }
  copy(es, en) { return this.isSpanish ? es : en; }
  localized(item, field) { return getLocalizedContentField(item, field, this.locale) || ''; }
  progress(session = this.session) { return this.home.quickPracticeProgress[`${this.route.id}:${session?.id}`]; }
  isPerfect(session) {
    const total = Math.min(4, session?.speak?.spelling?.words?.length || 0);
    const result = this.progress(session);
    return total > 0 && Boolean(result?.completed) && Number(result.firstTry) >= total;
  }
  soundLabel(session = this.session) {
    const focus = String(session?.speak?.focus || '').trim().toUpperCase();
    const anchor = String(session?.speak?.sound?.expected || '').trim().toUpperCase();
    return focus && anchor ? `${focus} ${this.copy('de', 'in')} ${anchor}` : this.localized(session, 'title');
  }

  pickResumePoint() {
    const sessionsFor = (module) => Array.isArray(module?.sessions) ? module.sessions : [];
    const firstIncompleteModule = this.modules.findIndex((module) => {
      const sessions = sessionsFor(module);
      return sessions.length > 0 && sessions.some((session) => !this.isPerfect(session));
    });
    const moduleIndex = firstIncompleteModule >= 0 ? firstIncompleteModule : 0;
    const sessions = sessionsFor(this.modules[moduleIndex]);
    const firstIncompleteSession = sessions.findIndex((session) => !this.isPerfect(session));
    this.moduleIndex = moduleIndex;
    this.sessionIndex = firstIncompleteSession >= 0 ? firstIncompleteSession : 0;
  }

  nextIncompleteSessionIndex() {
    const candidates = [
      ...this.sessions.map((_, index) => index).filter((index) => index > this.sessionIndex),
      ...this.sessions.map((_, index) => index).filter((index) => index < this.sessionIndex)
    ];
    return candidates.find((index) => !this.isPerfect(this.sessions[index])) ?? -1;
  }

  nextIncompleteModuleIndex() {
    const candidates = [
      ...this.modules.map((_, index) => index).filter((index) => index > this.moduleIndex),
      ...this.modules.map((_, index) => index).filter((index) => index < this.moduleIndex)
    ];
    return candidates.find((index) =>
      (this.modules[index]?.sessions || []).some((session) => !this.isPerfect(session))
    ) ?? -1;
  }

  getReviewDestination() {
    const sessionIndex = this.nextIncompleteSessionIndex();
    if (sessionIndex >= 0) return { type: 'session', sessionIndex };
    if (this.moduleJustCompleted) return { type: 'result' };
    const moduleIndex = this.nextIncompleteModuleIndex();
    return moduleIndex >= 0 ? { type: 'module', moduleIndex } : { type: 'routes' };
  }

  stopAudio() {
    this.audioToken += 1;
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
    this.playing = false;
  }

  clearTimer() { if (this.timer) clearTimeout(this.timer); this.timer = null; }
  destroy() { this.clearTimer(); this.stopAudio(); }

  playWord(word, onFinish = () => {}, markPlaying = false) {
    this.stopAudio();
    const token = this.audioToken;
    const payload = getSpeakSessionAudioPayload('en', word);
    const url = String(payload?.audio_url || '').trim();
    if (!url) { onFinish(); return; }
    const audio = new Audio(url);
    this.audio = audio;
    this.playing = markPlaying;
    if (markPlaying) this.render();
    const finish = () => {
      if (this.audioToken !== token || this.audio !== audio) return;
      this.audio = null;
      this.playing = false;
      onFinish();
    };
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener('error', finish, { once: true });
    audio.play().catch(finish);
  }

  startSession(from = 'start') {
    this.clearTimer();
    this.stopAudio();
    if (!this.session || !this.words.length) {
      this.phase = 'intro';
      this.render();
      console.warn('[quick-practice] no valid target words for session', this.session?.id || 'missing-session');
      return;
    }
    this.order = shuffle(this.words.length);
    this.moduleJustCompleted = false;
    this.round = 0;
    this.firstTry = 0;
    this.attempt = 0;
    this.replays = 0;
    this.wrong.clear();
    this.activeMark = null;
    this.phase = 'game';
    trackAnalyticsEvent('quick_game_started', { session_id: this.session.id, from });
    this.render();
    this.playRound();
  }

  playRound() {
    if (this.phase !== 'game') return;
    const wordIndex = this.order[this.round];
    const word = Number.isInteger(wordIndex) ? this.words[wordIndex] : '';
    if (!word) {
      this.phase = 'intro';
      this.render();
      console.error('[quick-practice] missing target word', { sessionId: this.session?.id, round: this.round, order: this.order });
      return;
    }
    this.playWord(word, () => this.render(), true);
  }

  answer(index) {
    if (this.phase !== 'game' || this.playing || this.activeMark || this.wrong.has(index)) return;
    const target = this.order[this.round];
    this.attempt += 1;
    const correct = index === target;
    trackAnalyticsEvent('quick_answer', {
      session_id: this.session.id, target: String(this.words[target]), picked: String(this.words[index]),
      correct: correct ? 1 : 0, attempt: this.attempt, replays: this.replays
    });
    this.activeMark = { index, correct };
    if (correct) {
      if (this.attempt === 1) this.firstTry += 1;
      this.render();
      this.timer = setTimeout(() => this.advanceRound(), 1300);
    } else {
      this.wrong.add(index);
      this.render();
      this.timer = setTimeout(() => {
        this.activeMark = null;
        this.replays += 1;
        this.playRound();
      }, 600);
    }
  }

  advanceRound() {
    this.clearTimer();
    if (this.round + 1 < this.order.length) {
      this.round += 1;
      this.attempt = 0;
      this.wrong.clear();
      this.activeMark = null;
      this.render();
      this.timer = setTimeout(() => this.playRound(), 280);
      return;
    }
    const moduleWasComplete = this.sessions.length > 0 && this.sessions.every((session) => this.isPerfect(session));
    this.home.quickPracticeProgress[`${this.route.id}:${this.session.id}`] = {
      completed: true, firstTry: this.firstTry, lastPlayedAt: Date.now()
    };
    this.moduleJustCompleted = !moduleWasComplete && this.sessions.length > 0 &&
      this.sessions.every((session) => this.isPerfect(session));
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.home.quickPracticeProgress)); } catch (_) {}
    this.home.syncQuickPracticeProgressToBackend();
    trackAnalyticsEvent('quick_session_completed', { session_id: this.session.id, first_try: this.firstTry });
    this.phase = 'review';
    this.reviewPaused = false;
    this.activeMark = null;
    this.render();
    this.timer = setTimeout(() => this.nextSound(), 4000);
  }

  nextSound() {
    this.clearTimer();
    this.stopAudio();
    const destination = this.getReviewDestination();
    if (destination.type === 'session') {
      this.sessionIndex = destination.sessionIndex;
      this.startSession('auto');
      return;
    }
    if (destination.type === 'result') {
      this.phase = 'summary';
      const total = this.sessions.reduce((sum, item) => sum + (Number(this.progress(item)?.firstTry) || 0), 0);
      trackAnalyticsEvent('quick_module_completed', { module_id: this.module.id, first_try_total: total });
      this.render();
      return;
    }
    if (destination.type === 'module') {
      this.moduleIndex = destination.moduleIndex;
      const sessions = this.modules[this.moduleIndex]?.sessions || [];
      const firstIncomplete = sessions.findIndex((session) => !this.isPerfect(session));
      this.sessionIndex = firstIncomplete >= 0 ? firstIncomplete : 0;
      this.startSession('auto');
      return;
    }
    this.exit();
  }

  nextModule(repeat = false) {
    this.clearTimer();
    this.stopAudio();
    if (repeat) this.sessionIndex = 0;
    else {
      const nextIncomplete = this.nextIncompleteModuleIndex();
      if (nextIncomplete < 0) {
        this.exit();
        return;
      }
      this.moduleIndex = nextIncomplete;
      const sessions = this.modules[this.moduleIndex]?.sessions || [];
      const firstIncomplete = sessions.findIndex((session) => !this.isPerfect(session));
      this.sessionIndex = firstIncomplete >= 0 ? firstIncomplete : 0;
    }
    this.startSession(repeat ? 'start' : 'auto');
  }

  selectSession(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.sessions.length || index === this.sessionIndex) return;
    this.clearTimer();
    this.stopAudio();
    this.sessionIndex = index;
    if (this.phase === 'intro') {
      this.render();
      return;
    }
    this.startSession('session-selected');
  }

  selectModule(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.modules.length || index === this.moduleIndex) return;
    this.clearTimer();
    this.stopAudio();
    this.moduleIndex = index;
    const firstIncomplete = this.sessions.findIndex((session) => !this.isPerfect(session));
    this.sessionIndex = firstIncomplete >= 0 ? firstIncomplete : 0;
    if (this.phase === 'intro') {
      this.render();
      return;
    }
    this.startSession('module-selected');
  }

  exit() {
    trackAnalyticsEvent('quick_exit', {
      session_id: this.session?.id || '', phase: this.phase, round: this.round + 1
    });
    this.destroy();
    this.home._quickPracticeFlow = null;
    this.home.quickPracticeModuleView = null;
    this.home.classList.remove('qp7-active');
    this.home.closest('tabs-page')?.classList.remove('quick-practice-focus');
    this.home.render();
  }

  tile(word, index, review = false) {
    const asset = getPictogramAsset(word);
    const spelling = this.session?.speak?.spelling || {};
    const translated = Array.isArray(spelling.words_es) ? spelling.words_es[index] : '';
    const meaning = String((this.isSpanish && (asset.meaning || translated)) || (this.isSpanish ? word : asset.meaning || translated) || word).trim();
    const hasImage = Boolean(asset.src);
    const wrong = this.wrong.has(index);
    const selected = this.activeMark?.index === index;
    const correct = selected && this.activeMark.correct;
    const label = review
      ? this.copy(`Escuchar ${word}, ${meaning}`, `Listen to ${word}, ${meaning}`)
      : this.copy(`Opción: ${meaning}`, `Option: ${meaning}`);
    return `<button class="qp7-tile${review ? ' is-review-tile' : ''}${wrong ? ' is-wrong' : ''}${correct ? ' is-correct' : ''}${this.playing ? ' is-muted' : ''}" type="button" data-qp7="${review ? 'review-word' : 'answer'}" data-index="${index}" aria-label="${escapeHtml(label)}"${!review && (this.playing || this.activeMark?.correct || wrong) ? ' disabled' : ''}>
      ${selected || wrong ? `<span class="qp7-tile-mark" aria-hidden="true"><ion-icon name="${correct ? 'checkmark' : 'close'}"></ion-icon></span>` : ''}
      ${hasImage ? `<img src="${escapeHtml(asset.src)}" alt="" data-legacy-src="${escapeHtml(asset.legacySrc)}">` : `<span class="qp7-meaning">${escapeHtml(meaning)}</span>`}
      ${review ? `<strong>${escapeHtml(word)}</strong><small>${escapeHtml(meaning)}</small><ion-icon class="qp7-review-speaker" name="volume-high" aria-hidden="true"></ion-icon>` : correct ? `<strong>${escapeHtml(word)}</strong>` : ''}
    </button>`;
  }

  render() {
    const host = this.home;
    if (!host.isConnected) return;
    host.quickPracticeModuleView = { routeId: this.route.id, moduleIndex: this.moduleIndex, sessionIndex: this.sessionIndex, v7: true };
    host.classList.add('qp7-active');
    host.closest('tabs-page')?.classList.add('quick-practice-focus');
    let screen = host.querySelector('.qp7-screen');
    if (!screen) {
      host.innerHTML = `${renderAppHeader({ title: getHomeCopy(this.locale).planTitle, rewardBadgesId: 'home-reward-badges', locale: this.locale })}<ion-content class="qp7-content"><div class="qp7-screen"></div></ion-content>`;
      host.bindPlanHeroEvents();
      screen = host.querySelector('.qp7-screen');
      screen.addEventListener('click', (event) => this.onClick(event));
      screen.addEventListener('focusin', (event) => {
        if (this.phase !== 'review' || !event.target?.closest?.('.qp7-review')) return;
        this.clearTimer();
        this.reviewPaused = true;
        screen.querySelector('.qp7-primary.is-counting')?.classList.remove('is-counting');
      });
    }
    const localeLabel = this.locale.toUpperCase();
    const localeButton = host.querySelector('ion-header .app-locale-btn');
    if (localeButton) {
      localeButton.setAttribute('aria-label', localeLabel);
      const label = localeButton.querySelector('.app-locale-label');
      if (label) label.textContent = localeLabel;
    }
    const appTitle = host.querySelector('ion-header .app-toolbar-title');
    if (appTitle) appTitle.textContent = getHomeCopy(this.locale).planTitle;
    const name = this.localized(this.module, 'title');
    const chips = this.sessions.map((session, index) => {
      const sessionProgress = this.progress(session);
      const completed = Boolean(sessionProgress?.completed);
      const total = Math.min(4, session?.speak?.spelling?.words?.length || 0);
      const isLiveSession = index === this.sessionIndex && this.phase === 'game';
      const tone = completed && !isLiveSession ? (Number(sessionProgress.firstTry) >= total ? 'is-perfect' : Number(sessionProgress.firstTry) > 0 ? 'is-attempted' : 'is-failed') : '';
      const progress = isLiveSession
        ? (this.round + (this.activeMark?.correct ? 1 : 0)) / Math.max(1, this.order.length)
        : completed ? 1 : index === this.sessionIndex && this.phase === 'review' ? 1 : 0;
      const focus = String(session?.speak?.focus || index + 1).toUpperCase();
      return `<button type="button" class="qp7-chip${tone ? ` ${tone}` : ''}${index === this.sessionIndex ? ' is-active' : ''}" data-qp7="session" data-index="${index}" aria-pressed="${index === this.sessionIndex}" style="--qp7-progress:${progress * 100}%">${escapeHtml(focus)}${completed ? ' ✓' : ''}</button>`;
    }).join('');
    const routeName = this.localized(this.route, 'title');
    const header = `<header class="qp7-header"><button type="button" data-qp7="exit" aria-label="${this.copy('Salir', 'Exit')}"><ion-icon name="close"></ion-icon></button><div class="qp7-header-center"><small class="qp7-route-title">${escapeHtml(routeName)}</small><strong>${escapeHtml(name)}</strong><div class="qp7-chips">${chips}</div></div><div class="qp7-module-nav"><button type="button" data-qp7="module" data-index="${this.moduleIndex - 1}" aria-label="${this.copy('Módulo anterior', 'Previous module')}"${this.moduleIndex === 0 ? ' disabled' : ''}><ion-icon name="chevron-back"></ion-icon></button><span class="qp7-module-count">${this.moduleIndex + 1}/${this.modules.length}</span><button type="button" data-qp7="module" data-index="${this.moduleIndex + 1}" aria-label="${this.copy('Módulo siguiente', 'Next module')}"${this.moduleIndex >= this.modules.length - 1 ? ' disabled' : ''}><ion-icon name="chevron-forward"></ion-icon></button></div></header>`;
    let body = '';
    if (this.phase === 'intro') {
      body = `<main class="qp7-panel qp7-intro"><div class="qp7-intro-center"><img class="qp7-avatar" src="assets/quick-practice/avatar-vamos.png" alt=""><h1>${this.copy('¡Vamos a practicar los sonidos!', "Let's practise the sounds!")}</h1><p class="qp7-intro-start"><span>${this.copy('Empiezas por', 'Starting with')}</span><strong>${escapeHtml(this.soundLabel())}</strong></p><div class="qp7-steps"><span><span class="qp7-step-icon is-listen"><ion-icon name="volume-high"></ion-icon></span>${this.copy('Escucha', 'Listen')}</span><ion-icon class="qp7-step-arrow" name="arrow-forward"></ion-icon><span><span class="qp7-step-icon is-touch"><ion-icon name="hand-left"></ion-icon></span>${this.copy('Toca', 'Tap')}</span><ion-icon class="qp7-step-arrow" name="arrow-forward"></ion-icon><span><span class="qp7-step-icon is-correct"><ion-icon name="checkmark-circle-outline"></ion-icon></span>${this.copy('Acierta', 'Get it right')}</span></div><button type="button" class="qp7-primary" data-qp7="start">${this.copy('Empezar', 'Start')}</button><label class="qp7-intro-skip"><input type="checkbox" data-qp7="skip-intro">${this.copy('No volver a mostrar esta pantalla', 'Don’t show this screen again')}</label></div></main>`;
    } else if (this.phase === 'game') {
      const target = this.order[this.round];
      const status = this.activeMark?.correct ? 'correct' : this.activeMark ? 'wrong' : this.playing ? 'listening' : 'ready';
      const message = status === 'correct' ? `${this.copy('¡Bien!', 'Well done!')} ${this.words[target]}` : status === 'wrong' ? this.copy('Casi. Prueba otra vez', 'Almost. Try again') : status === 'listening' ? this.copy('Escuchando…', 'Listening…') : this.copy('¿Cuál has oído?', 'Which word did you hear?');
      const focus = String(this.session?.speak?.focus || '').trim().toUpperCase();
      const anchor = String(this.session?.speak?.sound?.expected || '').trim().toUpperCase();
      const soundName = focus && anchor
        ? `${escapeHtml(focus)} ${this.copy('de', 'in')} <em>${escapeHtml(anchor)}</em>`
        : escapeHtml(this.soundLabel());
      const statusIcon = status === 'ready'
        ? '<span class="qp7-status-dots" aria-hidden="true"><i></i><i></i><i></i></span>'
        : `<ion-icon name="${status === 'correct' ? 'checkmark' : status === 'wrong' ? 'close' : 'volume-high'}" aria-hidden="true"></ion-icon>`;
      body = `<main class="qp7-panel qp7-game"><button class="qp7-anchor" type="button" data-qp7="anchor" aria-label="${this.copy('Escuchar sonido', 'Listen to sound')} ${escapeHtml(this.soundLabel())}"${this.playing ? ' disabled' : ''}><span class="qp7-anchor-icon"><ion-icon name="volume-high" aria-hidden="true"></ion-icon></span><span class="qp7-anchor-label">${this.copy('Sonido', 'Sound')}</span><strong>${soundName}</strong></button><div class="qp7-grid">${this.words.map((word, index) => this.tile(word, index)).join('')}</div><button class="qp7-listen${this.playing ? ' is-playing' : ''}" type="button" data-qp7="listen" aria-label="${this.copy('Oír otra vez', 'Listen again')}"${this.playing || this.activeMark?.correct ? ' disabled' : ''}><span class="qp7-listen-disc"><ion-icon name="volume-high" aria-hidden="true"></ion-icon></span><span>${this.copy('Escuchar', 'Listen')}</span></button><div class="qp7-status is-${status}" role="status" aria-live="polite"><span class="qp7-status-icon">${statusIcon}</span><strong>${escapeHtml(message)}</strong></div></main>`;
    } else if (this.phase === 'review') {
      const destination = this.getReviewDestination();
      const nextLabel = destination.type === 'session'
        ? `${this.copy('Siguiente:', 'Next:')} ${this.soundLabel(this.sessions[destination.sessionIndex])}`
        : destination.type === 'result'
          ? this.copy('Ver resultados', 'See results')
          : destination.type === 'module'
            ? `${this.copy('Siguiente módulo:', 'Next module:')} ${this.localized(this.modules[destination.moduleIndex], 'title')}`
            : this.copy('Volver a las rutas', 'Back to routes');
      body = `<main class="qp7-panel qp7-review"><div class="qp7-review-heading"><span class="qp7-review-audio"><ion-icon name="volume-high" aria-hidden="true"></ion-icon></span><h1>${escapeHtml(this.soundLabel())}</h1></div><p class="qp7-review-score">${this.firstTry} ${this.copy('de', 'of')} ${this.order.length} ${this.copy('a la primera', 'on the first try')}</p><p class="qp7-hint">${this.copy('Toca para repasar', 'Tap to review')}</p><div class="qp7-grid">${this.words.map((word, index) => this.tile(word, index, true)).join('')}</div><button type="button" class="qp7-primary${this.reviewPaused ? '' : ' is-counting'}" data-qp7="next"><span>${escapeHtml(nextLabel)}</span></button></main>`;
    } else {
      const total = this.sessions.reduce((sum, session) => sum + (Number(this.progress(session)?.firstTry) || 0), 0);
      const max = this.sessions.reduce((sum, session) => sum + Math.min(4, session?.speak?.spelling?.words?.length || 0), 0);
      const allPerfect = this.sessions.length > 0 && this.sessions.every((session) => this.isPerfect(session));
      const hasNextModule = this.modules.some((module, index) => index !== this.moduleIndex &&
        (module.sessions || []).some((session) => !this.isPerfect(session))
      );
      body = `<main class="qp7-panel qp7-summary"><img class="qp7-avatar" src="assets/quick-practice/avatar-trofeo.png" alt=""><h1>${this.copy('¡Módulo completado!', 'Module complete!')}</h1><h2>${escapeHtml(name)}</h2><div class="qp7-total${allPerfect ? ' is-good' : ' is-okay'}"><strong>${total} ${this.copy('de', 'of')} ${max}</strong><span>${this.copy('aciertos a la primera', 'first-try answers')}</span></div><div class="qp7-results">${this.sessions.map((session) => {
        const score = Number(this.progress(session)?.firstTry) || 0;
        const scoreTotal = Math.min(4, session?.speak?.spelling?.words?.length || 0);
        const perfect = scoreTotal > 0 && score >= scoreTotal;
        return `<div class="qp7-result${perfect ? ' is-good' : ' is-okay'}"><ion-icon name="${perfect ? 'checkmark-circle' : 'alert-circle'}"></ion-icon><span>${escapeHtml(this.soundLabel(session))}</span><strong>${score}/${scoreTotal}</strong></div>`;
      }).join('')}</div><div class="qp7-actions"><button type="button" class="qp7-primary" data-qp7="next-module">${hasNextModule ? this.copy('Siguiente módulo', 'Next module') : this.copy('Volver a las rutas', 'Back to routes')}</button><button type="button" class="qp7-secondary" data-qp7="repeat">${this.copy('Repetir módulo', 'Repeat module')}</button></div></main>`;
    }
    screen.classList.toggle('is-intro', this.phase === 'intro');
    screen.classList.toggle('is-game', this.phase === 'game');
    screen.classList.toggle('is-review', this.phase === 'review');
    screen.classList.toggle('is-summary', this.phase === 'summary');
    screen.innerHTML = `${header}${body}`;
    screen.querySelectorAll('.qp7-tile img').forEach((image) => {
      const fallbackImage = () => {
        if (image.dataset.legacySrc && !image.dataset.legacyTried) {
          image.dataset.legacyTried = '1';
          image.src = image.dataset.legacySrc;
        } else {
          const fallback = document.createElement('span');
          fallback.className = 'qp7-meaning';
          fallback.textContent = image.closest('.qp7-tile')?.getAttribute('aria-label')?.replace(/^(Opción: |Option: |Escuchar |Listen to )/, '') || '';
          image.replaceWith(fallback);
        }
      };
      image.addEventListener('error', fallbackImage);
      if (image.complete && image.naturalWidth === 0) fallbackImage();
    });
  }

  onClick(event) {
    const button = event.target?.closest?.('[data-qp7]');
    if (!button) return;
    const action = button.dataset.qp7;
    const index = Number(button.dataset.index);
    if (action === 'exit') this.exit();
    else if (action === 'session') this.selectSession(index);
    else if (action === 'module') this.selectModule(index);
    else if (action === 'start') this.startSession();
    else if (action === 'skip-intro') {
      try {
        if (button.checked) localStorage.setItem(INTRO_HIDDEN_KEY, '1');
        else localStorage.removeItem(INTRO_HIDDEN_KEY);
      } catch (_) {}
    }
    else if (action === 'answer') this.answer(index);
    else if (action === 'listen' && !this.playing && !this.activeMark?.correct) { this.replays += 1; this.playRound(); }
    else if (action === 'anchor' && !this.playing) this.playWord(String(this.session?.speak?.sound?.expected || '').trim(), () => this.render(), true);
    else if (action === 'review-word') {
      this.clearTimer();
      this.reviewPaused = true;
      this.render();
      this.playWord(this.words[index]);
    } else if (action === 'next') this.nextSound();
    else if (action === 'next-module') this.nextModule();
    else if (action === 'repeat') this.nextModule(true);
  }
}
