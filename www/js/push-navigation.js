import { goToHome, goToSpeak, waitForRouterReady } from './nav.js';
import { ensureTrainingData, getRoutes, setSelection } from './data/training-data.js';
import { ensureReferenceData } from './data/reference-data.js';
import { ensureReferenceTestsData, getReferenceTestsForSelection } from './data/reference-tests.js';

const allowedTabs = new Set(['home', 'freeride', 'reference', 'chat', 'tu']);
let queuedDestination = null;
let uiReady = false;
let processing = false;

const asText = (value) => String(value === undefined || value === null ? '' : value).trim();

const parseDestination = (raw) => {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch (_) { return null; }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const type = asText(raw.type);
  if (!['tab', 'practice_phrase', 'training_session', 'training_word', 'training_phrase', 'learn_lesson', 'learn_test'].includes(type)) return null;
  const result = { type };
  ['tab', 'routeId', 'moduleId', 'sessionId', 'word', 'phrase', 'courseCode', 'unitCode', 'lessonCode', 'testKey']
    .forEach((key) => { if (typeof raw[key] === 'string') result[key] = raw[key].trim().slice(0, 160); });
  if (type === 'tab' && !allowedTabs.has(result.tab)) return null;
  return result;
};

const selectTab = async (tab) => {
  let tabs = document.querySelector('tabs-page ion-tabs');
  const deadline = Date.now() + 8000;
  while (!tabs && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    tabs = document.querySelector('tabs-page ion-tabs');
  }
  if (!tabs || typeof tabs.select !== 'function') return false;
  try {
    await tabs.select(tab);
    return true;
  } catch (_) {
    return false;
  }
};

const findTrainingLocation = async (destination) => {
  await ensureTrainingData();
  for (const route of getRoutes()) {
    if (String(route.id) !== destination.routeId) continue;
    for (const module of route.modules || []) {
      if (String(module.id) !== destination.moduleId) continue;
      const session = (module.sessions || []).find((item) => String(item.id) === destination.sessionId);
      if (session) return { route, module, session };
    }
  }
  return null;
};

const navigate = async (destination) => {
  const target = parseDestination(destination);
  if (!target) return false;
  await waitForRouterReady();
  const runtime = window.r34lp0w3r = window.r34lp0w3r || {};

  if (target.type === 'tab') {
    await goToHome('root');
    const opened = await selectTab(target.tab);
    if (opened) window.trackAnalyticsEvent?.('push_deep_link_open', { destination_type: 'tab', tab: target.tab });
    return opened;
  }

  if (target.type === 'practice_phrase') {
    const phrase = asText(target.phrase);
    if (!phrase || (phrase.match(/\S+/g) || []).length > 10) return false;
    await goToHome('root');
    const opened = await selectTab('freeride');
    if (!opened) return false;
    const page = document.querySelector('page-free-ride');
    if (!page || typeof page.applySavedPhraseText !== 'function') return false;
    if (page.state?.isRecording || page.state?.isTranscribing) return false;
    page.applySavedPhraseText(phrase);
    window.trackAnalyticsEvent?.('push_deep_link_open', { destination_type: target.type });
    return true;
  }

  if (['training_session', 'training_word', 'training_phrase'].includes(target.type)) {
    const entry = await findTrainingLocation(target);
    if (!entry) return false;
    const words = entry.session.speak?.spelling?.words || [];
    if (target.type === 'training_word' && (!target.word || !words.includes(target.word))) return false;
    if (target.type === 'training_phrase' && !entry.session.speak?.sentence) return false;
    await goToHome('root');
    setSelection({ routeId: target.routeId, moduleId: target.moduleId, sessionId: target.sessionId });
    runtime.speakStartStep = target.type === 'training_word' ? 'spelling' : target.type === 'training_phrase' ? 'sentence' : null;
    runtime.speakStartWord = target.type === 'training_word' ? target.word : null;
    runtime.speakReturnToReview = false;
    await goToSpeak('forward');
    window.trackAnalyticsEvent?.('push_deep_link_open', { destination_type: target.type });
    return true;
  }

  await ensureReferenceData();
  const { getReferenceCourses } = await import('./data/reference-data.js');
  const course = getReferenceCourses().find((item) => String(item.code) === target.courseCode);
  const unit = course?.unidades?.find((item) => String(item.code) === target.unitCode);
  const lesson = unit?.lecciones?.find((item) => String(item.code) === target.lessonCode);
  if (!course || !unit || !lesson) return false;
  if (target.type === 'learn_test') {
    if (!/^(unit|lesson):[A-Za-z0-9_-]+$/.test(target.testKey || '')) return false;
    await ensureReferenceTestsData();
    const { allTests } = getReferenceTestsForSelection(target);
    const testExists = allTests.some(({ scope, test }) => `${scope}:${test.code}` === target.testKey);
    if (!testExists) return false;
  }
  await goToHome('root');
  runtime.referenceDeepLink = {
    courseCode: target.courseCode,
    unitCode: target.unitCode,
    lessonCode: target.lessonCode,
    tab: target.type === 'learn_test' ? 'tests' : 'content',
    ...(target.type === 'learn_test' ? { testKey: target.testKey } : {})
  };
  const opened = await selectTab('reference');
  if (!opened) return false;
  requestAnimationFrame(() => {
    const page = document.querySelector('page-reference');
    if (typeof page?.render === 'function') page.render();
  });
  window.trackAnalyticsEvent?.('push_deep_link_open', { destination_type: target.type });
  return true;
};

const flush = async () => {
  if (!uiReady || processing || !queuedDestination) return;
  const destination = queuedDestination;
  queuedDestination = null;
  processing = true;
  try {
    const opened = await navigate(destination);
    if (!opened) console.warn('[push-navigation] Destino recibido no válido o no disponible.');
  } catch (error) {
    console.warn('[push-navigation] No se pudo abrir el destino push:', error);
  } finally {
    processing = false;
  }
};

window.addEventListener('app:push-open', (event) => {
  const data = event?.detail?.data || {};
  queuedDestination = parseDestination(data.speakapp_destination);
  window.__pendingPushDestination = null;
  flush();
});
window.addEventListener('app:ui-ready', () => {
  uiReady = true;
  const pending = window.__pendingPushDestination;
  window.__pendingPushDestination = null;
  if (pending) queuedDestination = parseDestination(pending);
  flush();
}, { once: true });

