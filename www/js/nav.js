let routerRef = null;
let resolveRouterReady = null;
const routerReadyPromise = new Promise((resolve) => {
  resolveRouterReady = resolve;
});

export const setRouter = (router) => {
  routerRef = router;
  if (typeof resolveRouterReady === 'function') {
    resolveRouterReady(router);
    resolveRouterReady = null;
  }
};

export const waitForRouterReady = () => routerRef ? Promise.resolve(routerRef) : routerReadyPromise;

export const goToHome = async (direction = 'forward') => {
  if (!routerRef) return;
  return routerRef.push('/tabs', direction);
};

export const goToSpeak = async (direction = 'forward') => {
  if (!routerRef) return;
  return routerRef.push('/speak', direction);
};

export const ensureInitialHash = () => {
  const hash = window.location.hash.replace('#', '');

  // Redirect non-app hashes (diagnostics, login, empty) to /tabs.
  if (!hash || hash === '/' || hash === '/diagnostics' || hash === '/login') {
    window.location.hash = '/tabs';
    return;
  }

  if (hash === '/onboarding') {
    window.location.hash = '/tabs';
  }
};
