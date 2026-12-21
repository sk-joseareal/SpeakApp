const key = 'pilot.mascot.a1';
let dispose;
let revision = 0;

export function mascotEnabled() {
  try { return localStorage.getItem(key) !== '0'; }
  catch { return true; }
}

export function setMascotEnabled(enabled) {
  localStorage.setItem(key, enabled ? '1' : '0');
  initMascotPilot();
}

export async function initMascotPilot() {
  const request = ++revision;
  dispose?.();
  dispose = null;
  if (!mascotEnabled()) return;
  try {
    const { mountMascots } = await import('./a1-motion.js?v=2');
    if (request === revision) dispose = mountMascots();
  } catch (error) {
    console.warn('A1 unavailable', error);
  }
}
