import { resources, draw, poses } from './a1-render.js';

const selector = '.journey-plan-mascot-wrap > img.free-ride-mascot, #speak-hero-mascot, img.qp7-avatar';

function mount(img) {
  const parent = img.parentElement;
  const tab = img.closest('ion-tab');
  let activeTab = !tab || tab.getAttribute('aria-hidden') !== 'true';
  let entered = 0;
  const quick = img.matches('.qp7-avatar');
  const stage = parent.parentElement;
  const speak = img.closest('page-speak');
  const host = document.createElement('span');
  host.setAttribute('aria-hidden', 'true');
  if (quick) {
    host.className = 'qp7-avatar';
    host.style.cssText = 'display:block;mix-blend-mode:normal;margin-inline:auto';
  } else {
    host.style.cssText = 'position:absolute;inset:0;pointer-events:none;transform:scale(1.14)';
  }
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = resources + '<style>div,div svg{display:block;width:100%;height:100%}</style><div></div>';
  const frame = root.querySelector('div');
  const original = img.style.cssText;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'idle', start = 0, last = -Infinity, raf, visible = false;
  let previousTone = '', shown = false;

  function show(value) {
    if (shown === value) return;
    shown = value;
    if (value) {
      img.style.setProperty('display', 'none', 'important');
      img.after(host);
    } else {
      host.remove();
      img.style.cssText = original;
    }
  }

  function tick(ms) {
    raf = requestAnimationFrame(tick);
    if (ms - last < 40) return;
    last = ms;
    show(!parent.matches('.coach-avatar-bot,.coach-avatar-cat'));
    if (!shown) return;
    const t = ms / 1000;
    const play = next => {
      if (mode !== next) { mode = next; start = t; }
    };
    const tone = speak?.querySelector('.speak-score-line:not(.hint)')?.className || '';
    if (!quick && stage.querySelector('.is-speaking')) play('talk');
    else if (speak?.querySelector('#speak-record.is-recording')) play('listen');
    else if (tone && tone !== previousTone) play(/\b(good|okay)\b/.test(tone) ? 'right' : 'retry');
    else if (mode === 'talk' || mode === 'listen' || t - start >= poses[mode]?.[2]) play('idle');
    else if (!quick && mode === 'idle' && t - start > 20) play('wait');
    previousTone = tone;
    const age = t - start;
    // Follow the app's speech state, including local TTS and longer prompts.
    const voice = mode === 'talk' ? age % 3.1 : -5;
    frame.innerHTML = reduced.matches ? draw(0, -5, quick ? initial : 'idle', 1)
      // All idle movements share an eight-second cycle, including the three blinks.
      : draw((t - entered) % 8, voice, mode, mode === 'listen' ? age % poses.listen[2] : age);
    if (reduced.matches) cancelAnimationFrame(raf);
  }

  const initial = quick ? (parent.matches('.qp7-summary') ? 'win' : 'hello') : 'idle';
  function refresh() {
    cancelAnimationFrame(raf);
    if (!activeTab || !visible || document.hidden) return;
    mode = initial;
    entered = start = performance.now() / 1000;
    last = -Infinity;
    raf = requestAnimationFrame(tick);
  }
  function onTabChange(event) {
    if (!event.detail?.tab) return;
    activeTab = event.detail.tab === tab.getAttribute('tab');
    refresh();
  }
  if (tab) window.addEventListener('app:tab-change', onTabChange);
  const observer = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting;
    refresh();
  });
  observer.observe(parent);
  document.addEventListener('visibilitychange', refresh);
  reduced.addEventListener('change', refresh);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(raf);
    if (tab) window.removeEventListener('app:tab-change', onTabChange);
    reduced.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
    show(false);
  };
}

export function mountMascots() {
  const active = new Map();
  function scan(node) {
    const add = img => {
      if (img.isConnected && !active.has(img)) active.set(img, mount(img));
    };
    if (node.matches?.(selector)) add(node);
    node.querySelectorAll(selector).forEach(add);
  }
  const observer = new MutationObserver(records => {
    for (const [img, stop] of active) {
      if (!img.isConnected) { stop(); active.delete(img); }
    }
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
    }
  });
  scan(document);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    active.forEach(stop => stop());
    active.clear();
  };
}
