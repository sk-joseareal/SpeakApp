import { quickSoundPattern, practiceWords } from './data/quick-sounds.js?v=2';
import { QuickRound, extraEnabled } from './quick-round.js';
import { quickPools, quickCards } from './data/quick-pools.js';
import { quickPracticeAudio } from './data/quick-practice-audio.js';
import { getLocalizedContentField } from './data/training-data.js';
import { getSpeakSessionAudioPayload } from './data/speak-audio.js';
import { getPictogramAsset } from './data/pictogram-images.js?v=3bf8a42d3cff';
import { trackAnalyticsEvent } from './analytics.js';
import { renderAppHeader } from './components/app-header.js';
import { getHomeCopy } from './content/copy.js';

const PROGRESS_KEY = 'appv5:quick-practice-progress';
const INTRO_HIDDEN_KEY = 'appv5:quick-practice-intro-hidden';
const RESUME_KEY = 'appv5:quick-practice-resume';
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
  constructor(home, route, locale, selectedModule) {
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
    if (Number.isInteger(selectedModule) && this.modules[selectedModule]?.sessions?.length) {
      this.moduleIndex = selectedModule;
      const pending = this.sessions.findIndex(session => !this.isComplete(session));
      this.sessionIndex = Math.max(0, pending);
      // A voluntary review has its own pass and must leave the saved route cursor intact.
      this.manualReview = pending < 0;
      this.replaying = this.manualReview;
      this.replayed = new Set();
    } else {
      this.pickResumePoint();
    }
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
  get words() { return this.extra?.words ?? this.originalWords; }
  get originalWords() { return Array.isArray(this.session?.speak?.spelling?.words) ? practiceWords(this.session.id, this.session.speak.spelling.words.slice(0, 4)) : []; }
  copy(es, en) { return this.isSpanish ? es : en; }
  localized(item, field) { return getLocalizedContentField(item, field, this.locale) || ''; }
  progress(session = this.session) { return this.home.quickPracticeProgress[`${this.route.id}:${session?.id}`]; }
  isComplete(session) { return Boolean(this.progress(session)?.completed); }
  isPerfect(session) {
    const total = Math.min(4, session?.speak?.spelling?.words?.length || 0);
    const result = this.progress(session);
    return total > 0 && Boolean(result?.completed) && Number(result.firstTry) >= total;
  }
  soundLabel(session = this.session, format = value => value) {
    const focus = String(session?.speak?.focus || '').trim().toUpperCase();
    const anchor = String(session?.speak?.sound?.expected || '').trim().toUpperCase();
    return focus && anchor ? `${format(focus)} ${this.copy('de', 'in')} ${format(anchor)}` : format(this.localized(session, 'title'));
  }

  pickResumePoint() {
    const sessionsFor = (module) => Array.isArray(module?.sessions) ? module.sessions : [];
    const ownerId = this.home.getQuickPracticeAuth?.()?.id || '';
    const resumeKey = `${RESUME_KEY}:${ownerId}:${this.route.id}`;
    // A repeat pass tracks its own pending sessions without erasing scores.
    this.replaying = this.modules.every(module => sessionsFor(module).every(session => this.isComplete(session)));
    this.replayed = new Set();
    let savedResume = null;
    try { savedResume = JSON.parse(localStorage.getItem(resumeKey) || 'null'); } catch (_) {}
    if (savedResume?.routeId === String(this.route.id) && String(savedResume.ownerId || '') === ownerId) {
      const savedModuleIndex = this.modules.findIndex((module) => String(module.id) === String(savedResume.moduleId));
      const savedSessions = sessionsFor(this.modules[savedModuleIndex]);
      const savedSessionIndex = savedSessions.findIndex((session) => String(session.id) === String(savedResume.sessionId));
      if (this.replaying && savedResume.replaying && savedSessionIndex >= 0 &&
          savedResume.resetAt === (this.home._quickPracticeResetAt || 0)) {
        this.moduleIndex = savedModuleIndex;
        this.sessionIndex = savedSessionIndex;
        this.replayed = new Set(Array.isArray(savedResume.replayed) ? savedResume.replayed : []);
        return;
      }
      if (savedModuleIndex >= 0 && savedSessionIndex >= 0 && !this.isComplete(savedSessions[savedSessionIndex])) {
        this.moduleIndex = savedModuleIndex;
        this.sessionIndex = savedSessionIndex;
        this.saveResumePoint();
        return;
      }
    }
    const firstIncompleteModule = this.modules.findIndex((module) => {
      const sessions = sessionsFor(module);
      return sessions.length > 0 && sessions.some((session) => !this.isComplete(session));
    });
    const moduleIndex = firstIncompleteModule >= 0 ? firstIncompleteModule : 0;
    const sessions = sessionsFor(this.modules[moduleIndex]);
    const firstIncompleteSession = sessions.findIndex((session) => !this.isComplete(session));
    this.moduleIndex = moduleIndex;
    this.sessionIndex = firstIncompleteSession >= 0 ? firstIncompleteSession : 0;
    this.saveResumePoint();
  }

  saveResumePoint(module = this.module, session = this.session, replayed = [...this.replayed]) {
    if (this.manualReview || !this.route || !this.module || !this.session) return;
    const ownerId = this.home.getQuickPracticeAuth?.()?.id || '';
    const resumeKey = `${RESUME_KEY}:${ownerId}:${this.route.id}`;
    try {
      localStorage.setItem(resumeKey, JSON.stringify({ routeId: String(this.route.id), moduleId: String(module.id),
        sessionId: String(session.id), ownerId, replaying: this.replaying,
        resetAt: this.home._quickPracticeResetAt || 0, replayed }));
    } catch (_) {}
  }

  nextIncompleteSessionIndex() {
    return this.sessions.findIndex(session => this.replaying
      ? !this.replayed.has(session.id) : !this.isComplete(session));
  }

  nextModuleIndex() {
    if (this.manualReview) {
      const pending = this.modules.findIndex(module => module.sessions.some(session => !this.isComplete(session)));
      if (pending >= 0) return pending;
    }
    if (this.replaying) return this.modules.findIndex((module, index) =>
      index > this.moduleIndex && module.sessions?.length);
    return this.modules.findIndex((module, index) => index > this.moduleIndex &&
      (module.sessions || []).some((session) => !this.isComplete(session))
    );
  }

  getReviewDestination() {
    const sessionIndex = this.nextIncompleteSessionIndex();
    if (sessionIndex >= 0) return { type: 'session', sessionIndex };
    if (this.moduleJustCompleted) return { type: 'result' };
    const moduleIndex = this.nextModuleIndex();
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
    const key = String(word || '').trim().toLowerCase();
    const url = String(payload?.audio_url || quickPracticeAudio[key] || '').trim();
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
    if (from !== 'more') this.saveResumePoint();
    const pool = extraEnabled() && practiceWords(this.session?.id, quickPools[this.session?.id]);
    this.extra = pool && pool.length >= 8 && this.originalWords.every(word => pool.includes(word.toUpperCase()))
      ? new QuickRound(pool, this.home.getQuickPracticeAuth?.()?.id || '', this.session.id, this.home._quickPracticeResetAt || 0)
      : null;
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
    this.extra?.record(this.words[target], correct, this.attempt);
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
    const moduleWasComplete = this.sessions.length > 0 && this.sessions.every((session) => this.isComplete(session));
    this.home.quickPracticeProgress[`${this.route.id}:${this.session.id}`] = {
      completed: true,
      firstTry: this.extra || this.manualReview ? Math.max(this.progress()?.firstTry || 0, this.firstTry) : this.firstTry,
      lastPlayedAt: Date.now()
    };
    if (this.replaying) this.replayed.add(this.session.id);
    const pending = this.nextIncompleteSessionIndex();
    this.moduleJustCompleted = this.sessions.length > 0 && pending < 0;
    if (this.replaying) {
      if (pending >= 0) {
        this.saveResumePoint(this.module, this.sessions[pending]);
      } else {
        const next = this.modules[this.nextModuleIndex()] || this.modules[0];
        if (!this.extra) this.replayed.clear();
        this.saveResumePoint(next, next.sessions[0], []);
      }
    }
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.home.quickPracticeProgress)); } catch (_) {}
    this.home.syncQuickPracticeProgressToBackend();
    trackAnalyticsEvent('quick_session_completed', { session_id: this.session.id, first_try: this.firstTry });
    if (this.moduleJustCompleted && !moduleWasComplete) {
      const total = this.sessions.reduce((sum, item) => sum + (Number(this.progress(item)?.firstTry) || 0), 0);
      trackAnalyticsEvent('quick_module_completed', { module_id: this.module.id, first_try_total: total });
    }
    this.phase = this.moduleJustCompleted && !this.extra ? 'summary' : 'review';
    this.activeMark = null;
    this.wrong.clear();
    this.render();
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
      this.render();
      return;
    }
    if (destination.type === 'module') {
      this.moduleIndex = destination.moduleIndex;
      const sessions = this.modules[this.moduleIndex]?.sessions || [];
      const firstIncomplete = sessions.findIndex((session) => !this.isComplete(session));
      this.sessionIndex = firstIncomplete >= 0 ? firstIncomplete : 0;
      this.startSession('auto');
      return;
    }
    this.exit();
  }

  nextModule() {
    this.clearTimer();
    this.stopAudio();
    const nextIndex = this.nextModuleIndex();
    if (nextIndex < 0) {
      this.exit();
      return;
    }
    if (this.manualReview && this.modules[nextIndex].sessions.some(session => !this.isComplete(session))) {
      this.manualReview = false;
      this.pickResumePoint();
      this.startSession('auto');
      return;
    }
    this.replayed.clear();
    this.moduleIndex = nextIndex;
    const sessions = this.modules[this.moduleIndex]?.sessions || [];
    const firstIncomplete = sessions.findIndex((session) => !this.isComplete(session));
    this.sessionIndex = firstIncomplete >= 0 ? firstIncomplete : 0;
    this.startSession('auto');
  }

  selectSession(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.sessions.length || index === this.sessionIndex) return;
    this.clearTimer();
    this.stopAudio();
    this.sessionIndex = index;
    this.saveResumePoint();
    if (this.phase === 'intro') {
      this.render();
      return;
    }
    this.startSession('session-selected');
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

  reviewWord(word) {
    const pattern = quickSoundPattern(this.session.id, word);
    if (!pattern) return escapeHtml(word);
    return pattern.replace(/[A-Z]+|[a-z]+/g, (part, offset) => {
      const text = escapeHtml(word.slice(offset, offset + part.length));
      return part === part.toUpperCase() ? `<b class="qp7-sound">${text}</b>` : text;
    });
  }

  tile(word, index, review = false) {
    const replaced = word !== this.session?.speak?.spelling?.words?.[index];
    const asset = (this.extra || replaced) && quickCards[word] || getPictogramAsset(word);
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
      ${review ? `<strong>${this.reviewWord(word)}</strong><small>${escapeHtml(meaning)}</small><ion-icon class="qp7-review-speaker" name="volume-high" aria-hidden="true"></ion-icon>` : correct ? `<strong>${escapeHtml(word)}</strong>` : ''}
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
    const header = `<header class="qp7-header"><button type="button" data-qp7="exit" aria-label="${this.copy('Salir', 'Exit')}"><ion-icon name="close"></ion-icon></button><div class="qp7-header-center"><strong>${escapeHtml(name)}</strong><small class="qp7-session-label">${this.phase === 'intro' ? this.copy('Practica', 'Practise') : this.copy('Practicando', 'Practising')} <span>${escapeHtml(this.soundLabel())}</span></small><div class="qp7-chips">${chips}</div></div></header>`;
    const practiceCount = this.extra ? `${this.extra.discovered} ${this.copy('de', 'of')} ${this.extra.pool.length} ${this.copy('palabras practicadas', 'words practised')}` : '';
    let body = '';
    if (this.phase === 'intro') {
      const continuing = this.modules.some(module =>
        (module.sessions || []).some(session => this.isComplete(session))
      );
      const title = continuing
        ? this.copy('¡Vamos a seguir practicando!', "Let's keep practising!")
        : this.copy('¡Vamos a practicar los sonidos!', "Let's practise the sounds!");
      const lead = continuing ? this.copy('Continúas con', 'Continuing with') : this.copy('Empiezas por', 'Starting with');
      const action = continuing ? this.copy('Seguir', 'Continue') : this.copy('Empezar', 'Start');
      body = `<main class="qp7-panel qp7-intro"><div class="qp7-intro-center"><img class="qp7-avatar" src="assets/quick-practice/avatar-vamos.png" alt=""><h1>${title}</h1><p class="qp7-intro-start"><span>${lead}</span><strong>${escapeHtml(name)}</strong><span class="qp7-intro-session">${this.soundLabel(this.session, value => `<b>${escapeHtml(value)}</b>`)}</span></p><div class="qp7-steps"><span><span class="qp7-step-icon is-listen"><ion-icon name="volume-high"></ion-icon></span>${this.copy('Escucha', 'Listen')}</span><ion-icon class="qp7-step-arrow" name="arrow-forward"></ion-icon><span><span class="qp7-step-icon is-touch"><ion-icon name="hand-left"></ion-icon></span>${this.copy('Toca', 'Tap')}</span><ion-icon class="qp7-step-arrow" name="arrow-forward"></ion-icon><span><span class="qp7-step-icon is-correct"><ion-icon name="checkmark-circle-outline"></ion-icon></span>${this.copy('Acierta', 'Get it right')}</span></div><button type="button" class="qp7-primary" data-qp7="start">${action}</button></div></main>`;
    } else if (this.phase === 'game') {
      const target = this.order[this.round];
      const status = this.activeMark?.correct ? 'correct' : this.activeMark ? 'wrong' : this.playing ? 'listening' : 'ready';
      const message = status === 'correct' ? `${this.copy('¡Bien!', 'Well done!')} ${this.words[target]}` : status === 'wrong' ? this.copy('Casi. Prueba otra vez', 'Almost. Try again') : status === 'listening' ? this.copy('Escuchando…', 'Listening…') : this.copy('¿Qué palabra has oído?', 'Which word did you hear?');
      const statusIcon = status === 'ready'
        ? '<span class="qp7-status-dots" aria-hidden="true"><i></i><i></i><i></i></span>'
        : `<ion-icon name="${status === 'correct' ? 'checkmark' : status === 'wrong' ? 'close' : 'volume-high'}" aria-hidden="true"></ion-icon>`;
      body = `<main class="qp7-panel qp7-game"><div class="qp7-grid">${this.words.map((word, index) => this.tile(word, index)).join('')}</div><button class="qp7-listen${this.playing ? ' is-playing' : ''}" type="button" data-qp7="listen" aria-label="${this.copy('Oír otra vez', 'Listen again')}"${this.playing || this.activeMark?.correct ? ' disabled' : ''}><span class="qp7-listen-disc"><ion-icon name="volume-high" aria-hidden="true"></ion-icon></span><span>${this.copy('Escuchar', 'Listen')}</span></button><div class="qp7-status is-${status}" role="status" aria-live="polite"><span class="qp7-status-icon">${statusIcon}</span>${practiceCount ? `<div class="qp7-feedback"><strong>${escapeHtml(message)}</strong><small>${practiceCount}</small></div>` : `<strong>${escapeHtml(message)}</strong>`}</div></main>`;
    } else if (this.phase === 'review') {
      const destination = this.getReviewDestination();
      const nextLabel = destination.type === 'session'
        ? `${this.copy('Siguiente:', 'Next:')} ${this.soundLabel(this.sessions[destination.sessionIndex])}`
        : destination.type === 'result'
          ? this.copy('Ver resultados', 'See results')
          : destination.type === 'module'
            ? `${this.copy('Siguiente módulo:', 'Next module:')} ${this.localized(this.modules[destination.moduleIndex], 'title')}`
            : this.copy('Volver a las rutas', 'Back to routes');
      const more = this.extra ? `<button type="button" class="qp7-secondary" data-qp7="more">
        <ion-icon name="refresh" aria-hidden="true"></ion-icon>
        <span>${this.copy('Practicar 4 más', 'Practise 4 more')}</span>
      </button>` : '';
      body = `<main class="qp7-panel qp7-review${more ? ' qp7-expanded' : ''}">
        <div class="qp7-review-heading">
          <button type="button" class="qp7-review-audio" data-qp7="review-sound" aria-label="${escapeHtml(this.copy(`Escuchar ${this.soundLabel()}`, `Play ${this.soundLabel()}`))}"><ion-icon name="volume-high" aria-hidden="true"></ion-icon></button>
          <h1>${escapeHtml(this.soundLabel())}</h1>
        </div>
        <div class="qp7-grid">${this.words.map((word, index) => this.tile(word, index, true)).join('')}</div>
        <button type="button" class="qp7-primary" data-qp7="next">
          <span>${escapeHtml(nextLabel)}</span>
          <ion-icon name="arrow-forward" aria-hidden="true"></ion-icon>
        </button>
        ${more}
      </main>`;
    } else {
      const total = this.sessions.reduce((sum, session) => sum + (Number(this.progress(session)?.firstTry) || 0), 0);
      const max = this.sessions.reduce((sum, session) => sum + Math.min(4, session?.speak?.spelling?.words?.length || 0), 0);
      const allPerfect = this.sessions.length > 0 && this.sessions.every((session) => this.isPerfect(session));
      const nextModuleIndex = this.nextModuleIndex();
      const hasNextModule = nextModuleIndex >= 0;
      const nextModuleName = hasNextModule ? this.localized(this.modules[nextModuleIndex], 'title') : '';
      body = `<main class="qp7-panel qp7-summary"><img class="qp7-avatar" src="assets/quick-practice/avatar-trofeo.png" alt=""><h1>${hasNextModule ? this.copy('¡Módulo completado!', 'Module complete!') : this.copy('¡Ruta completada!', 'Route complete!')}</h1><h2>${escapeHtml(name)}</h2><div class="qp7-total${allPerfect ? ' is-good' : ' is-okay'}"><strong>${total} ${this.copy('de', 'of')} ${max}</strong><span>${this.copy('aciertos a la primera', 'first-try answers')}</span></div><div class="qp7-results">${this.sessions.map((session) => {
        const score = Number(this.progress(session)?.firstTry) || 0;
        const scoreTotal = Math.min(4, session?.speak?.spelling?.words?.length || 0);
        const perfect = scoreTotal > 0 && score >= scoreTotal;
        return `<div class="qp7-result${perfect ? ' is-good' : ' is-okay'}"><ion-icon name="${perfect ? 'checkmark-circle' : 'alert-circle'}"></ion-icon><span>${escapeHtml(this.soundLabel(session))}</span><strong>${score}/${scoreTotal}</strong></div>`;
      }).join('')}</div>${hasNextModule ? `<p class="qp7-next-module">${this.copy('Siguiente módulo', 'Next module')}<strong>${escapeHtml(nextModuleName)}</strong></p>` : ''}<div class="qp7-actions"><button type="button" class="qp7-primary" data-qp7="next-module">${hasNextModule ? this.copy('Seguir', 'Continue') : this.copy('Volver a las rutas', 'Back to routes')}</button>${hasNextModule ? `<button type="button" class="qp7-secondary" data-qp7="exit">${this.copy('Terminar por hoy', 'Finish for today')}</button>` : ''}</div></main>`;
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
    else if (action === 'start') this.startSession();
    else if (action === 'more' && this.phase === 'review' && this.extra) this.startSession('more');
    else if (action === 'answer') this.answer(index);
    else if (action === 'listen' && !this.playing && !this.activeMark?.correct) { this.replays += 1; this.playRound(); }
    else if (action === 'review-sound') {
      const expected = String(this.session?.speak?.sound?.expected || '').trim();
      if (expected) this.playWord(expected);
    }
    else if (action === 'review-word') {
      this.playWord(this.words[index]);
    } else if (action === 'next') this.nextSound();
    else if (action === 'next-module') this.nextModule();
  }
}
