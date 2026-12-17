// One pending marker per account, independent of score/progress deduplication.
export function createPracticeActivityReporter({ getUser, storage, post, schedule = setTimeout,
  cancel = clearTimeout, makeId = () => `${Date.now()}-${Math.random()}` }) {
  const prefix = 'appv5:pending-practice:';
  const active = new Set();
  let retry;
  const userId = user => /^[1-9]\d*$/.test(String(user?.id ?? '')) && user?.token ? String(user.id) : '';
  const read = key => { try { return JSON.parse(storage.getItem(key) || 'null'); } catch { return null; } };
  async function flush() {
    const user = getUser();
    const id = userId(user);
    if (!id || active.has(id)) return;
    const key = prefix + id;
    const pending = read(key);
    if (!pending) return;
    active.add(id);
    let saved = false;
    try {
      const result = await post(user, { kind: pending.kind });
      saved = result?.ok === true && !result?.data?.error;
      if (saved && read(key)?.id === pending.id) storage.removeItem(key);
    } catch { /* Keep the pending marker for reconnection or the next app start. */ }
    finally {
      active.delete(id);
      if (userId(getUser()) === id && read(key)) {
        cancel(retry);
        retry = schedule(() => { void flush(); }, saved ? 0 : 30000);
      }
    }
  }
  function record(kind) {
    if (!['training_word', 'training_phrase', 'free_practice'].includes(kind)) return;
    const id = userId(getUser());
    if (!id) return; // Anonymous practice must never migrate to a later account.
    try { storage.setItem(prefix + id, JSON.stringify({ id: makeId(), kind })); }
    catch { return; }
    void flush();
  }
  return { record, flush };
}

let reporter;
function getReporter() {
  if (!reporter && typeof window !== 'undefined') {
    reporter = createPracticeActivityReporter({ getUser: () => window.user,
      storage: window.localStorage,
      post: (user, payload) => window.doPost('/v5/practice/activity', user, payload) });
    window.addEventListener('online', () => { void reporter.flush(); });
    window.addEventListener('app:user-change', () => { void reporter.flush(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void reporter.flush();
    });
    void reporter.flush();
  }
  return reporter;
}
export const recordPracticeActivity = kind => getReporter()?.record(kind);
// Retry persisted activity on startup, even when the user does not practice again.
if (typeof window !== 'undefined') getReporter();
