export const ACTIVE_TAB_KEY = 'abbey_active_tab_v1';

export const abbeyTabHooks = {};

export const AbbeyNav = {
  hooks: abbeyTabHooks,
  switchTab(tabName) {
    const targetPanel = document.getElementById('tab-' + tabName);
    if (!targetPanel) tabName = 'labyrinth';
    const btns = document.querySelectorAll('.tab-btn[data-tab]');
    const panels = document.querySelectorAll('.tab-panel');
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-tab') === tabName);
    }
    for (let j = 0; j < panels.length; j++) {
      panels[j].classList.toggle('active', panels[j].id === 'tab-' + tabName);
    }
    try { localStorage.setItem(ACTIVE_TAB_KEY, tabName); } catch (e) {}
    const fn = AbbeyNav.hooks[tabName];
    if (typeof fn === 'function') {
      try { fn(); } catch (err) { console.error('Tab hook error (' + tabName + '):', err); }
    }
  }
};

export const onEnter = abbeyTabHooks;
export const switchTab = (name) => AbbeyNav.switchTab(name);

// Expose globals for compatibility with inline/external callers
window.abbeyTabHooks = abbeyTabHooks;
window.AbbeyNav = AbbeyNav;

export function initNav() {
  const btns = document.querySelectorAll('.tab-btn[data-tab]');
  for (let i = 0; i < btns.length; i++) {
    btns[i].addEventListener('click', function () {
      AbbeyNav.switchTab(this.getAttribute('data-tab'));
    });
  }
  const cp = document.getElementById('cloisterStatusPill');
  if (cp) cp.addEventListener('click', () => AbbeyNav.switchTab('cloister'));
  const bp = document.getElementById('belfryStatusPill');
  if (bp) bp.addEventListener('click', () => AbbeyNav.switchTab('belfry'));
  const hp = document.getElementById('hearthStatusPill');
  if (hp) hp.addEventListener('click', () => AbbeyNav.switchTab('hearth'));
  const chp = document.getElementById('chapelStatusPill');
  if (chp) chp.addEventListener('click', () => AbbeyNav.switchTab('chapel'));

  const jumpChips = document.querySelectorAll('.stat-chip[data-jump-tab]');
  for (let k = 0; k < jumpChips.length; k++) {
    jumpChips[k].addEventListener('click', function () {
      AbbeyNav.switchTab(this.getAttribute('data-jump-tab'));
    });
  }

  let savedTab = 'labyrinth';
  try { savedTab = localStorage.getItem(ACTIVE_TAB_KEY) || 'labyrinth'; } catch (e) {}
  if (savedTab && savedTab !== 'labyrinth') {
    setTimeout(() => AbbeyNav.switchTab(savedTab), 0);
  }
}
