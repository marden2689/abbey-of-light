import { WINS } from '../data/windows-data.js';
/* ============================================================
 * 1. PERSISTENT STATE (localStorage) & STATS
 * ============================================================ */
export const STORAGE_KEY = 'abbey_of_light_sanctuary_v2';
 export const DEFAULT_CANDLES = Array.from({ length: 12 }, (_, i) => ({
 id: i,
 height: 58 + ((i * 11) % 24),
 lit: i === 0 || i === 2,
 note: i === 0 ? 'For stillness and gratitude today.' : (i === 2 ? 'For all who seek quiet rest.' : ''),
 time: (i === 0 || i === 2) ? 'Morning' : ''
 }));

 export function defaultState() {
 return {
 walks: 0,
 candles: DEFAULT_CANDLES.map(c => ({ ...c })),
 windowsRestored: [],
 windowsMasterwork: [],
 windowMode: 'swap',
 platesIlluminated: [],
 plateFills: {},
 stationsCompleted: 0,
 cloisterLevels: { master: 75, rain: 55, surf: 48, well: 42, wind: 40, organum: 36, accents: 45 },
 cloisterLivingWeather: true,
 vigilsCompleted: 0,
 silenceMinutes: 0,
 autoWalkPace: 'contemplative',
 hearthSettings: { fireVol: 60, harpVol: 55, windVol: 25, harpMode: 'dorian', harpPace: 'flowing', preset: '' },
 chapelSettings: { mountedWindow: 'rose', burnDown: true, roomTone: false, showLancets: false, totalKindled: 0 },
 scriptoriumSettings: { strokes: 0, gesso: false, shellGold: true, pace: 'contemplative', textMode: 'latin' },
 computusOverlay: 'both',
 computusClick: true,
 computusGaelic: true,
 bgTheme: 'twilight',
 labScheme: 'chartres',
 labBellEnabled: true,
 selectedBell: 'bronze',
 skipEntryDoors: false
 };
 }

 export function loadState() {
 try {
 const raw = localStorage.getItem(STORAGE_KEY);
 if (!raw) return defaultState();
 const p = JSON.parse(raw);
 const d = defaultState();
 return {
 walks: Number(p.walks) || 0,
 candles: (Array.isArray(p.candles) && p.candles.length === 12) ? p.candles : d.candles,
 windowsRestored: Array.isArray(p.windowsRestored) ? p.windowsRestored : [],
 windowsMasterwork: Array.isArray(p.windowsMasterwork) ? p.windowsMasterwork : [],
 windowMode: (p.windowMode === 'rotate' || p.windowMode === 'swap') ? p.windowMode : 'swap',
 platesIlluminated: Array.isArray(p.platesIlluminated) ? p.platesIlluminated : [],
 plateFills: (p.plateFills && typeof p.plateFills === 'object') ? p.plateFills : {},
 stationsCompleted: Number(p.stationsCompleted) || 0,
 cloisterLevels: { ...d.cloisterLevels, ...(p.cloisterLevels || {}) },
 cloisterLivingWeather: typeof p.cloisterLivingWeather === 'boolean' ? p.cloisterLivingWeather : true,
 vigilsCompleted: Number(p.vigilsCompleted) || 0,
 silenceMinutes: Number(p.silenceMinutes) || 0,
 autoWalkPace: ['still', 'contemplative', 'unrushed'].includes(p.autoWalkPace) ? p.autoWalkPace : 'contemplative',
 hearthSettings: (() => {
 const hs = (p.hearthSettings && typeof p.hearthSettings === 'object') ? p.hearthSettings : {};
 const modeMap = { evening: 'dorian', iona: 'mixolydian', still: 'aeolian' };
 const rawMode = modeMap[hs.harpMode] || hs.harpMode;
 const validModes = ['dorian', 'mixolydian', 'aeolian', 'pentatonic', 'sibheag', 'planxty', 'carolan', 'ashgrove', 'fannypower', 'eleanor', 'southwind', 'scarborough', 'foggydew', 'hewlett'];
 return {
 fireVol: Number.isFinite(Number(hs.fireVol)) ? Math.max(0, Math.min(100, Number(hs.fireVol))) : d.hearthSettings.fireVol,
 harpVol: Number.isFinite(Number(hs.harpVol)) ? Math.max(0, Math.min(100, Number(hs.harpVol))) : d.hearthSettings.harpVol,
 windVol: Number.isFinite(Number(hs.windVol)) ? Math.max(0, Math.min(100, Number(hs.windVol))) : d.hearthSettings.windVol,
 harpMode: validModes.includes(rawMode) ? rawMode : d.hearthSettings.harpMode,
 harpPace: ['still', 'flowing', 'lively'].includes(hs.harpPace) ? hs.harpPace : d.hearthSettings.harpPace,
 preset: typeof hs.preset === 'string' ? hs.preset : ''
 };
 })(),
 computusOverlay: ['both', 'liturgical', 'celtic'].includes(p.computusOverlay) ? p.computusOverlay : 'both',
 chapelSettings: {
 ...d.chapelSettings,
 ...(p.chapelSettings && typeof p.chapelSettings === 'object' ? p.chapelSettings : {})
 },
 scriptoriumSettings: {
 ...d.scriptoriumSettings,
 ...(p.scriptoriumSettings && typeof p.scriptoriumSettings === 'object' ? p.scriptoriumSettings : {})
 },
 computusClick: typeof p.computusClick === 'boolean' ? p.computusClick : true,
 computusGaelic: typeof p.computusGaelic === 'boolean' ? p.computusGaelic : true,
 bgTheme: typeof p.bgTheme === 'string' ? p.bgTheme : 'twilight',
 labScheme: typeof p.labScheme === 'string' ? p.labScheme : 'chartres',
 labBellEnabled: typeof p.labBellEnabled === 'boolean' ? p.labBellEnabled : true,
 selectedBell: typeof p.selectedBell === 'string' ? p.selectedBell : 'bronze',
 skipEntryDoors: Boolean(p.skipEntryDoors)
 };
 } catch (e) {
 return defaultState();
 }
 }

 export const appState = loadState();

 export function updateStats() {
 document.getElementById('statWalks').textContent = String(appState.walks);
 document.getElementById('statCandles').textContent = String(appState.candles.filter(c => c.lit).length);
 document.getElementById('statWindows').textContent = String(appState.windowsRestored.length);
 const wt = document.getElementById('statWindowsTotal');
 if (wt) wt.textContent = String(WINS.length);
 document.getElementById('statPlates').textContent = String(appState.platesIlluminated.length);
 document.getElementById('statStations').textContent = String(appState.stationsCompleted);
 document.getElementById('statVigils').textContent = String(appState.vigilsCompleted);
 document.getElementById('statSilenceMin').textContent = String(appState.silenceMinutes);
 }

 export function saveState() {
 try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) {}
 updateStats();
 if (typeof checkAllUnlocks === 'function') checkAllUnlocks(true);
 }

