export const ACTIVE_TAB_KEY = 'abbey_active_tab_v1';

export const ICON_SPRITE = './assets/illuminated/icons/abbey-icons.svg';

export function spriteIcon(symbolId, fallbackText = '') {
  const classic = fallbackText ? `<span class="ico-classic" aria-hidden="true">${fallbackText}</span>` : '';
  const illum = `<svg class="abbey-icon ico-illum" viewBox="0 0 24 24" aria-hidden="true"><use href="${ICON_SPRITE}#${symbolId}"></use></svg>`;
  return `${classic}${illum}`;
}

export const WINGS = [
  {
    id: 'worship',
    label: 'Worship',
    icon: '✦',
    svgIcon: 'icon-celtic-cross',
    rooms: [
      { id: 'labyrinth', icon: '✦', svgIcon: 'icon-labyrinth', label: 'Labyrinth', title: 'Chartres Prayer Labyrinth', desc: 'Walk the 11-circuit unicursal stone path inward and home.' },
      { id: 'chapel', icon: '🕯', svgIcon: 'icon-candle', label: 'Chapel', title: 'The Chapel', desc: 'Kindle beeswax votive candles beneath the lit rose window.' },
      { id: 'stations', icon: '✠', svgIcon: 'icon-stations', label: 'Stations', title: 'Stations of the Cross', desc: 'Fourteen quiet pauses along the Way of the Cross.' },
      { id: 'rosary', icon: '📿', svgIcon: 'icon-rosary', label: 'Rosary', title: 'The Rosary', desc: 'Pray the five-decade crown or single-decade Irish Penal Rosary.' }
    ]
  },
  {
    id: 'craft',
    label: 'Craft',
    icon: '✒',
    svgIcon: 'icon-scriptorium',
    rooms: [
      { id: 'scriptorium', icon: '✒', svgIcon: 'icon-scriptorium', label: 'Scriptorium', title: 'The Scriptorium', desc: 'Illuminate 36 Insular plates with traditional mineral pigments.' },
      { id: 'windows', icon: '❖', svgIcon: 'icon-window', label: 'Windows', title: 'Stained-Glass Windows', desc: 'Restore 36 leaded cathedral panes by swapping and turning.' }
    ]
  },
  {
    id: 'grounds',
    label: 'Grounds',
    icon: '🌿',
    svgIcon: 'icon-ivy',
    rooms: [
      { id: 'cloister', icon: '🌿', svgIcon: 'icon-ivy', label: 'Cloister', title: 'The Cloister', desc: 'Living courtyard rain, surf, well ripples, and coastal birds.' },
      { id: 'belfry', icon: '🔔', svgIcon: 'icon-bell', label: 'Belfry', title: 'The Belfry', desc: 'Canonical Hours, bronze bells, chime games, and vigil timer.' },
      { id: 'hearth', icon: '🔥', svgIcon: 'icon-sunburst', label: 'Hearth', title: 'The Hearth', desc: 'Warm stone fire, wind hush, and traditional Clàrsach airs.' },
      { id: 'computus', icon: '☾', svgIcon: 'icon-moon', label: 'Computus', title: 'The Computus', desc: 'Lunar phases, Easter reckoning, and the eightfold Celtic wheel.' }
    ]
  },
  {
    id: 'study',
    label: 'Study',
    icon: '📖',
    svgIcon: 'icon-library',
    rooms: [
      { id: 'library', icon: '📖', svgIcon: 'icon-library', label: 'Library', title: 'The Library', desc: 'Monastic folios, craft references, prayers, and the Lorica.' },
      { id: 'cell', icon: '📜', svgIcon: 'icon-cell', label: 'Cell', title: 'The Cell', desc: 'Vellum Writing Desk and unlockables ledger.' }
    ]
  }
];

export const ROOM_TO_WING = {};
WINGS.forEach(w => {
  w.rooms.forEach(r => { ROOM_TO_WING[r.id] = w.id; });
});

export const abbeyTabHooks = {};

let activeWingId = 'worship';

function renderSubNav(wingId, activeTab) {
  const strip = document.getElementById('wingSubNav');
  if (!strip) return;
  const wing = WINGS.find(w => w.id === wingId) || WINGS[0];
  strip.innerHTML = wing.rooms.map(r => (
    `<button type="button" data-tab="${r.id}" class="tab-btn sub-pill-btn${r.id === activeTab ? ' active' : ''}">${spriteIcon(r.svgIcon, r.icon)} ${r.label}</button>`
  )).join('');
  strip.querySelectorAll('.tab-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      AbbeyNav.switchTab(btn.getAttribute('data-tab'));
    });
  });
}

function syncWingButtons(wingId) {
  document.querySelectorAll('.wing-btn[data-wing]').forEach(btn => {
    const isActive = btn.getAttribute('data-wing') === wingId;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });
}

function syncDirectoryActive(tabName) {
  document.querySelectorAll('.dir-room-btn[data-dir-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-dir-tab') === tabName);
  });
}

export function openDirectory() {
  const modal = document.getElementById('abbeyDirectoryModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  const mapBtn = document.getElementById('abbeyMapBtn');
  if (mapBtn) mapBtn.setAttribute('aria-expanded', 'true');
  const active = document.querySelector('.dir-room-btn.active');
  if (active) active.focus({ preventScroll: true });
}

export function closeDirectory() {
  const modal = document.getElementById('abbeyDirectoryModal');
  if (!modal) return;
  modal.classList.add('hidden');
  const mapBtn = document.getElementById('abbeyMapBtn');
  if (mapBtn) mapBtn.setAttribute('aria-expanded', 'false');
}

export const AbbeyNav = {
  hooks: abbeyTabHooks,
  wings: WINGS,
  openDirectory,
  closeDirectory,
  switchTab(tabName) {
    const targetPanel = document.getElementById('tab-' + tabName);
    if (!targetPanel) tabName = 'labyrinth';
    const wingId = ROOM_TO_WING[tabName] || 'worship';
    activeWingId = wingId;

    syncWingButtons(wingId);
    renderSubNav(wingId, tabName);
    syncDirectoryActive(tabName);

    const panels = document.querySelectorAll('.tab-panel');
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

function renderDirectoryGrid() {
  const body = document.getElementById('abbeyDirectoryBody');
  if (!body) return;
  body.innerHTML = WINGS.map(w => `
    <div class="dir-wing-group">
      <div class="dir-wing-head">${spriteIcon(w.svgIcon, w.icon)} ${w.label}</div>
      <div class="dir-room-grid">
        ${w.rooms.map(r => `
          <button type="button" class="dir-room-btn" data-dir-tab="${r.id}">
            <span class="dir-room-icon" aria-hidden="true">${spriteIcon(r.svgIcon, r.icon)}</span>
            <span class="dir-room-copy">
              <strong>${r.title}</strong>
              <small>${r.desc}</small>
            </span>
          </button>
        `).join('')}
      </div>
    </div>
  `).join('');

  body.querySelectorAll('.dir-room-btn[data-dir-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-dir-tab');
      AbbeyNav.switchTab(target);
      closeDirectory();
    });
  });
}

export function initNav() {
  // Wing bar buttons
  document.querySelectorAll('.wing-btn[data-wing]').forEach(btn => {
    btn.addEventListener('click', () => {
      const wingId = btn.getAttribute('data-wing');
      const wing = WINGS.find(w => w.id === wingId);
      if (!wing) return;
      if (wingId === activeWingId) return;
      AbbeyNav.switchTab(wing.rooms[0].id);
    });
  });

  // Rooms / Map button & Directory Modal
  renderDirectoryGrid();
  const mapBtn = document.getElementById('abbeyMapBtn');
  if (mapBtn) mapBtn.addEventListener('click', openDirectory);

  const closeDirBtn = document.getElementById('closeAbbeyDirectory');
  if (closeDirBtn) closeDirBtn.addEventListener('click', closeDirectory);

  const dirModal = document.getElementById('abbeyDirectoryModal');
  if (dirModal) {
    dirModal.addEventListener('click', (e) => {
      if (e.target === dirModal) closeDirectory();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dirModal && !dirModal.classList.contains('hidden')) {
      closeDirectory();
    }
  });

  // Status pills
  const cp = document.getElementById('cloisterStatusPill');
  if (cp) cp.addEventListener('click', () => AbbeyNav.switchTab('cloister'));
  const bp = document.getElementById('belfryStatusPill');
  if (bp) bp.addEventListener('click', () => AbbeyNav.switchTab('belfry'));
  const hp = document.getElementById('hearthStatusPill');
  if (hp) hp.addEventListener('click', () => AbbeyNav.switchTab('hearth'));
  const chp = document.getElementById('chapelStatusPill');
  if (chp) chp.addEventListener('click', () => AbbeyNav.switchTab('chapel'));

  // Progress stat chips
  const jumpChips = document.querySelectorAll('.stat-chip[data-jump-tab]');
  for (let k = 0; k < jumpChips.length; k++) {
    jumpChips[k].addEventListener('click', function () {
      AbbeyNav.switchTab(this.getAttribute('data-jump-tab'));
    });
  }

  // Initial wing + sub-pill render
  let savedTab = 'labyrinth';
  try { savedTab = localStorage.getItem(ACTIVE_TAB_KEY) || 'labyrinth'; } catch (e) {}
  if (!ROOM_TO_WING[savedTab]) savedTab = 'labyrinth';
  activeWingId = ROOM_TO_WING[savedTab];
  syncWingButtons(activeWingId);
  renderSubNav(activeWingId, savedTab);
  syncDirectoryActive(savedTab);

  if (savedTab && savedTab !== 'labyrinth') {
    setTimeout(() => AbbeyNav.switchTab(savedTab), 0);
  }
}
