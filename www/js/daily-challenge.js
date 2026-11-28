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

const normalizeResult = (value) => {
  const rounds = Number(value?.rounds);
  const firstTry = Number(value?.firstTry);
  const matchPercent = Number(value?.matchPercent);
  if (!Number.isInteger(rounds) || rounds <= 0 || !Number.isFinite(firstTry) || !Number.isFinite(matchPercent)) return null;
  return {
    rounds,
    firstTry: Math.max(0, Math.min(rounds, Math.round(firstTry))),
    matchPercent: Math.max(0, Math.min(100, Math.round(matchPercent)))
  };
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
  let result = null;
  try {
    const completedValue = localStorage.getItem(ownerKey(COMPLETED_KEY_PREFIX));
    if (completedValue && /^\d{4}-\d{2}-\d{2}$/.test(completedValue)) {
      completedToday = completedValue === localDate();
    } else if (completedValue) {
      const completed = JSON.parse(completedValue);
      completedToday = completed?.date === localDate();
      if (completedToday) result = normalizeResult(completed.result);
    }
    const pending = JSON.parse(localStorage.getItem(ownerKey(PENDING_KEY_PREFIX)) || 'null');
    const assigned = JSON.parse(localStorage.getItem(ownerKey(ASSIGNED_KEY_PREFIX)) || 'null');
    return {
      completedToday,
      result,
      pending: !completedToday && pending?.date === localDate() ? pending : null,
      assigned: assigned?.date === localDate() ? assigned : null
    };
  } catch { return { completedToday, result, pending: null, assigned: null }; }
}

export function setDailyChallengeAssignment(details) {
  try { localStorage.setItem(ownerKey(ASSIGNED_KEY_PREFIX), JSON.stringify({ ...details, date: localDate() })); } catch {}
}

export function setDailyChallengePending(details) {
  try { localStorage.setItem(ownerKey(PENDING_KEY_PREFIX), JSON.stringify({ ...details, date: localDate() })); } catch {}
}

export function markDailyChallengeCompleted(details) {
  try {
    const result = normalizeResult(details);
    localStorage.setItem(ownerKey(COMPLETED_KEY_PREFIX), result
      ? JSON.stringify({ date: localDate(), result })
      : localDate());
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
