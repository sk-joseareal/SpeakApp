const KEY = 'appv5:quick-map-enabled';
export const quickMapEnabled = () => localStorage.getItem(KEY) === '1';
export const QUICK_MAP_CHANGED = 'app:quick-map-changed';
export function setQuickMapEnabled(enabled) {
  localStorage.setItem(KEY, enabled ? '1' : '0');
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(QUICK_MAP_CHANGED));
}

const ART_KEY = 'appv5:quick-map-art';
const artStyles = ['objects', 'mascot'];
export function quickMapArt() {
  const style = localStorage.getItem(ART_KEY);
  return artStyles.includes(style) ? style : 'words';
}
export function setQuickMapArt(style) {
  localStorage.setItem(ART_KEY, artStyles.includes(style) ? style : 'words');
  window.dispatchEvent(new Event(QUICK_MAP_CHANGED));
}
const illustratedModules = {
  route1: ['module-1', 'module-2', 'module-3', 'module-4'],
  route2: ['module-5', 'module-6', 'module-7', 'module-8'],
  route3: ['module-9', 'module-10', 'module-11', 'module-12']
};
export function moduleIllustration(routeId, moduleId, fallback) {
  const style = quickMapArt();
  if (style === 'words' || !illustratedModules[routeId]?.includes?.(moduleId)) return fallback;
  return `assets/quick-practice/modules/${style}-${moduleId}.webp`;
}

export function quickMapState(routes, progress, unlocked) {
  const entries = routes.map((route, i) => {
    let available = unlocked[i];
    const modules = route.modules.map(module => {
      const tones = module.sessions.map(session => {
        const result = progress[`${route.id}:${session.id}`];
        if (!result?.completed) return 'unstarted';
        const total = Math.min(4, session.speak?.spelling?.words?.length || 0);
        if (total && result.firstTry >= total) return 'complete';
        return result.firstTry > 0 ? 'needs-practice' : 'failed';
      });
      const done = tones.length > 0 && !tones.includes('unstarted');
      const accessible = available && tones.length > 0;
      available = available && done;
      return { tones, done, accessible };
    });
    const completed = modules.filter(m => m.done).length;
    return { modules, completed, started: modules.some(m => m.tones.some(t => t !== 'unstarted')),
      done: completed === modules.length, unlocked: unlocked[i] };
  });
  const pending = entries.findIndex(entry => entry.unlocked && !entry.done);
  return { entries, open: pending < 0 ? entries.findIndex(entry => entry.unlocked) : pending };
}
