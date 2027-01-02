import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { audioCtx, chimesEnabled, ensureAudio, playChime, getActiveBellProfile, synthesizeBell, onMuteChange, AbbeyShared } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { applyAntiqueGlassPass, buildSvgGlassDefs, buildSvgSeedOverlay, buildSvgStoneEmbrasure, LEAD_DARK, LEAD_HI } from '../core/stained-glass.js';
import { emitGardenEvent } from '../core/garden-events.js';
import { WINS, WINDOW_CHAPTERS } from '../data/windows-data.js';
import { getTaperCount, consumeTaper, onTaperChange, setPendingApiaryGame } from '../core/taper-economy.js';

 /* ============================================================
 * 4. TAB 2 — THE CHAPEL (12 BEESWAX CANDLES & ROSE WINDOW)
 * ============================================================ */
 export function initChapel() {
 let editingCandleId = null;
 let selectedTheme = 'beeswax';
 let selectedBurnHours = 24;
 const burnedOutIds = new Set();
 let snuffConfirming = false;
 let litanyActive = false;
 let litanyIdx = 0;
 let litanyPauseTimer = null;
 let draftPulseActive = false;
 let roomToneNodes = null;
 let roomToneGain = null;
 const smokeQueue = new Set();

 const THEMES = [
 { id: 'beeswax', label: 'Silent', color: 'transparent', dot: '#ead6b3' },
 { id: 'gratitude', label: 'Gratitude', color: '#e0a826', dot: '#e0a826' },
 { id: 'peace', label: 'Peace', color: '#22427c', dot: '#3f69b5' },
 { id: 'healing', label: 'Healing', color: '#1e6b4f', dot: '#2f9670' },
 { id: 'strength', label: 'Strength', color: '#c43e22', dot: '#e05a3c' },
 { id: 'memory', label: 'Remembrance', color: '#6a2e63', dot: '#994790' }
 ];
 const THEME_MAP = Object.fromEntries(THEMES.map(t => [t.id, t]));

 function ensureChapelSettings() {
 if (!appState.chapelSettings || typeof appState.chapelSettings !== 'object') {
 appState.chapelSettings = { mountedWindow: 'rose', burnDown: true, roomTone: false, showLancets: false, totalKindled: 0 };
 }
 return appState.chapelSettings;
 }

 function getCanonicalHourName(dt = new Date()) {
 const h = dt.getHours();
 if (h < 4) return 'Matins';
 if (h < 6) return 'Lauds';
 if (h < 9) return 'Prime';
 if (h < 12) return 'Terce';
 if (h < 15) return 'Sext';
 if (h < 17) return 'None';
 if (h < 20) return 'Vespers';
 return 'Compline';
 }

 function stampNow() {
 const now = new Date();
 const ds = now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
 return `${ds} • ${getCanonicalHourName(now)}`;
 }

 // Procedural physical audio: taper strike + soft flame whoosh
 function playCandleLightSound() {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const len = Math.floor(ctx.sampleRate * 0.22);
 const buf = ctx.createBuffer(1, len, ctx.sampleRate);
 const d = buf.getChannelData(0);
 for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
 const src = ctx.createBufferSource();
 src.buffer = buf;
 const bp = ctx.createBiquadFilter();
 bp.type = 'bandpass';
 bp.frequency.setValueAtTime(1600, now);
 bp.frequency.exponentialRampToValueAtTime(420, now + 0.18);
 bp.Q.value = 1.6;
 const g = ctx.createGain();
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(0.08, now + 0.015);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
 src.connect(bp); bp.connect(g); g.connect(ctx.destination);
 src.start(now);
 synthesizeBell(getActiveBellProfile(), 0.78, null, 4.8);
 } catch (e) {}
 }

 // Procedural physical audio: airy snuff puff
 function playCandleSnuffSound() {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const len = Math.floor(ctx.sampleRate * 0.28);
 const buf = ctx.createBuffer(1, len, ctx.sampleRate);
 const d = buf.getChannelData(0);
 for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
 const src = ctx.createBufferSource();
 src.buffer = buf;
 const lp = ctx.createBiquadFilter();
 lp.type = 'lowpass';
 lp.frequency.setValueAtTime(920, now);
 lp.frequency.exponentialRampToValueAtTime(240, now + 0.26);
 const g = ctx.createGain();
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(0.055, now + 0.05);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
 src.connect(lp); lp.connect(g); g.connect(ctx.destination);
 src.start(now);
 } catch (e) {}
 }

 // Quiet optional Chapel stone-nave room tone (wired to AbbeyShared mute)
 function setRoomTone(on) {
 const cs = ensureChapelSettings();
 cs.roomTone = Boolean(on);
 saveState();
 const btn = document.getElementById('chapelRoomToneBtn');
 if (btn) {
 btn.classList.toggle('active', cs.roomTone);
 btn.textContent = cs.roomTone ? 'Nave Stillness: On' : 'Nave Stillness: Off';
 }
 const chapelPill = document.getElementById('chapelStatusPill');
 if (chapelPill) chapelPill.classList.toggle('hidden', !cs.roomTone);
 if (!cs.roomTone) {
 if (roomToneGain && audioCtx) {
 try {
 roomToneGain.gain.cancelScheduledValues(audioCtx.currentTime);
 roomToneGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.35);
 } catch (e) {}
 }
 return;
 }
 const ctx = ensureAudio();
 if (!ctx) return;
 if (!roomToneNodes) {
 const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
 o1.type = 'sine'; o1.frequency.value = 110;
 o2.type = 'sine'; o2.frequency.value = 164.81;
 const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 280;
 roomToneGain = ctx.createGain();
 roomToneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
 o1.connect(lp); o2.connect(lp); lp.connect(roomToneGain); roomToneGain.connect(ctx.destination);
 o1.start(); o2.start();
 roomToneNodes = { o1, o2 };
 }
 const target = chimesEnabled ? 0.024 : 0.0001;
 roomToneGain.gain.cancelScheduledValues(ctx.currentTime);
 roomToneGain.gain.setTargetAtTime(target, ctx.currentTime, 0.55);
 }

 if (window.AbbeyShared && window.AbbeyShared.onMuteChange) {
 window.AbbeyShared.onMuteChange((enabled) => {
 const cs = ensureChapelSettings();
 if (roomToneGain && audioCtx) {
 roomToneGain.gain.cancelScheduledValues(audioCtx.currentTime);
 roomToneGain.gain.setTargetAtTime(enabled && cs.roomTone ? 0.024 : 0.0001, audioCtx.currentTime, 0.35);
 }
 });
 }

 // Archive a candle intention straight into The Cell (localStorage)
 function archiveToCell(c) {
 if (!c) return false;
 const CELL_KEY = 'abbey_cell_entries_v1';
 const theme = THEME_MAP[c.theme] || THEMES[0];
 const text = (c.note && c.note.trim()) ? c.note.trim() : `Silent candle kindled in The Chapel (${theme.label}).`;
 try {
 const raw = localStorage.getItem(CELL_KEY);
 const arr = raw ? JSON.parse(raw) : [];
 if (!Array.isArray(arr)) return false;
 const now = new Date();
 arr.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title: `Chapel Intention — ${theme.label}`,
 body: text,
 category: 'Intention',
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: getCanonicalHourName(now),
 starred: false
 });
 localStorage.setItem(CELL_KEY, JSON.stringify(arr));
 checkAllUnlocks(true);
 return true;
 } catch (e) {
 return false;
 }
 }

 // Built-in Chapel SVG Windows (Rose, Celtic Wheel Cross, Starry Oculus, Chalice & Wheat, Chi-Rho, Live Sky Arch, Liturgical Seasonal)
 function buildChapelMoonPath(phase, cx, cy, r) {
 const p = ((phase % 1) + 1) % 1;
 const k = Math.cos(p * Math.PI * 2);
 const rx = Math.abs(k) * r;
 if (p < 0.02 || p > 0.98) return '';
 if (Math.abs(p - 0.5) < 0.02) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff3c9" />`;
 const waxing = p < 0.5;
 const sweep = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
 return `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 ${waxing ? 1 : 0} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweep} ${cx} ${cy - r} Z" fill="#fff3c9" />`;
 }

 function buildChapelGlassDefs(tintHex, tintSec, sColor, skyTop, litRatio) {
 return buildSvgGlassDefs({ tintHex, tintSec, sColor, skyTop, litRatio, prefix: 'chapel' });
 }

 function buildChapelSeedOverlay() {
 return buildSvgSeedOverlay({ cx: 110, cy: 110, radius: 89, count: 48, clipId: 'chapelGlassClip' });
 }

 function buildChapelStoneEmbrasure() {
 return buildSvgStoneEmbrasure('chapel');
 }

 function renderRoseSvg(litRatio, astro, winKey = 'rose') {
 const svg = document.getElementById('chapelRoseSvg');
 if (!svg) return;
 const illum = isIlluminated();
 const sColor = astro ? astro.seasonHex : '#1e6b4f';
 const skyTop = astro ? astro.skyTop : '#1b3466';
 const skyMid = astro ? astro.skyMid : '#24406e';
 const skyBot = astro ? astro.skyBot : '#2a3e63';
 const glowOp = (0.30 + litRatio * 0.70).toFixed(2);
 const lead = illum ? '#1a191b' : '#110e18';
 const leadHi = illum ? 'rgba(255,234,192,0.26)' : 'none';
 const frame = illum
 ? ''
 : `<circle cx="110" cy="110" r="104" fill="#171320" stroke="#4a4054" stroke-width="6" />`;

 let inner = '';
 let tintHex = '#e0a826';
 let tintSec = skyTop;

 if (winKey === 'wheel') {
 tintHex = '#e0a826';
 tintSec = sColor;
 inner = `
 <circle cx="110" cy="110" r="93" fill="${skyTop}" opacity="${glowOp}" />
 <circle cx="110" cy="110" r="64" fill="none" stroke="#e0a826" stroke-width="14" stroke-opacity="0.92" />
 <circle cx="110" cy="110" r="64" fill="none" stroke="${lead}" stroke-width="${illum ? '3.4' : '2.5'}" />
 ${illum ? `<circle cx="110" cy="110" r="71" fill="none" stroke="${lead}" stroke-width="2.6" /><circle cx="110" cy="110" r="57" fill="none" stroke="${lead}" stroke-width="2.6" />` : ''}
 <path d="M95 22 L125 22 L121 95 L198 91 L198 129 L121 125 L125 198 L95 198 L99 125 L22 129 L22 91 L99 95 Z" fill="${sColor}" fill-opacity="0.94" stroke="${lead}" stroke-width="${illum ? '3.8' : '3'}" />
 <circle cx="110" cy="110" r="21" fill="#f7d682" stroke="${lead}" stroke-width="${illum ? '3.6' : '3'}" />
 <circle cx="110" cy="110" r="9" fill="#c43e22" stroke="${lead}" stroke-width="${illum ? '2.6' : '2'}" />`;
 } else if (winKey === 'oculus') {
 tintHex = '#f7d682';
 tintSec = '#8ec5ff';
 let rays = '';
 for (let i = 0; i < 8; i++) {
 rays += `<g transform="rotate(${i * 45} 110 110)">
 <polygon points="110,18 118,86 110,110 102,86" fill="${i % 2 === 0 ? '#f7d682' : '#8ec5ff'}" fill-opacity="0.88" stroke="${lead}" stroke-width="${illum ? '3' : '2'}" />
 ${illum ? `<line x1="110" y1="20" x2="103" y2="85" stroke="${leadHi}" stroke-width="0.8" />` : ''}
 </g>`;
 }
 inner = `
 <circle cx="110" cy="110" r="93" fill="${skyTop}" opacity="${(0.55 + litRatio * 0.45).toFixed(2)}" />
 <circle cx="62" cy="64" r="1.8" fill="#fff7d6" /><circle cx="162" cy="58" r="1.6" fill="#fff7d6" />
 <circle cx="54" cy="142" r="1.4" fill="#fff7d6" /><circle cx="166" cy="154" r="1.9" fill="#fff7d6" />
 ${rays}
 <circle cx="110" cy="110" r="18" fill="#fff3c2" stroke="${lead}" stroke-width="${illum ? '3.4' : '2.5'}" />
 ${illum ? `<circle cx="110" cy="110" r="19.6" fill="none" stroke="${leadHi}" stroke-width="0.9" />` : ''}`;
 } else if (winKey === 'chalice') {
 tintHex = '#e0a826';
 tintSec = '#1f3d75';
 inner = `
 <circle cx="110" cy="110" r="93" fill="#1f3d75" opacity="${glowOp}" />
 <circle cx="110" cy="110" r="78" fill="none" stroke="#e0a826" stroke-width="2" stroke-dasharray="4,4" />
 <path d="M58 148 Q46 114 66 86 M162 148 Q174 114 154 86" fill="none" stroke="#e0a826" stroke-width="4" stroke-linecap="round" />
 <circle cx="110" cy="64" r="22" fill="#f7e3ab" stroke="${lead}" stroke-width="${illum ? '3.4' : '2.6'}" />
 <path d="M74 98 L146 98 Q142 138 110 144 Q78 138 74 98 Z" fill="#e0a826" stroke="${lead}" stroke-width="${illum ? '3.6' : '2.8'}" />
 <rect x="103" y="144" width="14" height="30" fill="#e0a826" stroke="${lead}" stroke-width="${illum ? '3.2' : '2.4'}" />
 <path d="M78 184 L142 184 L126 172 L94 172 Z" fill="#c43e22" stroke="${lead}" stroke-width="${illum ? '3.2' : '2.4'}" />`;
 } else if (winKey === 'chirho') {
 tintHex = '#e0a826';
 tintSec = '#5e1b33';
 inner = `
 <circle cx="110" cy="110" r="93" fill="#5e1b33" opacity="${glowOp}" />
 <circle cx="110" cy="110" r="72" fill="none" stroke="#f7d682" stroke-width="2.4" />
 <g stroke="${lead}" stroke-width="${illum ? '3.6' : '2.8'}">
 <polygon points="56,52 74,52 164,168 146,168" fill="#e0a826" />
 <polygon points="146,52 164,52 74,168 56,168" fill="#e0a826" />
 <rect x="101" y="34" width="18" height="152" fill="#f4ead5" />
 <path d="M119 42 Q152 46 152 72 Q152 96 119 98 Z" fill="#f4ead5" />
 </g>
 <circle cx="110" cy="110" r="14" fill="#c43e22" stroke="${lead}" stroke-width="${illum ? '3' : '2.2'}" />`;
 } else if (winKey === 'livesky') {
 tintHex = '#ffe7a3';
 tintSec = skyMid;
 const stOp = astro ? astro.starsOp : 0.6;
 const sunOp = astro ? astro.sunOp : 0;
 const moonOp = astro ? astro.moonOp : 0.8;
 const ph = astro ? astro.phase : 0.35;
 const hourNow = new Date().getHours();
 const skyKey = (hourNow >= 4 && hourNow < 9) ? 'dawn'
   : (hourNow >= 9 && hourNow < 17) ? 'day'
   : (hourNow >= 17 && hourNow < 20) ? 'dusk'
   : 'night';
 // Zoom 16:9 sky to 236% height (520px inside 220px viewBox) anchored at top edge (y=0)
 // so the ~50% ocean horizon sits at y=260 — completely hidden behind lower stonework (clip bottom=203).
 const skyBackdropEl = illum
   ? `<image href="./assets/illuminated/sky/sky_${skyKey}.webp" x="-352" y="0" width="924" height="520" preserveAspectRatio="xMidYMin slice" />`
   : `<rect x="14" y="14" width="192" height="192" fill="url(#chapelLiveSkyG)" />`;
 const sunEl = illum
   ? `<image href="./assets/illuminated/sky/sky_sun.webp" x="${(138 - 48).toFixed(1)}" y="${(84 - 48).toFixed(1)}" width="96" height="96" preserveAspectRatio="xMidYMid meet" opacity="${sunOp}" />`
   : `<circle cx="146" cy="74" r="18" fill="#ffe7a3" opacity="${sunOp}" />`;
 inner = `
 <g clip-path="url(#chapelLiveClip)">
 ${skyBackdropEl}
 <g fill="#fff8de" opacity="${stOp}">
 <circle cx="62" cy="64" r="1.5" /><circle cx="148" cy="58" r="1.3" /><circle cx="96" cy="52" r="1.1" />
 <circle cx="160" cy="100" r="1.4" /><circle cx="58" cy="126" r="1.2" /><circle cx="136" cy="148" r="1.5" />
 </g>
 ${sunEl}
 <g opacity="${moonOp}">${(() => {
   if (!illum) {
     return `<circle cx="88" cy="78" r="22" fill="#13192b" stroke="rgba(247,224,158,0.45)" stroke-width="1" />${buildChapelMoonPath(ph, 88, 78, 22)}`;
   }
   // Sized so moon disc (r=19) matches sun's core disc (~r=19.3 inside 96px sky_sun.webp)
   const cx = 84, cy = 86, r = 19;
   const p = ((ph % 1) + 1) % 1;
   const k = Math.cos(p * Math.PI * 2);
   const rx = Math.abs(k) * r;
   const waxing = p < 0.5;
   const imgSize = r * 5.52;
   let shadowD = '';
   if (p < 0.015 || p > 0.985) {
     shadowD = `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 -${r * 2} 0`;
   } else if (Math.abs(p - 0.5) >= 0.015) {
     // Shadow covers the dark hemisphere opposite the sunlit limb
     shadowD = waxing
       ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 1 : 0} ${cx} ${cy - r} Z`
       : `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - r} Z`;
   }
   return `<defs><clipPath id="chapelMoonClip"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath><filter id="chapelMoonSoft"><feGaussianBlur stdDeviation="1.4" /></filter></defs>`
     + `<image href="./assets/illuminated/sky/sky_moon.webp" x="${(cx - imgSize / 2).toFixed(1)}" y="${(cy - imgSize / 2).toFixed(1)}" width="${imgSize.toFixed(1)}" height="${imgSize.toFixed(1)}" clip-path="url(#chapelMoonClip)" preserveAspectRatio="xMidYMid meet" />`
     + (shadowD ? `<path d="${shadowD}" fill="rgba(10,12,24,0.82)" clip-path="url(#chapelMoonClip)" filter="url(#chapelMoonSoft)" />` : '')
     + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(247,224,158,0.36)" stroke-width="0.8" />`;
 })()}</g>
 </g>
 <g stroke="${illum ? '#1a191b' : '#1c1624'}" stroke-width="${illum ? '4.2' : '3.2'}" fill="none">
 <line x1="110" y1="17" x2="110" y2="203" /><line x1="17" y1="110" x2="203" y2="110" />
 <circle cx="110" cy="110" r="46" stroke-width="${illum ? '3.4' : '2.4'}" />
 </g>`;
 } else if (winKey === 'liturgical') {
 tintHex = sColor;
 tintSec = '#f7d682';
 let petals = '';
 for (let i = 0; i < 16; i++) {
 petals += `<g transform="rotate(${i * 22.5} 110 110)">
 <path d="M110 110 Q98 62 110 24 Q122 62 110 110 Z" fill="${i % 2 === 0 ? sColor : '#f7d682'}" fill-opacity="${(0.62 + litRatio * 0.34).toFixed(2)}" stroke="${lead}" stroke-width="${illum ? '2.8' : '2'}" />
 </g>`;
 }
 inner = `
 <circle cx="110" cy="110" r="93" fill="${sColor}" opacity="${glowOp}" />
 ${petals}
 <circle cx="110" cy="110" r="30" fill="#171320" stroke="#f7d682" stroke-width="2.5" />
 <text x="110" y="114" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="9" font-weight="700" fill="#f7d682">${(astro && astro.seasonName ? astro.seasonName.split(' ')[0] : 'YEAR').toUpperCase()}</text>`;
 } else {
 // Default: Gothic Rose
 tintHex = '#e0a826';
 tintSec = sColor;
 let petals = '';
 for (let i = 0; i < 12; i++) {
 const ang = (i * 30);
 const col = i % 3 === 0 ? '#e0a826' : (i % 3 === 1 ? sColor : '#244b8f');
 petals += `<g transform="rotate(${ang} 110 110)">
 <path d="M110 110 Q97 66 110 26 Q123 66 110 110 Z" fill="${col}" fill-opacity="${(0.55 + litRatio * 0.42).toFixed(2)}" stroke="${lead}" stroke-width="${illum ? '3.2' : '2.4'}" />
 <circle cx="110" cy="40" r="5" fill="#f7d682" fill-opacity="0.88" stroke="${lead}" stroke-width="${illum ? '2.1' : '1.5'}" />
 </g>`;
 }
 inner = `
 <circle id="chapelRoseDisc" cx="110" cy="110" r="93" fill="url(#chapelRoseBg)" opacity="${glowOp}" />
 ${petals}
 <circle cx="110" cy="110" r="62" fill="none" stroke="${lead}" stroke-width="${illum ? '3.2' : '2.4'}" />
 ${illum ? `<circle cx="110" cy="110" r="63.6" fill="none" stroke="${leadHi}" stroke-width="0.9" />` : ''}
 <circle cx="110" cy="110" r="24" fill="#e0a826" fill-opacity="0.90" stroke="${lead}" stroke-width="${illum ? '3.8' : '3'}" />
 <circle cx="110" cy="110" r="9" fill="${sColor}" stroke="${lead}" stroke-width="${illum ? '2.6' : '2'}" />`;
 }

 if (illum) {
 const cleanGlow = winKey === 'livesky'
 ? ''
 : `<circle cx="110" cy="110" r="93" fill="url(#chapelBacklitGlow)" opacity="0.55" pointer-events="none" />`;
 const glassFilter = winKey === 'livesky' ? '' : ' filter="url(#chapelAntiqueGlass)"';
 svg.innerHTML = `${buildChapelGlassDefs(tintHex, tintSec, sColor, skyTop, litRatio).replace('stop-color="#0a0810" stop-opacity="0.58"', 'stop-color="#0a0810" stop-opacity="0"')}
 ${frame}
 <g clip-path="url(#chapelGlassClip)"${glassFilter}>${inner}</g>
 ${winKey === 'livesky' ? '' : buildChapelSeedOverlay()}
 ${cleanGlow}`;
 } else {
 const classicDefs = (winKey === 'livesky')
 ? `<defs><linearGradient id="chapelLiveSkyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${skyTop}" /><stop offset="55%" stop-color="${skyMid}" /><stop offset="100%" stop-color="${skyBot}" /></linearGradient><clipPath id="chapelLiveClip"><circle cx="110" cy="110" r="93" /></clipPath></defs>`
 : (winKey === 'rose' || !['wheel','oculus','chalice','chirho','liturgical'].includes(winKey))
 ? `<defs><radialGradient id="chapelRoseBg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff0bd" /><stop offset="52%" stop-color="${sColor}" /><stop offset="100%" stop-color="${skyTop}" /></radialGradient></defs>`
 : '';
 svg.innerHTML = `${classicDefs}${frame}${inner}`;
 }
 }

 function renderLancetSvgs(litRatio, tintHex, tintSec) {
 const leftEl = document.getElementById('chapelLancetLeft');
 const rightEl = document.getElementById('chapelLancetRight');
 const cs = ensureChapelSettings();
 const show = Boolean(cs.showLancets);
 const archStage = document.getElementById('chapelArchStage');
 if (archStage) archStage.classList.toggle('has-lancets', show);
 if (leftEl) leftEl.classList.toggle('hidden', !show);
 if (rightEl) rightEl.classList.toggle('hidden', !show);
 const btn = document.getElementById('chapelLancetsToggle');
 if (btn) {
 btn.classList.toggle('active', show);
 btn.textContent = show ? 'Lancets: On' : 'Lancets: Off';
 }
 if (!show) return;
 const illum = isIlluminated();
 const op = (0.45 + litRatio * 0.50).toFixed(2);
 const lancetMarkup = illum
 ? `<defs>
 <pattern id="lancetStoneEmb" patternUnits="userSpaceOnUse" width="90" height="90">
 <image href="./assets/illuminated/stone-wall.webp" x="0" y="0" width="90" height="90" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <filter id="lancetAntiqueGlass" x="-5%" y="-5%" width="110%" height="110%">
 <feTurbulence type="fractalNoise" baseFrequency="0.08 0.12" numOctaves="3" seed="29" result="mottle" />
 <feColorMatrix in="mottle" type="matrix" values="0.28 0 0 0 0.72  0 0.26 0 0 0.70  0 0 0.24 0 0.68  0 0 0 1 0" result="tinted" />
 <feBlend in="SourceGraphic" in2="tinted" mode="multiply" />
 </filter>
 <radialGradient id="lancetGlow" cx="50%" cy="40%" r="62%">
 <stop offset="0%" stop-color="#fff1c8" stop-opacity="${(0.28 + litRatio * 0.24).toFixed(2)}" />
 <stop offset="56%" stop-color="${tintHex}" stop-opacity="0.20" />
 <stop offset="100%" stop-color="#08060c" stop-opacity="0.62" />
 </radialGradient>
 <linearGradient id="lancetSheen" x1="0%" y1="0%" x2="100%" y2="100%">
 <stop offset="0%" stop-color="rgba(255,248,226,0.12)" />
 <stop offset="46%" stop-color="rgba(255,248,226,0.0)" />
 <stop offset="54%" stop-color="rgba(255,248,226,0.14)" />
 <stop offset="100%" stop-color="rgba(8,6,12,0.22)" />
 </linearGradient>
 <clipPath id="lancetClip"><path d="M13 163 L13 60 Q13 21 30 14 Q47 21 47 60 L47 163 Z" /></clipPath>
 </defs>
 <!-- Outer recessed stone arch reveal -->
 <path d="M4 172 L4 56 Q4 9 30 2 Q56 9 56 56 L56 172 Z" fill="url(#lancetStoneEmb)" stroke="${LEAD_DARK}" stroke-width="2" />
 <path d="M4 172 L4 56 Q4 9 30 2 Q56 9 56 56 L56 172 Z" fill="rgba(10,8,10,0.48)" stroke="rgba(220,180,104,0.22)" stroke-width="1" />
 <!-- Inner jewel-tone antique glass panels -->
 <g clip-path="url(#lancetClip)" filter="url(#lancetAntiqueGlass)">
 <rect x="12" y="12" width="36" height="154" fill="${tintSec}" fill-opacity="${op}" />
 <rect x="13" y="64" width="17" height="32" fill="${tintHex}" fill-opacity="0.56" />
 <rect x="30" y="96" width="17" height="34" fill="${tintHex}" fill-opacity="0.52" />
 <rect x="13" y="130" width="17" height="33" fill="${tintHex}" fill-opacity="0.48" />
 <!-- Trefoil tracery head -->
 <circle cx="30" cy="40" r="8" fill="#f7d682" fill-opacity="0.82" />
 <circle cx="22.5" cy="49" r="6" fill="${tintHex}" fill-opacity="0.72" />
 <circle cx="37.5" cy="49" r="6" fill="${tintHex}" fill-opacity="0.72" />
 <!-- Seed specks -->
 <circle cx="20" cy="78" r="0.9" fill="#fff7e2" fill-opacity="0.28" />
 <circle cx="39" cy="84" r="1.1" fill="#fff7e2" fill-opacity="0.22" />
 <circle cx="24" cy="112" r="0.8" fill="#fff7e2" fill-opacity="0.26" />
 <circle cx="36" cy="144" r="1.0" fill="#fff7e2" fill-opacity="0.24" />
 </g>
 <!-- Backlit translucency & diagonal sheen -->
 <path d="M13 163 L13 60 Q13 21 30 14 Q47 21 47 60 L47 163 Z" fill="url(#lancetGlow)" />
 <path d="M13 163 L13 60 Q13 21 30 14 Q47 21 47 60 L47 163 Z" fill="url(#lancetSheen)" />
 <!-- 3D beveled lead cames, trefoil frame & horizontal iron saddle bars -->
 <path d="M13 163 L13 60 Q13 21 30 14 Q47 21 47 60 L47 163 Z" fill="none" stroke="${LEAD_DARK}" stroke-width="3.6" />
 <path d="M14.2 162 L14.2 60.5 Q14.2 22.8 30 16 Q45.8 22.8 45.8 60.5 L45.8 162 Z" fill="none" stroke="${LEAD_HI}" stroke-width="0.7" />
 <circle cx="30" cy="40" r="8" fill="none" stroke="${LEAD_DARK}" stroke-width="2.4" />
 <circle cx="22.5" cy="49" r="6" fill="none" stroke="${LEAD_DARK}" stroke-width="2.1" />
 <circle cx="37.5" cy="49" r="6" fill="none" stroke="${LEAD_DARK}" stroke-width="2.1" />
 <line x1="30" y1="55" x2="30" y2="163" stroke="${LEAD_DARK}" stroke-width="2.6" />
 <line x1="31.1" y1="55" x2="31.1" y2="163" stroke="${LEAD_HI}" stroke-width="0.6" />
 <line x1="13" y1="96" x2="47" y2="96" stroke="${LEAD_DARK}" stroke-width="2.6" />
 <line x1="13" y1="130" x2="47" y2="130" stroke="${LEAD_DARK}" stroke-width="2.6" />
 <line x1="13" y1="95.1" x2="47" y2="95.1" stroke="${LEAD_HI}" stroke-width="0.6" />
 <line x1="13" y1="129.1" x2="47" y2="129.1" stroke="${LEAD_HI}" stroke-width="0.6" />`
 : `<path d="M8 168 L8 58 Q8 12 30 6 Q52 12 52 58 L52 168 Z" fill="${tintSec}" fill-opacity="${op}" stroke="#4d4259" stroke-width="4" />
 <path d="M14 162 L14 60 Q14 22 30 16 Q46 22 46 60 L46 162 Z" fill="${tintHex}" fill-opacity="0.42" stroke="#110e18" stroke-width="2" />
 <circle cx="30" cy="48" r="10" fill="#f7d682" fill-opacity="0.72" stroke="#110e18" stroke-width="2" />
 <line x1="30" y1="58" x2="30" y2="162" stroke="#110e18" stroke-width="2" />
 <line x1="14" y1="96" x2="46" y2="96" stroke="#110e18" stroke-width="1.8" />
 <line x1="14" y1="130" x2="46" y2="130" stroke="#110e18" stroke-width="1.8" />`;
 const ls = document.getElementById('chapelLancetLeftSvg');
 const rs = document.getElementById('chapelLancetRightSvg');
 if (ls) ls.innerHTML = lancetMarkup;
 if (rs) rs.innerHTML = lancetMarkup;
 if (leftEl) leftEl.style.filter = `drop-shadow(0 0 ${Math.round(6 + litRatio * 14)}px ${tintHex}66)`;
 if (rightEl) rightEl.style.filter = `drop-shadow(0 0 ${Math.round(6 + litRatio * 14)}px ${tintHex}66)`;
 }

 let lastWinSig = '';
 function populateWindowSelect() {
 const sel = document.getElementById('chapelWindowSelect');
 if (!sel) return;
 const cs = ensureChapelSettings();
 const prev = cs.mountedWindow || 'rose';
 const restored = Array.isArray(appState.windowsRestored) ? appState.windowsRestored : [];
 const list = (window.AbbeyShared && window.AbbeyShared.getWindowList)
   ? window.AbbeyShared.getWindowList()
   : WINS.map(w => ({ id: w.id, name: w.name }));
 const sig = restored.join(',') + '|' + list.length;
 if (sel.options.length > 1 && sig === lastWinSig) {
 if (Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
 return;
 }
 lastWinSig = sig;
 sel.innerHTML = '';

 const gBuilt = document.createElement('optgroup');
 gBuilt.label = 'Built-In Sanctuary Windows';
 [
 ['rose', 'Gothic Rose'],
 ['wheel', 'Celtic Wheel Cross'],
 ['oculus', 'Starry Oculus'],
 ['chalice', 'Chalice & Wheat'],
 ['chirho', 'Chi-Rho Rose'],
 ['livesky', 'Live Sky Arch (Computus)'],
 ['liturgical', 'Liturgical Seasonal Window']
 ].forEach(([val, lbl]) => {
 const opt = document.createElement('option');
 opt.value = val;
 opt.textContent = lbl;
 gBuilt.appendChild(opt);
 });
 sel.appendChild(gBuilt);

 // Restored Workshop Windows grouped by Chapter (I–VII); Scriptorium plates stay excluded
 const restoredSet = new Set(restored);
 WINDOW_CHAPTERS.forEach(chMeta => {
 const chWins = list.filter(w => {
 if (!restoredSet.has(w.id)) return false;
 const full = WINS.find(x => x.id === w.id);
 return ((full && full.ch) || w.ch || 1) === chMeta.ch;
 });
 if (chWins.length === 0) return;
 const gWork = document.createElement('optgroup');
 gWork.label = `Restored · ${chMeta.label}`;
 chWins.forEach(w => {
 const opt = document.createElement('option');
 opt.value = w.id;
 opt.textContent = w.name;
 gWork.appendChild(opt);
 });
 sel.appendChild(gWork);
 });

 if (prev && prev.startsWith('plate:')) {
 cs.mountedWindow = 'rose';
 saveState();
 }
 const safePrev = (prev && !prev.startsWith('plate:')) ? prev : 'rose';
 sel.value = Array.from(sel.options).some(o => o.value === safePrev) ? safePrev : 'rose';
 cs.mountedWindow = sel.value;
 }

 function initDustMotes() {
 const layer = document.getElementById('chapelDustLayer');
 if (!layer || layer.children.length > 0) return;
 for (let i = 0; i < 16; i++) {
 const m = document.createElement('span');
 m.className = 'chapel-dust-mote';
 m.style.left = `${14 + Math.random() * 72}%`;
 m.style.top = `${16 + Math.random() * 68}%`;
 m.style.animationDelay = `${(-Math.random() * 9).toFixed(2)}s`;
 m.style.animationDuration = `${(7 + Math.random() * 6).toFixed(1)}s`;
 layer.appendChild(m);
 }
 }

 function getBurnProgress(c) {
 const cs = ensureChapelSettings();
 const dur = (c.burnDurationHours === 0 || c.burnDurationHours === null) ? 0 : (Number(c.burnDurationHours) || 24);
 if (!cs.burnDown || !dur || !c.lit || !c.litAt) return 0;
 const hrs = Math.max(0, (Date.now() - Number(c.litAt)) / 3600000);
 return Math.min(1, hrs / dur);
 }

 function processBurnouts() {
 const cs = ensureChapelSettings();
 if (!cs.burnDown) return false;
 let changed = false;
 appState.candles.forEach(c => {
 const dur = (c.burnDurationHours === 0 || c.burnDurationHours === null) ? 0 : (Number(c.burnDurationHours) || 24);
 if (!dur || !c.lit || !c.litAt) return;
 const hrs = Math.max(0, (Date.now() - Number(c.litAt)) / 3600000);
 if (hrs >= dur) {
 c.lit = false;
 c.spent = true;
 c.height = 5;
 c.litAt = null;
 burnedOutIds.add(c.id);
 smokeQueue.add(c.id);
 setTimeout(() => smokeQueue.delete(c.id), 2150);
 changed = true;
 }
 });
 if (changed) {
 playCandleSnuffSound();
 saveState();
 }
 return changed;
 }

 function getEffectiveCandleHeight(c) {
 const base = Number(c.height) || 68;
 if (c.spent) return 5;
 const prog = getBurnProgress(c);
 if (prog <= 0) return base;
 return Math.max(5, Math.round(base * (1 - prog)));
 }

 function renderThemeChips() {
 const row = document.getElementById('candleThemeRow');
 if (!row) return;
 row.innerHTML = '';
 THEMES.forEach(t => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = `theme-chip${selectedTheme === t.id ? ' active' : ''}`;
 b.innerHTML = `<span class="swatch-dot" style="background:${t.dot};"></span><span>${t.label}</span>`;
 b.addEventListener('click', () => {
 selectedTheme = t.id;
 renderThemeChips();
 });
 row.appendChild(b);
 });
 }

 function stopLitanyPause() {
 if (litanyPauseTimer) { clearInterval(litanyPauseTimer); litanyPauseTimer = null; }
 const bar = document.getElementById('litanyPauseBar');
 const st = document.getElementById('litanyPauseStatus');
 if (bar) bar.style.width = '0%';
 if (st) st.textContent = 'Pause ready';
 }

 function startLitanyPause(sec) {
 stopLitanyPause();
 let el = 0;
 const bar = document.getElementById('litanyPauseBar');
 const st = document.getElementById('litanyPauseStatus');
 if (st) st.textContent = `Silence · ${sec}s`;
 playChime(392, 1.1, 0.025);
 litanyPauseTimer = setInterval(() => {
 el += 0.25;
 if (bar) bar.style.width = `${Math.min(100, (el / sec) * 100)}%`;
 if (st) st.textContent = `Silence · ${Math.max(0, Math.ceil(sec - el))}s`;
 if (el >= sec) {
 stopLitanyPause();
 if (st) st.textContent = 'Amen — Pause complete';
 playChime(523.25, 1.5, 0.028);
 }
 }, 250);
 }

 function renderLitanyCard() {
 const card = document.getElementById('chapelLitanyCard');
 if (!card) return;
 const litCandles = appState.candles.filter(c => c.lit);
 if (!litanyActive || litCandles.length === 0) {
 litanyActive = false;
 card.classList.add('hidden');
 stopLitanyPause();
 return;
 }
 litanyIdx = ((litanyIdx % litCandles.length) + litCandles.length) % litCandles.length;
 const c = litCandles[litanyIdx];
 const theme = THEME_MAP[c.theme] || THEMES[0];
 card.classList.remove('hidden');
 document.getElementById('litanyStepLabel').textContent = `INTENTION ${litanyIdx + 1} OF ${litCandles.length}`;
 document.getElementById('litanyThemeLabel').textContent = `${theme.label.toUpperCase()} CANDLE`;
 document.getElementById('litanyNoteText').textContent = c.note ? `“${c.note}”` : '“Held in quiet silence before the altar.”';
 document.getElementById('litanyMetaLabel').textContent = c.time ? `Kindled ${c.time}` : '';
 document.getElementById('litanyPrevBtn').disabled = litCandles.length < 2;
 document.getElementById('litanyNextBtn').disabled = litCandles.length < 2;
 }

 function renderChapel() {
 const cs = ensureChapelSettings();
 const back = document.getElementById('candleRowBack');
 const front = document.getElementById('candleRowFront');
 back.innerHTML = ''; front.innerHTML = '';
 const litCandles = appState.candles.filter(c => c.lit);
 const litCount = litCandles.length;
 const focusedCandleId = (litanyActive && litCandles.length > 0) ? litCandles[((litanyIdx % litCandles.length) + litCandles.length) % litCandles.length].id : null;

 processBurnouts();
 appState.candles.forEach((c, idx) => {
 const theme = THEME_MAP[c.theme] || THEMES[0];
 const hPx = getEffectiveCandleHeight(c);
 const slot = document.createElement('div');
 const classes = ['candle-slot'];
 if (c.lit) classes.push('lit');
 if (c.spent) classes.push('spent');
 if (draftPulseActive && c.lit) classes.push('draft-sway');
 if (litanyActive && c.id === focusedCandleId) classes.push('litany-focus');
 else if (litanyActive) classes.push('litany-dim');
 slot.className = classes.join(' ');
 slot.setAttribute('role', 'button');
 slot.setAttribute('tabindex', '0');
 slot.setAttribute('aria-label', c.spent ? `Spent candle ${idx + 1} — click to replace` : (c.lit ? `Edit lit ${theme.label} candle: ${c.note || 'Silent prayer'}` : `Light prayer candle ${idx + 1}`));
 slot.title = c.spent ? 'Burned out stub — click to replace with fresh beeswax' : (c.lit ? (c.note || `Lit (${theme.label}) — click to edit or extinguish`) : 'Click to kindle candle');
 slot.style.setProperty('--ribbon-color', theme.color);

 const illum = isIlluminated();
 const dripLeft = 3 + ((idx * 5) % 9);
 const dripLeft2 = 13 + ((idx * 3) % 7);
 const dripH = 10 + ((idx * 7) % 14);
 const dripH2 = 6 + ((idx * 5) % 11);
 const smokeHtml = smokeQueue.has(c.id) ? '<span class="snuff-smoke"></span>' : '';
 const ribbonHtml = (c.lit && theme.color !== 'transparent') ? '<span class="wax-ribbon"></span>' : '';

 if (illum) {
 const waxTier = !c.lit
 ? 'unlit'
 : (c.spent || hPx <= 24 ? 'stub'
 : hPx <= 38 ? '25'
 : hPx <= 54 ? '50'
 : hPx <= 68 ? '75'
 : 'full');
 const waxFile = waxTier === 'unlit' ? 'chapel-candle-unlit.webp' : `chapel-candle-wax-${waxTier}.webp`;
 // Exact vertical/horizontal offsets visually verified on 192x256 sprites so the blue flame base
 // firmly embraces every wax tier's dark wick tip with zero air gap across all burn-down states.
 const flameOffsetMap = {
 full: '-38.3%',
 '75': '-29.7%',
 '50': '-19.5%',
 '25': '-6.6%',
 stub: '2.0%',
 unlit: '-38.3%'
 };
 const flameXMap = {
 full: '0.3%',
 '75': '-1.0%',
 '50': '-0.2%',
 '25': '1.9%',
 stub: '1.6%',
 unlit: '0.3%'
 };
 const ribbonMap = {
 gold: 'chapel-ribbon-gold.webp',
 green: 'chapel-ribbon-green.webp',
 purple: 'chapel-ribbon-purple.webp',
 blue: 'chapel-ribbon-blue.webp',
 red: 'chapel-ribbon-red.webp'
 };
 const tKey = String(theme.id || theme.label || '').toLowerCase();
 const ribbonFile = tKey.includes('green') || tKey.includes('heal') ? ribbonMap.green
 : tKey.includes('purple') || tKey.includes('vigil') || tKey.includes('penit') || tKey.includes('rest') ? ribbonMap.purple
 : tKey.includes('blue') || tKey.includes('peace') || tKey.includes('marian') ? ribbonMap.blue
 : tKey.includes('red') || tKey.includes('strength') || tKey.includes('spirit') ? ribbonMap.red
 : (theme.color && theme.color !== 'transparent' ? ribbonMap.gold : '');
 const cDur = (1.15 + ((idx * 5) % 7) * 0.12).toFixed(2);
 const cDelay = (-(idx * 0.31) % 2.2).toFixed(2);
 slot.style.setProperty('--c-dur', `${cDur}s`);
 slot.style.setProperty('--c-delay', `${cDelay}s`);
 slot.style.setProperty('--flame-y', flameOffsetMap[waxTier] || '-38.3%');
 slot.style.setProperty('--flame-x', flameXMap[waxTier] || '0%');
 const ribbonSpriteHtml = (c.lit && ribbonFile)
 ? `<img class="chapel-sprite-layer chapel-sprite-ribbon" src="./assets/illuminated/chapel/${ribbonFile}" alt="" decoding="async" loading="lazy" />`
 : '';
 slot.innerHTML = `
 ${smokeHtml}
 <div class="chapel-sprite-stage">
 <img class="chapel-sprite-layer chapel-sprite-dish" src="./assets/illuminated/chapel/chapel-candle-dish.webp" alt="" decoding="async" loading="lazy" />
 <img class="chapel-sprite-layer chapel-sprite-wax" src="./assets/illuminated/chapel/${waxFile}" alt="" decoding="async" loading="lazy" />
 ${ribbonSpriteHtml}
 <div class="flame-wrap chapel-sprite-flame-wrap">
 <div class="flame-halo chapel-sprite-halo"></div>
 <img class="chapel-sprite-layer chapel-sprite-flame" src="./assets/illuminated/chapel/chapel-candle-flame.webp" alt="" decoding="async" loading="lazy" />
 </div>
 </div>
 `;
 } else {
 slot.innerHTML = `
 ${smokeHtml}
 <div class="flame-wrap">
 <div class="flame-halo"></div>
 <svg class="flame-svg" viewBox="0 0 24 36" aria-hidden="true">
 <path d="M12 2 C17 12 20 19 20 25 C20 31 16.5 34 12 34 C7.5 34 4 31 4 25 C4 19 7 12 12 2 Z" fill="#f59e2d" />
 <path d="M12 10 C15 16 17 21 17 25.5 C17 29.5 14.8 32 12 32 C9.2 32 7 29.5 7 25.5 C7 21 9 16 12 10 Z" fill="#ffe27a" />
 <ellipse cx="12" cy="27" rx="2.6" ry="4" fill="#fffdf0" />
 </svg>
 </div>
 <div class="wick"></div>
 <div class="wax-body" style="height:${hPx}px;">
 <span class="wax-drip" style="left:${dripLeft}px; height:${Math.min(dripH, hPx - 6)}px;"></span>
 ${ribbonHtml}
 </div>
 <div class="candle-base"></div>
 `;
 }
 slot.addEventListener('click', () => openCandleModal(c.id));
 slot.addEventListener('keydown', e => {
 if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCandleModal(c.id); }
 });
 (idx < 6 ? back : front).appendChild(slot);
 });
 draftPulseActive = false;

 // Astronomy-driven light beams & rose/mounted window
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : null;
 const ratio = litCount / 12;
 const roseSvg = document.getElementById('chapelRoseSvg');
 const mountedCanvas = document.getElementById('chapelMountedCanvas');
 const roseWrap = document.getElementById('chapelRoseWrap');
 const beams = document.getElementById('chapelLightBeams');

 populateWindowSelect();
 const rawMountedId = cs.mountedWindow || 'rose';
 const mountedId = rawMountedId.startsWith('plate:') ? 'rose' : rawMountedId;
 if (rawMountedId.startsWith('plate:')) {
 cs.mountedWindow = 'rose';
 saveState();
 }
 const isBuiltin = ['rose', 'wheel', 'oculus', 'chalice', 'chirho', 'livesky', 'liturgical'].includes(mountedId);
 const winObj = !isBuiltin ? WINS.find(w => w.id === mountedId) : null;
 const useCircularOculusWebp = Boolean(isIlluminated() && winObj && winObj.asset);
 const winCanvas = (!isBuiltin && !useCircularOculusWebp && window.AbbeyShared && window.AbbeyShared.getWindowCanvasById)
 ? window.AbbeyShared.getWindowCanvasById(mountedId) : null;

 const BUILTIN_WINDOW_ASSETS = {
 rose: 'window-gothic-rose.webp',
 wheel: 'window-celtic-wheel-cross.webp',
 oculus: 'window-starry-oculus.webp',
 chalice: 'window-chalice-wheat.webp',
 chirho: 'window-chi-rho-rose.webp'
 };

 function resolveBuiltinWindowWebp(key, astro) {
 if (BUILTIN_WINDOW_ASSETS[key]) {
 return `./assets/illuminated/windows/${BUILTIN_WINDOW_ASSETS[key]}`;
 }
 if (key === 'liturgical') {
 const sName = String((astro && astro.seasonName) || '').toLowerCase();
 const sHex = String((astro && astro.seasonHex) || '').toLowerCase();
 if (sName.includes('pentecost') || sName.includes('martyr') || sHex === '#c43e22') {
 return './assets/illuminated/windows/window-liturgical-red.webp';
 }
 if (sName.includes('advent') || sName.includes('lent') || sHex === '#6a2e63' || sHex === '#5b2b6b') {
 return './assets/illuminated/windows/window-liturgical-purple.webp';
 }
 if (sName.includes('christmas') || sName.includes('easter') || sName.includes('epiphany') || sHex === '#e0a826' || sHex === '#f4ead5') {
 return './assets/illuminated/windows/window-liturgical-white-gold.webp';
 }
 return './assets/illuminated/windows/window-liturgical-green.webp';
 }
 return null;
 }

 const mountedWrap = document.getElementById('chapelMountedWrap');
 const plateWrap = document.getElementById('chapelPlateWrap');
 const builtinImg = document.getElementById('chapelBuiltinImg');
 const glintEl = document.getElementById('chapelGlassGlint');
 const palette = winObj ? { bg: winObj.bg, c1: winObj.c1, c2: winObj.c2, c3: winObj.c3 }
 : ((!isBuiltin && window.AbbeyShared && window.AbbeyShared.getWindowPaletteById)
 ? window.AbbeyShared.getWindowPaletteById(mountedId) : null);
 const tintHex = palette ? palette.c1 : (astro ? astro.seasonHex : '#e0a826');
 const tintSec = palette ? palette.c2 : (astro ? astro.skyBot : '#244b8f');

 if (useCircularOculusWebp && builtinImg) {
 // Illuminated Mode: dedicated circular rose window (never square 4x4 puzzle pane)
 const oculusSrc = `./assets/illuminated/chapel_oculus/${winObj.oculusAsset || winObj.asset}`;
 roseSvg.classList.add('hidden');
 if (mountedWrap) mountedWrap.classList.add('hidden');
 if (plateWrap) plateWrap.classList.add('hidden');
 if (builtinImg.getAttribute('src') !== oculusSrc) builtinImg.setAttribute('src', oculusSrc);
 builtinImg.alt = `${winObj.name} circular stained-glass window`;
 builtinImg.classList.add('is-oculus-disc');
 builtinImg.classList.remove('hidden');
 } else if (winCanvas && mountedCanvas && mountedWrap) {
 roseSvg.classList.add('hidden');
 if (builtinImg) {
 builtinImg.classList.remove('is-oculus-disc');
 builtinImg.classList.add('hidden');
 }
 if (plateWrap) plateWrap.classList.add('hidden');
 mountedWrap.classList.remove('hidden');
 const mctx = mountedCanvas.getContext('2d');
 mctx.clearRect(0, 0, 220, 220);
 mctx.drawImage(winCanvas, 0, 0, 220, 220);

 if (!isIlluminated()) {
 // Classic Mode: subtle hand-blown glass grain & backlit radial sheen
 const hNow = new Date().getHours();
 const warmHour = (hNow >= 5 && hNow <= 9) || (hNow >= 16 && hNow <= 20);
 const glowColor = warmHour ? 'rgba(255, 214, 122, 0.24)' : 'rgba(155, 195, 255, 0.18)';
 const rad = mctx.createRadialGradient(110, 110, 14, 110, 110, 112);
 rad.addColorStop(0, glowColor);
 rad.addColorStop(0.65, `${tintHex}22`);
 rad.addColorStop(1, 'rgba(10, 8, 16, 0.42)');
 mctx.fillStyle = rad;
 mctx.fillRect(0, 0, 220, 220);

 mctx.fillStyle = 'rgba(255, 248, 228, 0.045)';
 for (let g = 0; g < 90; g++) {
 const gx = ((g * 73) % 210) + 5;
 const gy = ((g * 137) % 210) + 5;
 mctx.fillRect(gx, gy, 2, 1.2);
 }

 mctx.save();
 mctx.strokeStyle = 'rgba(20, 16, 26, 0.72)';
 mctx.lineWidth = 2;
 for (let k = 0; k < 12; k++) {
 const a = (k * Math.PI) / 6;
 const r0 = 98, r1 = 109;
 mctx.beginPath();
 mctx.moveTo(110 + Math.cos(a) * r0, 110 + Math.sin(a) * r0);
 mctx.lineTo(110 + Math.cos(a) * r1, 110 + Math.sin(a) * r1);
 mctx.stroke();
 }
 mctx.restore();
 }
 } else {
 const builtinKey = isBuiltin ? mountedId : 'rose';
 const webpSrc = (isIlluminated() && builtinImg) ? resolveBuiltinWindowWebp(builtinKey, astro) : null;
 if (mountedWrap) mountedWrap.classList.add('hidden');
 if (plateWrap) plateWrap.classList.add('hidden');
 if (webpSrc && builtinImg) {
 roseSvg.classList.add('hidden');
 builtinImg.classList.remove('is-oculus-disc');
 if (builtinImg.getAttribute('src') !== webpSrc) builtinImg.setAttribute('src', webpSrc);
 builtinImg.alt = `${builtinKey === 'liturgical' ? ((astro && astro.seasonName) || 'Liturgical') : builtinKey} stained-glass window`;
 builtinImg.classList.remove('hidden');
 } else {
 if (builtinImg) {
 builtinImg.classList.remove('is-oculus-disc');
 builtinImg.classList.add('hidden');
 }
 roseSvg.classList.remove('hidden');
 renderRoseSvg(ratio, astro, builtinKey);
 }
 }
 renderLancetSvgs(ratio, tintHex, tintSec);

 if (roseWrap) {
 roseWrap.style.filter = isIlluminated() ? 'none' : `drop-shadow(0 0 ${Math.round(10 + ratio * 32)}px ${tintHex}aa)`;
 }
 const stageEl = document.getElementById('chapelArchStage');
 if (stageEl) {
 stageEl.style.setProperty('--chapel-glow-op', String((0.10 + ratio * 0.28).toFixed(2)));
 stageEl.style.setProperty('--chapel-tint', tintHex);
 stageEl.style.setProperty('--chapel-tint-sec', tintSec);
 }
 document.querySelectorAll('#chapelDustLayer .chapel-dust-mote').forEach((m, idx) => {
 m.style.background = idx % 3 === 0 ? tintHex : (idx % 3 === 1 ? tintSec : 'rgba(247, 224, 158, 0.72)');
 });
 if (beams && astro) {
 const h = new Date().getHours();
 const angle = h < 12 ? 148 : 212;
 beams.style.background = `linear-gradient(${angle}deg, ${tintHex}59 0%, ${tintSec}2b 46%, transparent 80%)`;
 beams.style.opacity = String((0.30 + ratio * 0.36).toFixed(2));
 }

 // Badges & meta strip
 document.getElementById('chapelKindledBadge').textContent = String(Number(cs.totalKindled) || 0);
 document.getElementById('chapelLitCountLabel').textContent = `${litCount}/12 lit`;
 if (astro) {
 document.getElementById('chapelTimeLabel').textContent = astro.hourName;
 document.getElementById('chapelSeasonLabel').textContent = astro.seasonName || 'Ordinary Time';
 }
 document.getElementById('chapelBurnToggle').classList.toggle('active', Boolean(cs.burnDown));
 document.getElementById('chapelBurnToggle').textContent = cs.burnDown ? 'Burn-Down: On' : 'Burn-Down: Off';
 document.getElementById('chapelRoomToneBtn').classList.toggle('active', Boolean(cs.roomTone));
 document.getElementById('chapelRoomToneBtn').textContent = cs.roomTone ? 'Nave Stillness: On' : 'Nave Stillness: Off';
 const chapelPillR = document.getElementById('chapelStatusPill');
 if (chapelPillR) chapelPillR.classList.toggle('hidden', !cs.roomTone);
 document.getElementById('chapelLitanyBtn').classList.toggle('active', litanyActive);
 document.getElementById('chapelLitanyBtn').disabled = litCount === 0;

 // Snuff All 2-step confirmation UI
 document.getElementById('snuffAllBtn').textContent = snuffConfirming ? 'Confirm Snuff?' : 'Snuff All';
 document.getElementById('snuffKeepBtn').classList.toggle('hidden', !snuffConfirming);
 document.getElementById('snuffCancelBtn').classList.toggle('hidden', !snuffConfirming);

 // Active Intentions list (clickable rows)
 const list = document.getElementById('intentionList');
 list.innerHTML = '';
 if (litCandles.length === 0) {
 list.innerHTML = '<li style="color:var(--muted); font-style:italic; cursor:default;">No candles are currently lit. Tap any beeswax candle above to kindle a prayer.</li>';
 } else {
 litCandles.forEach(c => {
 const theme = THEME_MAP[c.theme] || THEMES[0];
 const li = document.createElement('li');
 li.title = 'Click to edit, archive to Cell, or extinguish';
 const left = document.createElement('span');
 left.innerHTML = `<span class="intention-ribbon-dot" style="background:${theme.dot};"></span>${c.note ? '' : '<em>Silent prayer intention</em>'}`;
 if (c.note) left.appendChild(document.createTextNode(c.note));
 const meta = document.createElement('span');
 meta.className = 'intention-meta';
 meta.textContent = c.time || '';
 li.appendChild(left);
 li.appendChild(meta);
 li.addEventListener('click', () => openCandleModal(c.id));
 list.appendChild(li);
 });
 }

 renderLitanyCard();
 }

 function syncDurationChips() {
 document.querySelectorAll('#candleDurationRow [data-burn-hrs]').forEach(btn => {
 btn.classList.toggle('active', Number(btn.getAttribute('data-burn-hrs')) === selectedBurnHours);
 });
 }

 function openCandleModal(id) {
 editingCandleId = id;
 const c = appState.candles.find(x => x.id === id);
 if (!c) return;
 if (!c.lit && getTaperCount() <= 0) {
 editingCandleId = null;
 syncTaperUI();
 const banner = document.getElementById('chapelNoTapersBanner');
 if (banner && typeof banner.scrollIntoView === 'function') {
 banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
 }
 showToast('Out of Beeswax Tapers — Visit the Apiary to dip fresh tapers.');
 return;
 }
 selectedTheme = c.theme && THEME_MAP[c.theme] ? c.theme : 'beeswax';
 selectedBurnHours = (c.burnDurationHours === 0 || c.burnDurationHours === null) ? 0 : (Number(c.burnDurationHours) || 24);
 renderThemeChips();
 syncDurationChips();
 if (c.spent) {
 document.getElementById('candleModalTitle').textContent = 'Burned-Out Candle Stub';
 document.getElementById('intentionInput').value = '';
 document.getElementById('extinguishOneBtn').classList.add('hidden');
 document.getElementById('archiveCellBtn').classList.add('hidden');
 document.getElementById('confirmCandleBtn').textContent = 'Replace Candle';
 } else {
 document.getElementById('candleModalTitle').textContent = c.lit ? 'Prayer Candle Intention' : 'Light a Prayer Candle';
 document.getElementById('intentionInput').value = c.note || '';
 document.getElementById('extinguishOneBtn').classList.toggle('hidden', !c.lit);
 document.getElementById('archiveCellBtn').classList.toggle('hidden', !c.lit);
 document.getElementById('confirmCandleBtn').textContent = c.lit ? 'Save Intention' : 'Light Candle';
 }
 document.getElementById('candleModal').classList.remove('hidden');
 }

 function closeCandleModal() {
 editingCandleId = null;
 document.getElementById('candleModal').classList.add('hidden');
 }

 document.getElementById('closeCandleModal').addEventListener('click', closeCandleModal);
 document.getElementById('cancelCandleBtn').addEventListener('click', closeCandleModal);
 document.querySelectorAll('#candleDurationRow [data-burn-hrs]').forEach(btn => {
 btn.addEventListener('click', () => {
 selectedBurnHours = Number(btn.getAttribute('data-burn-hrs'));
 syncDurationChips();
 });
 });

 document.getElementById('confirmCandleBtn').addEventListener('click', () => {
 const c = appState.candles.find(x => x.id === editingCandleId);
 if (c) {
 const wasLit = c.lit;
 const wasSpent = Boolean(c.spent);
 if (!wasLit && getTaperCount() <= 0) {
 syncTaperUI();
 showToast('Out of Beeswax Tapers — Visit the Apiary to dip fresh tapers.');
 closeCandleModal();
 return;
 }
 if (!wasLit) {
 const res = consumeTaper(1);
 if (!res.ok) {
 syncTaperUI();
 closeCandleModal();
 return;
 }
 }
 c.spent = false;
 if (wasSpent) c.height = 58 + ((c.id * 11) % 24);
 c.lit = true;
 c.note = document.getElementById('intentionInput').value.trim();
 c.theme = selectedTheme;
 c.burnDurationHours = selectedBurnHours;
 c.time = stampNow();
 if (!wasLit) {
 c.litAt = Date.now();
 const cs = ensureChapelSettings();
 cs.totalKindled = (Number(cs.totalKindled) || 0) + 1;
 emitGardenEvent('chapel_candle_lit');
 draftPulseActive = true;
 playCandleLightSound();
 } else {
 playChime(523.25, 0.5, 0.02);
 }
 saveState();
 syncTaperUI();
 renderChapel();
 }
 closeCandleModal();
 });

 document.getElementById('extinguishOneBtn').addEventListener('click', () => {
 const c = appState.candles.find(x => x.id === editingCandleId);
 if (c) {
 c.lit = false; c.note = ''; c.time = ''; c.litAt = null;
 smokeQueue.add(c.id);
 setTimeout(() => smokeQueue.delete(c.id), 2150);
 draftPulseActive = true;
 playCandleSnuffSound();
 saveState();
 renderChapel();
 }
 closeCandleModal();
 });

 document.getElementById('archiveCellBtn').addEventListener('click', () => {
 const c = appState.candles.find(x => x.id === editingCandleId);
 if (c && archiveToCell({ ...c, note: document.getElementById('intentionInput').value.trim(), theme: selectedTheme })) {
 showToast('Intention saved to The Cell.');
 playChime(659.25, 0.5, 0.02);
 }
 });

 document.getElementById('snuffAllBtn').addEventListener('click', () => {
 if (!appState.candles.some(c => c.lit)) return;
 if (!snuffConfirming) {
 snuffConfirming = true;
 renderChapel();
 return;
 }
 appState.candles.forEach(c => {
 if (c.lit) { smokeQueue.add(c.id); setTimeout(() => smokeQueue.delete(c.id), 2150); }
 c.lit = false; c.note = ''; c.time = ''; c.litAt = null;
 });
 snuffConfirming = false;
 litanyActive = false;
 playCandleSnuffSound();
 saveState();
 renderChapel();
 });

 document.getElementById('snuffKeepBtn').addEventListener('click', () => {
 let saved = 0;
 appState.candles.forEach(c => {
 if (c.lit) {
 if (archiveToCell(c)) saved++;
 smokeQueue.add(c.id); setTimeout(() => smokeQueue.delete(c.id), 2150);
 c.lit = false; c.note = ''; c.time = ''; c.litAt = null;
 }
 });
 snuffConfirming = false;
 litanyActive = false;
 playCandleSnuffSound();
 saveState();
 renderChapel();
 showToast(`Archived ${saved} intention${saved === 1 ? '' : 's'} to The Cell and snuffed altar.`);
 });

 document.getElementById('snuffCancelBtn').addEventListener('click', () => {
 snuffConfirming = false;
 renderChapel();
 });

 document.getElementById('chapelWindowSelect').addEventListener('change', e => {
 ensureChapelSettings().mountedWindow = e.target.value;
 saveState();
 renderChapel();
 const glint = document.getElementById('chapelGlassGlint');
 const mCanvas = document.getElementById('chapelMountedCanvas');
 if (glint) {
 glint.classList.remove('sweep');
 void glint.offsetWidth;
 glint.classList.add('sweep');
 }
 if (mCanvas && !mCanvas.classList.contains('hidden')) {
 mCanvas.classList.add('revealing');
 requestAnimationFrame(() => setTimeout(() => mCanvas.classList.remove('revealing'), 60));
 }
 if (chimesEnabled) synthesizeBell(getActiveBellProfile(), 0.72, null, 4.6);
 });

 const lancetsBtn = document.getElementById('chapelLancetsToggle');
 if (lancetsBtn) {
 lancetsBtn.addEventListener('click', () => {
 const cs = ensureChapelSettings();
 cs.showLancets = !cs.showLancets;
 saveState();
 renderChapel();
 playChime(cs.showLancets ? 587.33 : 440, 0.4, 0.018);
 });
 }
 document.getElementById('chapelBurnToggle').addEventListener('click', () => {
 const cs = ensureChapelSettings();
 cs.burnDown = !cs.burnDown;
 saveState();
 renderChapel();
 });

 document.getElementById('chapelFreshWaxBtn').addEventListener('click', () => {
 appState.candles.forEach((c, i) => {
 c.height = 58 + ((i * 11) % 24);
 c.spent = false;
 if (c.lit) c.litAt = Date.now();
 });
 saveState();
 renderChapel();
 showToast('Fresh beeswax tapers set upon the altar.');
 });

 document.getElementById('chapelRoomToneBtn').addEventListener('click', () => {
 setRoomTone(!ensureChapelSettings().roomTone);
 });

 document.getElementById('chapelLitanyBtn').addEventListener('click', () => {
 if (!appState.candles.some(c => c.lit)) return;
 litanyActive = !litanyActive;
 litanyIdx = 0;
 stopLitanyPause();
 if (litanyActive) playChime(440, 1.0, 0.022);
 renderChapel();
 });

 document.getElementById('litanyCloseBtn').addEventListener('click', () => {
 litanyActive = false; stopLitanyPause(); renderChapel();
 });
 document.getElementById('litanyPrevBtn').addEventListener('click', () => {
 litanyIdx--; stopLitanyPause(); playChime(440, 0.5, 0.02); renderChapel();
 });
 document.getElementById('litanyNextBtn').addEventListener('click', () => {
 litanyIdx++; stopLitanyPause(); playChime(523.25, 0.5, 0.02); renderChapel();
 });
 document.getElementById('litanyPause15Btn').addEventListener('click', () => startLitanyPause(15));
 document.getElementById('litanyPause30Btn').addEventListener('click', () => startLitanyPause(30));

 function syncTaperUI() {
 const count = getTaperCount();
 const badge = document.getElementById('chapelTaperCountBadge');
 if (badge) {
 badge.textContent = `🕯️ ${count} Taper${count === 1 ? '' : 's'}`;
 badge.classList.toggle('is-empty', count === 0);
 }
 const banner = document.getElementById('chapelNoTapersBanner');
 if (banner) banner.classList.toggle('hidden', count > 0);
 }
 const visitApiaryBtn = document.getElementById('chapelVisitApiaryBtn');
 if (visitApiaryBtn) {
 visitApiaryBtn.addEventListener('click', () => {
 setPendingApiaryGame('dip');
 if (window.AbbeyNav && typeof window.AbbeyNav.switchTab === 'function') {
 window.AbbeyNav.switchTab('apiary');
 }
 });
 }
 onTaperChange(syncTaperUI);

 initDustMotes();
 setInterval(() => { if (processBurnouts()) renderChapel(); }, 30000);
 window.addEventListener('abbey:windows-updated', () => {
   lastWinSig = '';
   renderChapel();
 });
 onEnter.chapel = () => { syncTaperUI(); renderChapel(); };
 onVisualModeChange(() => renderChapel());
 syncTaperUI();
 renderChapel();
 }

