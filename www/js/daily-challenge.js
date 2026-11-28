const ENABLED_KEY = 'appv5:daily-practice-enabled';
const COMPLETED_KEY_PREFIX = 'appv5:daily-practice-voice-completed:';
const PENDING_KEY_PREFIX = 'appv5:daily-practice-voice-pending:';
const ASSIGNED_KEY_PREFIX = 'appv5:daily-practice-assigned:';

export const DAILY_CHALLENGE_ENABLED_CHANGE_EVENT = 'app:daily-challenge-enabled-change';
export const DAILY_CHALLENGE_RESET_EVENT = 'app:daily-challenge-reset';

const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const ownerKey = (prefix) => {
  const id = window.user?.id;
  return `${prefix}${id === undefined || id === null ? 'guest' : String(id)}`;
};

export function isDailyChallengeEnabled() {
  try { return localStorage.getItem(ENABLED_KEY) === '1'; } catch { return false; }
}

export function setDailyChallengeEnabled(enabled) {
  try {
    if (enabled) localStorage.setItem(ENABLED_KEY, '1');
    else localStorage.removeItem(ENABLED_KEY);
  } catch {}
  window.dispatchEvent(new CustomEvent(DAILY_CHALLENGE_ENABLED_CHANGE_EVENT, { detail: { enabled: Boolean(enabled) } }));
}

export function getDailyChallengeState() {
  let completedToday = false;
  try {
    completedToday = localStorage.getItem(ownerKey(COMPLETED_KEY_PREFIX)) === localDate();
    const pending = JSON.parse(localStorage.getItem(ownerKey(PENDING_KEY_PREFIX)) || 'null');
    const assigned = JSON.parse(localStorage.getItem(ownerKey(ASSIGNED_KEY_PREFIX)) || 'null');
    return {
      completedToday,
      pending: !completedToday && pending?.date === localDate() ? pending : null,
      assigned: assigned?.date === localDate() ? assigned : null
    };
  } catch { return { completedToday, pending: null, assigned: null }; }
}

export function setDailyChallengeAssignment(details) {
  try { localStorage.setItem(ownerKey(ASSIGNED_KEY_PREFIX), JSON.stringify({ ...details, date: localDate() })); } catch {}
}

export function setDailyChallengePending(details) {
  try { localStorage.setItem(ownerKey(PENDING_KEY_PREFIX), JSON.stringify({ ...details, date: localDate() })); } catch {}
}

export function markDailyChallengeCompleted() {
  try {
    localStorage.setItem(ownerKey(COMPLETED_KEY_PREFIX), localDate());
    localStorage.removeItem(ownerKey(PENDING_KEY_PREFIX));
  } catch {}
  window.dispatchEvent(new CustomEvent('app:daily-challenge-complete'));
}

export function resetDailyChallenge() {
  try {
    localStorage.removeItem(ownerKey(COMPLETED_KEY_PREFIX));
    localStorage.removeItem(ownerKey(PENDING_KEY_PREFIX));
  } catch {}
  // Keep today's assigned session so testers can replay the same challenge.
  if (window.r34lp0w3r) window.r34lp0w3r.dailyPracticeChallenge = null;
  window.dispatchEvent(new CustomEvent(DAILY_CHALLENGE_RESET_EVENT));
}
