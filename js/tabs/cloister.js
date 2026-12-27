import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { audioCtx, chimesEnabled, ensureAudio, playChime, onMuteChange, AbbeyShared } from '../core/audio.js';
import { showToast, CLOISTER_SIGHTINGS_KEY, getCloisterSightings, checkAllUnlocks } from '../core/unlocks.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';

/* ============================================================
 * 8. TAB 6 — THE CLOISTER (LIVING COURTYARD SOUNDSCAPE)
 * ============================================================ */
 export function initCloister() {
 const LAYER_KEYS = ['rain', 'surf', 'well', 'wind', 'organum', 'accents'];
 const active = { rain: false, surf: false, well: false, wind: false, organum: false, accents: false };
 const nodes = { rain: null, surf: null, well: null, wind: null, organum: null, accents: null };
 const timers = { well: null, accents: null };
 const layerGen = { rain: 0, surf: 0, well: 0, wind: 0, organum: 0, accents: 0 };
 const weatherMod = { rain: 1, surf: 1, well: 1, wind: 1, organum: 1, accents: 1 };
 const GAIN_MULT = { rain: 0.44, surf: 0.48, well: 0.40, wind: 0.44, organum: 0.22, accents: 0.55 };

 let masterGain = null;

 function getTargetMasterGain() {
 if (!chimesEnabled) return 0.0001;
 return Math.max(0.0001, (appState.cloisterLevels.master / 100) * 0.78);
 }

 function ensureMaster() {
 const ctx = ensureAudio();
 if (!ctx) return null;
 if (!masterGain) {
 masterGain = ctx.createGain();
 masterGain.gain.setValueAtTime(getTargetMasterGain(), ctx.currentTime);
 masterGain.connect(ctx.destination);
 }
 return masterGain;
 }

 if (window.AbbeyShared && window.AbbeyShared.onMuteChange) {
 window.AbbeyShared.onMuteChange(() => {
 if (masterGain && audioCtx) {
 const now = audioCtx.currentTime;
 masterGain.gain.cancelScheduledValues(now);
 masterGain.gain.setTargetAtTime(getTargetMasterGain(), now, 0.35);
 }
 });
 }

 function makeNoise(type = 'pink', sec = 4) {
 const len = Math.max(1024, Math.floor(audioCtx.sampleRate * sec));
 const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
 const d = buf.getChannelData(0);
 if (type === 'brown') {
 let last = 0;
 for (let i = 0; i < len; i++) {
 const w = Math.random() * 2 - 1;
 d[i] = (last + 0.02 * w) / 1.02;
 last = d[i];
 d[i] *= 3.1;
 }
 } else {
 let b0 = 0, b1 = 0, b2 = 0;
 for (let i = 0; i < len; i++) {
 const w = Math.random() * 2 - 1;
 b0 = 0.997 * b0 + w * 0.029;
 b1 = 0.985 * b1 + w * 0.032;
 b2 = 0.950 * b2 + w * 0.048;
 d[i] = (b0 + b1 + b2 + w * 0.18) * 0.28;
 }
 }
 return buf;
 }

 function computeLayerGain(k) {
 const lvl = (appState.cloisterLevels[k] || 0) / 100;
 const mod = appState.cloisterLivingWeather ? weatherMod[k] : 1;
 return Math.max(0.0001, lvl * (GAIN_MULT[k] || 0.42) * mod);
 }

 function triggerLightningVisual() {
 const rect = document.getElementById('cloisterLightningRect');
 if (!rect) return;
 rect.style.opacity = '0.55';
 setTimeout(() => { rect.style.opacity = '0.12'; }, 120);
 setTimeout(() => { rect.style.opacity = '0.38'; }, 210);
 setTimeout(() => { rect.style.opacity = '0'; }, 340);
 }

 function triggerAccentVisual() {
 const ring = document.getElementById('cloisterAccentRing');
 if (!ring) return;
 ring.classList.remove('flash');
 void ring.getBoundingClientRect();
 ring.classList.add('flash');
 }

 function playDistantThunder(bus, vol) {
 if (!audioCtx || !bus) return;
 const now = audioCtx.currentTime;
 const src = audioCtx.createBufferSource();
 src.buffer = makeNoise('brown', 4.2);
 const lp = audioCtx.createBiquadFilter();
 lp.type = 'lowpass';
 lp.frequency.setValueAtTime(145, now);
 lp.frequency.exponentialRampToValueAtTime(52, now + 3.8);
 const g = audioCtx.createGain();
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(Math.max(0.001, vol * 0.55), now + 0.35);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 4.0);
 src.connect(lp); lp.connect(g); g.connect(bus);
 src.start(now); src.stop(now + 4.1);
 triggerLightningVisual();
 }

 function playDistantBellAccent(bus, vol) {
 if (!audioCtx || !bus) return;
 const now = audioCtx.currentTime;
 const notes = [196.0, 220.0, 261.63];
 const base = notes[Math.floor(Math.random() * notes.length)];
 [1.0, 2.0, 2.4].forEach((r, idx) => {
 const osc = audioCtx.createOscillator();
 const g = audioCtx.createGain();
 osc.type = 'sine';
 osc.frequency.setValueAtTime(base * r, now);
 const a = (idx === 0 ? 0.14 : idx === 1 ? 0.06 : 0.03) * vol;
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(Math.max(0.0002, a), now + 0.04);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);
 osc.connect(g); g.connect(bus);
 osc.start(now); osc.stop(now + 4.4);
 });
 triggerAccentVisual();
 }

 function playEveningBirdAccent(bus, vol) {
 if (!audioCtx || !bus) return;
 const now = audioCtx.currentTime;
 const chirps = 2 + Math.floor(Math.random() * 2);
 for (let i = 0; i < chirps; i++) {
 const t = now + i * 0.24;
 const osc = audioCtx.createOscillator();
 const g = audioCtx.createGain();
 const f0 = 1850 + Math.random() * 650;
 osc.type = 'sine';
 osc.frequency.setValueAtTime(f0, t);
 osc.frequency.exponentialRampToValueAtTime(f0 * (Math.random() > 0.5 ? 1.22 : 0.84), t + 0.14);
 g.gain.setValueAtTime(0.0001, t);
 g.gain.linearRampToValueAtTime(Math.max(0.0002, 0.045 * vol), t + 0.03);
 g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
 osc.connect(g); g.connect(bus);
 osc.start(t); osc.stop(t + 0.2);
 }
 triggerAccentVisual();
 }

 function startLayer(k, fadeSec = 1.5) {
 const master = ensureMaster();
 if (!master) return;
 if (nodes[k]) {
 updateLayerGain(k, fadeSec);
 return;
 }
 layerGen[k]++;
 const now = audioCtx.currentTime;
 const targetG = computeLayerGain(k);

 if (k === 'rain') {
 const src = audioCtx.createBufferSource(); src.buffer = makeNoise('pink', 4); src.loop = true;
 const hp = audioCtx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 390;
 const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);
 src.connect(hp); hp.connect(lp); lp.connect(gain); gain.connect(master); src.start(now);
 nodes.rain = { stop: () => { try { src.stop(); } catch (e) {} }, gain, filter: lp };
 } else if (k === 'surf') {
 const src = audioCtx.createBufferSource(); src.buffer = makeNoise('brown', 5); src.loop = true;
 const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
 const lfo = audioCtx.createOscillator(); const lfoG = audioCtx.createGain();
 lfo.type = 'sine'; lfo.frequency.value = 0.095; lfoG.gain.value = 190;
 lfo.connect(lfoG); lfoG.connect(lp.frequency);
 const swellGain = audioCtx.createGain(); swellGain.gain.value = 0.72;
 const ampLfo = audioCtx.createOscillator(); const ampLfoG = audioCtx.createGain();
 ampLfo.type = 'sine'; ampLfo.frequency.value = 0.095; ampLfoG.gain.value = 0.26;
 ampLfo.connect(ampLfoG); ampLfoG.connect(swellGain.gain);
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);
 src.connect(lp); lp.connect(swellGain); swellGain.connect(gain); gain.connect(master);
 src.start(now); lfo.start(now); ampLfo.start(now);
 nodes.surf = { stop: () => { try { src.stop(); lfo.stop(); ampLfo.stop(); } catch (e) {} }, gain, filter: lp };
 } else if (k === 'well') {
 const src = audioCtx.createBufferSource(); src.buffer = makeNoise('pink', 4); src.loop = true;
 const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 920; bp.Q.value = 2.6;
 const lfo = audioCtx.createOscillator(); const lfoG = audioCtx.createGain();
 lfo.frequency.value = 0.28; lfoG.gain.value = 220;
 lfo.connect(lfoG); lfoG.connect(bp.frequency);
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);
 src.connect(bp); bp.connect(gain); gain.connect(master);
 src.start(now); lfo.start(now);

 timers.well = setInterval(() => {
 if (!active.well || !audioCtx || !nodes.well || Math.random() > 0.55) return;
 const t = audioCtx.currentTime;
 const drop = audioCtx.createOscillator();
 const dg = audioCtx.createGain();
 const f = 780 + Math.random() * 680;
 drop.type = 'sine';
 drop.frequency.setValueAtTime(f, t);
 drop.frequency.exponentialRampToValueAtTime(f * 1.38, t + 0.065);
 dg.gain.setValueAtTime(0.0001, t);
 dg.gain.linearRampToValueAtTime(0.035, t + 0.01);
 dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
 drop.connect(dg); dg.connect(nodes.well.gain);
 drop.start(t); drop.stop(t + 0.1);
 }, 420);
 nodes.well = { stop: () => { try { src.stop(); lfo.stop(); } catch (e) {} }, gain };
 } else if (k === 'wind') {
 const src = audioCtx.createBufferSource(); src.buffer = makeNoise('pink', 5); src.loop = true;
 const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 430; bp.Q.value = 3.4;
 const lfo = audioCtx.createOscillator(); const lfoG = audioCtx.createGain();
 lfo.frequency.value = 0.085; lfoG.gain.value = 210;
 lfo.connect(lfoG); lfoG.connect(bp.frequency);
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);
 src.connect(bp); bp.connect(gain); gain.connect(master); src.start(now); lfo.start(now);
 nodes.wind = { stop: () => { try { src.stop(); lfo.stop(); } catch (e) {} }, gain, filter: bp };
 } else if (k === 'organum') {
 const freqs = [110.0, 164.81, 220.0, 220.6];
 const oscs = freqs.map((f, idx) => {
 const o = audioCtx.createOscillator();
 o.type = idx < 2 ? 'sawtooth' : 'triangle';
 o.frequency.value = f;
 return o;
 });
 const mix = audioCtx.createGain(); mix.gain.value = 0.25;
 const f1 = audioCtx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 420; f1.Q.value = 3.2;
 const f2 = audioCtx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 860; f2.Q.value = 4.2;
 const lp = audioCtx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);

 oscs.forEach(o => o.connect(mix));
 mix.connect(f1); mix.connect(f2);
 f1.connect(lp); f2.connect(lp);
 lp.connect(gain); gain.connect(master);
 oscs.forEach(o => o.start(now));
 nodes.organum = {
 stop: () => { oscs.forEach(o => { try { o.stop(); } catch (e) {} }); },
 gain,
 filter: lp
 };
 } else if (k === 'accents') {
 const gain = audioCtx.createGain();
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.linearRampToValueAtTime(targetG, now + fadeSec);
 gain.connect(master);
 nodes.accents = { stop: () => { try { gain.disconnect(); } catch (e) {} }, gain };

 const scheduleAccent = () => {
 if (!active.accents || !nodes.accents) return;
 const isStormy = (active.rain && appState.cloisterLevels.rain >= 55) && (active.wind || active.surf);
 const hr = new Date().getHours();
 const isDay = hr >= 6 && hr <= 19;
 const r = Math.random();
 if (isStormy && r < 0.45) {
 playDistantThunder(nodes.accents.gain, 0.9);
 } else if (isDay && r < 0.72) {
 playEveningBirdAccent(nodes.accents.gain, 0.85);
 } else {
 playDistantBellAccent(nodes.accents.gain, 0.85);
 }
 const nextMs = 6500 + Math.random() * 9500;
 timers.accents = setTimeout(scheduleAccent, nextMs);
 };
 timers.accents = setTimeout(scheduleAccent, 1800);
 }
 }

 function stopLayer(k, fadeSec = 1.5) {
 if (timers[k]) {
 clearInterval(timers[k]);
 clearTimeout(timers[k]);
 timers[k] = null;
 }
 const n = nodes[k];
 if (!n) return;
 const myGen = ++layerGen[k];
 nodes[k] = null;
 try {
 const now = audioCtx.currentTime;
 n.gain.gain.cancelScheduledValues(now);
 n.gain.gain.setValueAtTime(Math.max(0.0001, n.gain.gain.value), now);
 n.gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
 setTimeout(() => {
 try { n.stop(); } catch (e) {}
 }, Math.round(fadeSec * 1000) + 120);
 } catch (e) {
 try { n.stop(); } catch (err) {}
 }
 return myGen;
 }

 function updateLayerGain(k, rampSec = 0.25) {
 if (!nodes[k] || !audioCtx) return;
 const now = audioCtx.currentTime;
 const target = computeLayerGain(k);
 nodes[k].gain.gain.cancelScheduledValues(now);
 if (rampSec >= 0.8) {
 nodes[k].gain.gain.setValueAtTime(Math.max(0.0001, nodes[k].gain.gain.value), now);
 nodes[k].gain.gain.linearRampToValueAtTime(target, now + rampSec);
 } else {
 nodes[k].gain.gain.setTargetAtTime(target, now, Math.max(0.05, rampSec * 0.4));
 }
 }

 function buildCloisterMoonSvg(phase, cx, cy, r) {
 const p = ((phase % 1) + 1) % 1;
 const k = Math.cos(p * Math.PI * 2);
 const rx = Math.abs(k) * r;
 const waxing = p < 0.5;
 let litPath = '';
 if (p < 0.015 || p > 0.985) {
 litPath = '';
 } else if (Math.abs(p - 0.5) < 0.015) {
 litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f7ecc6" />`;
 } else if (waxing) {
 const sweepInner = k > 0 ? 0 : 1;
 litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="#f7ecc6" />`;
 } else {
 const sweepInner = k > 0 ? 1 : 0;
 litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="#f7ecc6" />`;
 }
 return `
 <circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="rgba(247,230,178,0.16)" />
 <circle cx="${cx}" cy="${cy}" r="${r}" fill="#14182a" stroke="rgba(247,224,158,0.45)" stroke-width="1" />
 ${litPath}
 `;
 }

 function buildCrateredMoonSvg(phase, cx, cy, r) {
 const p = ((phase % 1) + 1) % 1;
 const k = Math.cos(p * Math.PI * 2);
 const rx = Math.abs(k) * r;
 const waxing = p < 0.5;
 let litPath = '';
 if (p < 0.015 || p > 0.985) {
 litPath = '';
 } else if (Math.abs(p - 0.5) < 0.015) {
 litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ciMoonLit)" />`;
 } else if (waxing) {
 const sweepInner = k > 0 ? 0 : 1;
 litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="url(#ciMoonLit)" />`;
 } else {
 const sweepInner = k > 0 ? 1 : 0;
 litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z" fill="url(#ciMoonLit)" />`;
 }
 const mares = `
 <g clip-path="url(#ciMoonClip)" pointer-events="none">
 <ellipse cx="${cx - r * 0.25}" cy="${cy - r * 0.22}" rx="${r * 0.28}" ry="${r * 0.22}" fill="rgba(110,118,128,0.28)" />
 <ellipse cx="${cx + r * 0.22}" cy="${cy - r * 0.1}" rx="${r * 0.22}" ry="${r * 0.28}" fill="rgba(100,108,118,0.24)" />
 <circle cx="${cx - r * 0.1}" cy="${cy + r * 0.3}" r="${r * 0.19}" fill="rgba(96,104,116,0.24)" />
 <circle cx="${cx + r * 0.3}" cy="${cy + r * 0.34}" r="${r * 0.12}" fill="rgba(88,96,108,0.22)" />
 <circle cx="${cx - r * 0.42}" cy="${cy + r * 0.16}" r="${r * 0.1}" fill="rgba(92,100,112,0.2)" />
 </g>`;
 return `
 <circle cx="${cx}" cy="${cy}" r="${r * 2.1}" fill="url(#ciMoonHalo)" />
 <circle cx="${cx}" cy="${cy}" r="${r}" fill="#141826" stroke="rgba(247,228,176,0.34)" stroke-width="0.7" />
 <g clip-path="url(#ciMoonClip)">${litPath}</g>
 ${litPath ? mares : ''}
 `;
 }

 function buildOrganicIvyCluster(side) {
 const isL = side === 'left';
 const dir = isL ? 1 : -1;
 const bx = isL ? 46 : 314;
 const leaves = [
 [10, 56, 4.6, 2.5, 22, '#2d5a3b'], [17, 66, 3.8, 2.1, -18, '#3d7048'],
 [8, 76, 5.1, 2.7, 30, '#234a30'], [19, 86, 4.2, 2.3, -24, '#346341'],
 [11, 98, 4.8, 2.6, 16, '#285235'], [21, 108, 3.5, 1.9, 34, '#43784e'],
 [9, 118, 4.4, 2.4, -14, '#1f422b'], [16, 128, 3.6, 2.0, 20, '#325f3e'],
 [6, 138, 3.2, 1.8, -22, '#254a32'], [14, 48, 3.9, 2.2, 12, '#3a6c45']
 ];
 const stem = `M ${bx} 38 Q ${bx + dir * 18} 60 ${bx + dir * 12} 88 Q ${bx + dir * 24} 112 ${bx + dir * 8} 142`;
 const stem2 = `M ${bx + dir * 6} 58 Q ${bx + dir * 26} 76 ${bx + dir * 18} 102`;
 const leafHtml = leaves.map(([ox, y, rx, ry, rot, col]) => {
 const lx = bx + dir * ox;
 const ang = isL ? rot : -rot;
 return `<g transform="translate(${lx},${y}) rotate(${ang})">
 <ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="${col}" stroke="#0d1c13" stroke-width="0.6" />
 <line x1="${-rx * 0.7}" y1="0" x2="${rx * 0.65}" y2="0" stroke="rgba(182,216,154,0.28)" stroke-width="0.45" />
 </g>`;
 }).join('');
 return `<g class="${isL ? 'ivy-left' : 'ivy-right'}">
 <path d="${stem}" fill="none" stroke="#262119" stroke-width="1.9" stroke-linecap="round" />
 <path d="${stem2}" fill="none" stroke="#2d261c" stroke-width="1.2" stroke-linecap="round" />
 ${leafHtml}
 </g>`;
 }

 function renderIlluminatedCloisterScene(astroArg) {
 const svg = document.getElementById('cloisterSceneSvg');
 if (!svg) return;
 const existingBack = document.getElementById('cloisterIllumBack');
 const existingFrame = document.getElementById('cloisterIllumFrame');
 if (!isIlluminated()) {
 if (existingBack) existingBack.remove();
 if (existingFrame) existingFrame.remove();
 return;
 }

 const astro = astroArg || (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : {
 skyTop: '#0d1528', skyMid: '#18243d', skyBot: '#21304a',
 starsOp: 0.75, moonOp: 0.9, sunOp: 0, phase: 0.62
 });

 const rainLevel = active.rain ? (appState.cloisterLevels.rain / 100) * weatherMod.rain : 0;
 const cloudDim = Math.max(0.28, 1 - rainLevel * 0.68);
 const starOp = Math.max(0, (astro.starsOp || 0) * cloudDim).toFixed(2);
 const rainRingsOp = active.rain ? Math.min(0.85, 0.35 + rainLevel * 0.5).toFixed(2) : '0';
 const windGlowOp = (active.surf ? 0.28 + (appState.cloisterLevels.surf / 100) * 0.32 : 0.14).toFixed(2);
 const isNight = (astro.starsOp || 0) > 0.2;
 const rimCol = isNight ? 'rgba(196,214,238,0.28)' : 'rgba(246,198,128,0.34)';

 // Deterministic pinpoint starfield
 let stars = '';
 for (let i = 0; i < 34; i++) {
 const sx = (52 + ((i * 67 + 19) % 256)).toFixed(1);
 const sy = (24 + ((i * 43 + 11) % 72)).toFixed(1);
 const sr = (i % 7 === 0 ? 1.15 : (i % 3 === 0 ? 0.85 : 0.55)).toFixed(2);
 const del = (-((i * 0.6) % 4)).toFixed(1);
 stars += `<circle cx="${sx}" cy="${sy}" r="${sr}" class="sky-star" fill="${i % 5 === 0 ? '#ffeecf' : '#eef5ff'}" style="animation-delay:${del}s;" />`;
 }

 const backMarkup = `
 <defs>
 <pattern id="ciStonePat" patternUnits="userSpaceOnUse" width="110" height="110">
 <image href="./assets/illuminated/stone-wall.webp" x="0" y="0" width="110" height="110" preserveAspectRatio="xMidYMid slice" />
 </pattern>
 <linearGradient id="ciSkyG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${astro.skyTop}" />
 <stop offset="46%" stop-color="${astro.skyMid}" />
 <stop offset="82%" stop-color="${astro.skyBot}" />
 <stop offset="100%" stop-color="${rainLevel > 0.2 ? '#182230' : '#263346'}" />
 </linearGradient>
 <radialGradient id="ciMoonHalo" cx="50%" cy="50%" r="50%">
 <stop offset="0%" stop-color="#f7edd0" stop-opacity="0.46" />
 <stop offset="38%" stop-color="#bfd2ea" stop-opacity="0.20" />
 <stop offset="100%" stop-color="#141c2c" stop-opacity="0" />
 </radialGradient>
 <radialGradient id="ciMoonLit" cx="38%" cy="35%" r="65%">
 <stop offset="0%" stop-color="#fff8e4" />
 <stop offset="68%" stop-color="#e9dec0" />
 <stop offset="100%" stop-color="#bfb394" />
 </radialGradient>
 <clipPath id="ciMoonClip"><circle cx="118" cy="60" r="14.5" /></clipPath>
 <linearGradient id="ciSeaG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="#132638" />
 <stop offset="100%" stop-color="#0b1724" />
 </linearGradient>
 <linearGradient id="ciTurfG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="#223626" />
 <stop offset="38%" stop-color="#192a1e" />
 <stop offset="100%" stop-color="#0d1711" />
 </linearGradient>
 <linearGradient id="ciHazeG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="rgba(168,188,214,0.16)" />
 <stop offset="100%" stop-color="rgba(168,188,214,0)" />
 </linearGradient>
 <linearGradient id="ciWaterG" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="#0e2230" />
 <stop offset="55%" stop-color="#091824" />
 <stop offset="100%" stop-color="#050d15" />
 </linearGradient>
 <radialGradient id="ciVignette" cx="50%" cy="46%" r="62%">
 <stop offset="55%" stop-color="rgba(0,0,0,0)" />
 <stop offset="100%" stop-color="rgba(6,5,8,0.62)" />
 </radialGradient>
 <filter id="ciGrain" x="0%" y="0%" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
 <feColorMatrix type="saturate" values="0" />
 </filter>
 <mask id="ciArchCutout">
 <rect width="360" height="205" fill="#fff" />
 <path d="M44 186 L44 102 Q44 26 180 18 Q316 26 316 102 L316 186 Z" fill="#000" />
 </mask>
 </defs>
 <rect width="360" height="205" fill="#121014" />
 <g clip-path="url(#cArchClip)">
 <!-- Multi-stop atmospheric sky -->
 <rect x="36" y="14" width="288" height="176" fill="url(#ciSkyG)" />
 <!-- Pinpoint twinkling starfield (dimmed behind clouds/rain) -->
 <g opacity="${starOp}">${stars}</g>
 <!-- Moon with crater/mare texture & atmospheric halo -->
 <g opacity="${(astro.moonOp ?? 0.9).toFixed(2)}">${buildCrateredMoonSvg(astro.phase ?? 0.62, 118, 60, 14.5)}</g>
 <!-- Drifting cloud banks with silver/amber rim lighting -->
 <g class="cloister-cloud-bank" opacity="${(0.32 + rainLevel * 0.42).toFixed(2)}">
 <path d="M40 78 Q72 64 108 70 Q138 58 174 72 Q204 66 238 78 L238 92 L40 92 Z" fill="rgba(22,28,40,0.52)" stroke="${rimCol}" stroke-width="0.9" />
 <path d="M160 54 Q198 40 242 48 Q278 38 320 56 L320 72 L160 72 Z" fill="rgba(18,24,36,0.48)" stroke="${rimCol}" stroke-width="0.8" />
 </g>
 <!-- Sun (daytime) -->
 <g opacity="${(astro.sunOp ?? 0).toFixed(2)}">
 <circle cx="242" cy="66" r="46" fill="url(#cSunGlow)" />
 <circle cx="242" cy="66" r="11" fill="#fff4c8" />
 </g>
 <!-- Coastal sea horizon & moon shimmer -->
 <rect x="36" y="128" width="288" height="26" fill="url(#ciSeaG)" />
 <g opacity="${windGlowOp}">
 <ellipse cx="118" cy="134" rx="22" ry="1.8" fill="#e8e2cc" opacity="0.34" />
 <ellipse cx="118" cy="139" rx="30" ry="1.5" fill="#bfd6ea" opacity="0.26" />
 <ellipse cx="118" cy="144" rx="18" ry="1.2" fill="#e8e2cc" opacity="0.20" />
 </g>
 <!-- Distant depth haze -->
 <rect x="36" y="118" width="288" height="28" fill="url(#ciHazeG)" />
 <!-- Textured courtyard turf, patchy moss & worn stone path -->
 <path d="M36 146 Q104 128 180 139 Q256 124 324 146 L324 190 L36 190 Z" fill="url(#ciTurfG)" />
 <ellipse cx="86" cy="158" rx="38" ry="11" fill="rgba(54,84,48,0.28)" />
 <ellipse cx="272" cy="160" rx="44" ry="12" fill="rgba(48,76,44,0.26)" />
 <ellipse cx="180" cy="150" rx="52" ry="10" fill="rgba(68,94,58,0.22)" />
 <!-- Faint worn flagstone footpath toward cross -->
 <g fill="rgba(88,84,78,0.26)" stroke="rgba(16,18,16,0.34)" stroke-width="0.6">
 <ellipse cx="180" cy="156" rx="26" ry="4.2" />
 <ellipse cx="179" cy="149" rx="19" ry="3.2" />
 <ellipse cx="180" cy="143" rx="13" ry="2.4" />
 </g>
 <!-- Weathered carved granite Celtic Cross with lichen & grounded shadow -->
 <g>
 <ellipse cx="182" cy="145" rx="18" ry="3.8" fill="rgba(0,0,0,0.48)" />
 <path d="M168 145 L170 139 L190 139 L192 145 Z" fill="url(#ciStonePat)" stroke="#141312" stroke-width="0.8" />
 <rect x="176" y="95" width="8" height="45" rx="1" fill="url(#ciStonePat)" stroke="#121110" stroke-width="0.9" />
 <rect x="162" y="105" width="36" height="7" rx="1" fill="url(#ciStonePat)" stroke="#121110" stroke-width="0.9" />
 <circle cx="180" cy="108.5" r="11.2" fill="none" stroke="url(#ciStonePat)" stroke-width="3.6" />
 <circle cx="180" cy="108.5" r="11.2" fill="none" stroke="#141312" stroke-width="0.8" />
 <!-- Stone relief highlight & subtle moss/lichen tint -->
 <line x1="176.8" y1="96" x2="176.8" y2="139" stroke="rgba(242,226,188,0.28)" stroke-width="0.8" />
 <line x1="163" y1="105.8" x2="197" y2="105.8" stroke="rgba(242,226,188,0.24)" stroke-width="0.7" />
 <ellipse cx="179" cy="128" rx="3" ry="5" fill="rgba(96,126,74,0.24)" />
 <circle cx="170" cy="107" r="2.2" fill="rgba(104,132,78,0.22)" />
 </g>
 <!-- Foreground stone well/fountain basin with thick curved curb & reflective water -->
 <g>
 <ellipse cx="180" cy="186" rx="54" ry="6.5" fill="rgba(0,0,0,0.58)" />
 <path d="M126 168 L134 186 L226 186 L234 168 Z" fill="url(#ciStonePat)" stroke="#121010" stroke-width="1.2" />
 <path d="M126 168 L134 186 L226 186 L234 168 Z" fill="rgba(10,10,10,0.46)" />
 <ellipse cx="180" cy="168" rx="54.5" ry="10.4" fill="url(#ciStonePat)" stroke="#141210" stroke-width="1.4" />
 <ellipse cx="180" cy="168" rx="54.5" ry="10.4" fill="rgba(16,14,12,0.34)" stroke="rgba(232,208,158,0.24)" stroke-width="0.8" />
 <ellipse cx="180" cy="168" rx="46.2" ry="7.4" fill="url(#ciWaterG)" stroke="#0d0b0a" stroke-width="1" />
 <!-- Moon & sky reflection shimmer on dark water -->
 <ellipse cx="164" cy="168" rx="11" ry="1.8" fill="rgba(244,234,198,0.22)" />
 <ellipse cx="188" cy="169" rx="14" ry="1.9" fill="rgba(168,204,234,0.16)" />
 <!-- Raindrop impact rings when rain is active -->
 <g opacity="${rainRingsOp}" fill="none" stroke="#cde4f7" stroke-width="0.85">
 <ellipse cx="158" cy="168" rx="5" ry="1.3" class="basin-ripple" />
 <ellipse cx="196" cy="167" rx="4.5" ry="1.1" class="basin-ripple" style="animation-delay:-0.7s;" />
 <ellipse cx="176" cy="170" rx="6" ry="1.5" class="basin-ripple" style="animation-delay:-1.3s;" />
 </g>
 </g>
 <!-- Soft inner arch shadow cast onto courtyard -->
 <path d="M44 186 L44 102 Q44 26 180 18 Q316 26 316 102 L316 186" fill="none" stroke="rgba(0,0,0,0.62)" stroke-width="16" />
 </g>`;

 const frameMarkup = `
 <!-- Weathered stone archway surround (stone-wall.webp) -->
 <rect width="360" height="205" fill="url(#ciStonePat)" mask="url(#ciArchCutout)" />
 <rect width="360" height="205" fill="rgba(10,9,10,0.46)" mask="url(#ciArchCutout)" />
 <!-- Subtle damp/moss darkening near base -->
 <rect x="0" y="156" width="360" height="49" fill="rgba(16,28,16,0.34)" mask="url(#ciArchCutout)" />
 <!-- Carved bevel arch ring -->
 <path d="M44 186 L44 102 Q44 26 180 18 Q316 26 316 102 L316 186" fill="none" stroke="rgba(22,19,17,0.92)" stroke-width="10" />
 <path d="M44 186 L44 102 Q44 26 180 18 Q316 26 316 102 L316 186" fill="none" stroke="rgba(224,186,108,0.28)" stroke-width="1.2" />
 <!-- Sill ledge -->
 <rect x="28" y="184" width="304" height="16" rx="2" fill="url(#ciStonePat)" stroke="#121010" stroke-width="1.6" />
 <rect x="28" y="184" width="304" height="16" rx="2" fill="rgba(12,10,10,0.44)" />
 <line x1="30" y1="185" x2="330" y2="185" stroke="rgba(232,204,148,0.22)" stroke-width="0.9" />
 <!-- Organic climbing ivy clusters -->
 ${buildOrganicIvyCluster('left')}
 ${buildOrganicIvyCluster('right')}
 <!-- Subtle film/stone grain + vignette post-pass -->
 <rect width="360" height="205" fill="url(#ciVignette)" pointer-events="none" />
 <rect width="360" height="205" filter="url(#ciGrain)" opacity="0.045" pointer-events="none" />`;

 let backG = existingBack;
 if (!backG) {
 backG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
 backG.setAttribute('id', 'cloisterIllumBack');
 backG.setAttribute('pointer-events', 'none');
 const firstRect = svg.querySelector('rect');
 if (firstRect && firstRect.nextSibling) svg.insertBefore(backG, firstRect.nextSibling);
 else svg.appendChild(backG);
 }
 backG.innerHTML = backMarkup;

 let frameG = existingFrame;
 if (!frameG) {
 frameG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
 frameG.setAttribute('id', 'cloisterIllumFrame');
 frameG.setAttribute('pointer-events', 'none');
 // Insert BEFORE interactive creatures/basinHit stay clickable? No, pointer-events:none lets taps pass right through!
 svg.appendChild(frameG);
 }
 frameG.innerHTML = frameMarkup;
 }

 function updateCloisterSky() {
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : null;
 if (astro) {
 const topEl = document.getElementById('cSkyTop');
 const midEl = document.getElementById('cSkyMid');
 const botEl = document.getElementById('cSkyBot');
 if (topEl) topEl.setAttribute('stop-color', astro.skyTop);
 if (midEl) midEl.setAttribute('stop-color', astro.skyMid);
 if (botEl) botEl.setAttribute('stop-color', astro.skyBot);

 const starsG = document.getElementById('cloisterStarsGroup');
 if (starsG) starsG.style.opacity = String(astro.starsOp);
 const sunG = document.getElementById('cloisterSunGroup');
 if (sunG) sunG.style.opacity = String(astro.sunOp);
 const moonG = document.getElementById('cloisterMoonGroup');
 if (moonG) {
 moonG.innerHTML = buildCloisterMoonSvg(astro.phase, 118, 62, 13.5);
 moonG.style.opacity = String(astro.moonOp);
 }

 const skyLbl = document.getElementById('cloisterSkyLabel');
 if (skyLbl) skyLbl.textContent = astro.hourName;
 const moonLbl = document.getElementById('cloisterMoonLabel');
 if (moonLbl) moonLbl.textContent = `${astro.moonName} (${astro.illum}%)`;
 }
 renderIlluminatedCloisterScene(astro);
 }

 function updateCloisterUI() {
 const map = [
 ['rain', 'toggleRain', 'layerCardRain', 'volRain', 'valRain'],
 ['surf', 'toggleSurf', 'layerCardSurf', 'volSurf', 'valSurf'],
 ['well', 'toggleWell', 'layerCardWell', 'volWell', 'valWell'],
 ['wind', 'toggleWind', 'layerCardWind', 'volWind', 'valWind'],
 ['organum', 'toggleOrganum', 'layerCardOrganum', 'volOrganum', 'valOrganum'],
 ['accents', 'toggleAccents', 'layerCardAccents', 'volAccents', 'valAccents']
 ];
 let count = 0;
 map.forEach(([k, b, c, s, v]) => {
 const on = active[k];
 if (on) count++;
 const lvl = appState.cloisterLevels[k];
 const btn = document.getElementById(b);
 btn.textContent = on ? 'On' : 'Off';
 btn.classList.toggle('active', on);
 document.getElementById(c).classList.toggle('on', on);
 document.getElementById(s).value = String(lvl);
 document.getElementById(v).textContent = `${lvl}%`;
 });

 const rainOp = active.rain ? Math.max(0.28, (appState.cloisterLevels.rain / 100) * weatherMod.rain) : 0;
 const surfOp = active.surf ? Math.max(0.28, (appState.cloisterLevels.surf / 100) * weatherMod.surf) : 0;
 const wellOp = active.well ? Math.max(0.32, (appState.cloisterLevels.well / 100) * weatherMod.well) : 0;
 const windOp = active.wind ? Math.max(0.25, (appState.cloisterLevels.wind / 100) * weatherMod.wind) : 0;
 const orgOp = active.organum ? Math.max(0.25, (appState.cloisterLevels.organum / 100) * weatherMod.organum) : 0;
 const rippleOp = Math.max(rainOp, wellOp * 0.7);

 const setOp = (id, val) => { const el = document.getElementById(id); if (el) el.style.opacity = String(Math.min(1, val).toFixed(2)); };
 setOp('cloisterRainGroup', rainOp);
 setOp('cloisterSurfGroup', surfOp);
 setOp('cloisterWellGroup', wellOp);
 setOp('cloisterRippleGroup', rippleOp);
 setOp('cloisterWindGroup', Math.max(windOp, surfOp * 0.45));
 setOp('cloisterOrganumGroup', orgOp);

 const windSpeed = active.wind ? Math.max(2.1, 7.2 - (appState.cloisterLevels.wind / 100) * 4.5) : 9.5;
 const scene = document.getElementById('cloisterSceneSvg');
 if (scene) scene.style.setProperty('--ivy-dur', `${windSpeed.toFixed(1)}s`);

 const lwBtn = document.getElementById('livingWeatherBtn');
 if (lwBtn) {
 lwBtn.classList.toggle('active', appState.cloisterLivingWeather);
 lwBtn.textContent = appState.cloisterLivingWeather ? '🍃 Living Weather: On' : '🍃 Living Weather: Off';
 }

 document.getElementById('volMaster').value = String(appState.cloisterLevels.master);
 document.getElementById('valMaster').textContent = `${appState.cloisterLevels.master}%`;
 document.getElementById('cloisterActiveBadge').textContent = count === 0 ? 'Silence' : `${count} Layer${count > 1 ? 's' : ''} Active`;
 document.getElementById('cloisterStatusPill').classList.toggle('hidden', count === 0);
 if (isIlluminated()) renderIlluminatedCloisterScene();
 }

 function tickLivingWeather() {
 const t = Date.now() / 1000;
 const noteEl = document.getElementById('cloisterWeatherNote');
 const anyOn = LAYER_KEYS.some(k => active[k]);

 if (!appState.cloisterLivingWeather || !anyOn) {
 LAYER_KEYS.forEach(k => { weatherMod[k] = 1; });
 if (noteEl) noteEl.textContent = anyOn ? 'Steady courtyard mix' : 'Still courtyard air';
 return;
 }

 weatherMod.rain = 0.80 + 0.28 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 37)));
 weatherMod.surf = 0.78 + 0.30 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 46) + 1.1));
 weatherMod.well = 0.88 + 0.18 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 29) + 2.3));
 weatherMod.wind = 0.72 + 0.38 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 31) + 0.6));
 weatherMod.organum = 0.86 + 0.20 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 58) + 1.9));
 weatherMod.accents = 0.90 + 0.16 * (0.5 + 0.5 * Math.sin(t * (Math.PI * 2 / 43)));

 LAYER_KEYS.forEach(k => {
 if (active[k] && nodes[k]) updateLayerGain(k, 1.4);
 });

 if (noteEl) {
 if (active.wind && weatherMod.wind > 1.02) noteEl.textContent = 'Coastal gust rising across the arches';
 else if (active.rain && weatherMod.rain > 1.01) noteEl.textContent = 'Passing shower upon the stone';
 else if (active.surf && weatherMod.surf > 1.01) noteEl.textContent = 'North Sea tide swelling softly';
 else if (active.organum) noteEl.textContent = 'Warm chant drifting from the choir';
 else noteEl.textContent = 'Gentle hush over the cloister garth';
 }
 updateCloisterUI();
 }

 const setLayer = (k, on, fadeSec = 1.5) => {
 active[k] = on;
 if (on) startLayer(k, fadeSec);
 else stopLayer(k, fadeSec);
 updateCloisterUI();
 };

 [
 ['rain', 'toggleRain', 'volRain'],
 ['surf', 'toggleSurf', 'volSurf'],
 ['well', 'toggleWell', 'volWell'],
 ['wind', 'toggleWind', 'volWind'],
 ['organum', 'toggleOrganum', 'volOrganum'],
 ['accents', 'toggleAccents', 'volAccents']
 ].forEach(([k, b, s]) => {
 document.getElementById(b).addEventListener('click', () => setLayer(k, !active[k], 1.5));
 document.getElementById(s).addEventListener('input', e => {
 appState.cloisterLevels[k] = Number(e.target.value);
 updateLayerGain(k, 0.2);
 updateCloisterUI();
 saveState();
 });
 });

 document.getElementById('volMaster').addEventListener('input', e => {
 appState.cloisterLevels.master = Number(e.target.value);
 if (masterGain && audioCtx) {
 masterGain.gain.setTargetAtTime(getTargetMasterGain(), audioCtx.currentTime, 0.12);
 }
 updateCloisterUI();
 saveState();
 });

 document.getElementById('livingWeatherBtn').addEventListener('click', () => {
 appState.cloisterLivingWeather = !appState.cloisterLivingWeather;
 saveState();
 tickLivingWeather();
 updateCloisterUI();
 showToast(appState.cloisterLivingWeather ? 'Living Weather enabled.' : 'Living Weather paused.');
 });

 document.getElementById('cloisterSilenceBtn').addEventListener('click', () => {
 LAYER_KEYS.forEach(k => setLayer(k, false, 1.5));
 });

 const PRESETS = {
 vespers: { rain: [true, 62], surf: [false, 35], well: [true, 36], wind: [false, 25], organum: [true, 34], accents: [false, 35] },
 iona: { rain: [true, 74], surf: [true, 66], well: [false, 30], wind: [true, 68], organum: [false, 25], accents: [true, 55] },
 dawn: { rain: [false, 25], surf: [true, 54], well: [true, 44], wind: [true, 38], organum: [false, 25], accents: [true, 48] },
 chant: { rain: [true, 34], surf: [false, 30], well: [true, 32], wind: [false, 20], organum: [true, 52], accents: [true, 36] }
 };

 document.querySelectorAll('[data-preset]').forEach(btn => {
 btn.addEventListener('click', () => {
 const p = PRESETS[btn.getAttribute('data-preset')];
 if (!p) return;
 LAYER_KEYS.forEach(k => {
 appState.cloisterLevels[k] = p[k][1];
 setLayer(k, p[k][0], 1.5);
 if (p[k][0]) updateLayerGain(k, 1.5);
 });
 saveState();
 updateCloisterUI();
 });
 });

 setInterval(tickLivingWeather, 2500);
 setInterval(updateCloisterSky, 60000);

 // Custom Mix save/recall (localStorage)
 const MIX_KEY = 'abbey_cloister_my_mix_v1';
 const saveMixBtn = document.getElementById('cloisterSaveMixBtn');
 const myMixBtn = document.getElementById('cloisterMyMixBtn');
 if (saveMixBtn) {
 saveMixBtn.addEventListener('click', () => {
 const payload = { active: { ...active }, levels: { ...appState.cloisterLevels } };
 try { localStorage.setItem(MIX_KEY, JSON.stringify(payload)); } catch (e) {}
 showToast('Saved current soundscape as My Mix.');
 playChime(587.33, 0.5, 0.02);
 });
 }
 if (myMixBtn) {
 myMixBtn.addEventListener('click', () => {
 try {
 const raw = localStorage.getItem(MIX_KEY);
 if (!raw) { showToast('Tap Save Mix first to store your blend.'); return; }
 const p = JSON.parse(raw);
 LAYER_KEYS.forEach(k => {
 if (p.levels && Number.isFinite(Number(p.levels[k]))) appState.cloisterLevels[k] = Number(p.levels[k]);
 const shouldBeOn = Boolean(p.active && p.active[k]);
 setLayer(k, shouldBeOn, 1.5);
 if (shouldBeOn) updateLayerGain(k, 1.5);
 });
 saveState(); updateCloisterUI();
 showToast('Loaded My Mix.');
 } catch (e) { showToast('Could not load saved mix.'); }
 });
 }

 // Sleep / Fade-Out timer for Cloister (15m / 30m / 60m)
 let clSleepInt = null, clSleepRem = 0;
 function setCloisterSleep(mins) {
 if (clSleepInt) { clearInterval(clSleepInt); clSleepInt = null; }
 if (masterGain && audioCtx) {
 masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
 masterGain.gain.setTargetAtTime(getTargetMasterGain(), audioCtx.currentTime, 0.3);
 }
 document.querySelectorAll('[data-cloister-sleep]').forEach(btn => {
 btn.classList.toggle('active', Number(btn.getAttribute('data-cloister-sleep')) === mins);
 });
 const stEl = document.getElementById('cloisterSleepStatus');
 if (!mins) {
 clSleepRem = 0;
 if (stEl) stEl.classList.add('hidden');
 return;
 }
 clSleepRem = mins * 60;
 if (stEl) stEl.classList.remove('hidden');
 const upd = () => {
 const m = Math.floor(clSleepRem / 60), s = clSleepRem % 60;
 if (stEl) stEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
 };
 upd();
 clSleepInt = setInterval(() => {
 clSleepRem = Math.max(0, clSleepRem - 1);
 upd();
 if (clSleepRem <= 60 && masterGain && audioCtx) {
 const fade = Math.max(0.0001, getTargetMasterGain() * (clSleepRem / 60));
 masterGain.gain.setTargetAtTime(fade, audioCtx.currentTime, 0.4);
 }
 if (clSleepRem <= 0) {
 clearInterval(clSleepInt); clSleepInt = null;
 if (stEl) stEl.classList.add('hidden');
 LAYER_KEYS.forEach(k => setLayer(k, false, 0.8));
 document.querySelectorAll('[data-cloister-sleep]').forEach(btn => {
 btn.classList.toggle('active', Number(btn.getAttribute('data-cloister-sleep')) === 0);
 });
 showToast('Cloister faded softly to silence.');
 }
 }, 1000);
 }
 document.querySelectorAll('[data-cloister-sleep]').forEach(btn => {
 btn.addEventListener('click', () => setCloisterSleep(Number(btn.getAttribute('data-cloister-sleep'))));
 });
 // --- Interactive Stone Well Ripples ---
 const SVG_NS = 'http://www.w3.org/2000/svg';
 const basinHit = document.getElementById('cloisterBasinHit');
 const tapRipplesLayer = document.getElementById('cloisterTapRipples');
 const WELL_NOTES = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66]; // D5 pentatonic
 let wellNoteIdx = 0;

 function playWellDropNote() {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const f = WELL_NOTES[wellNoteIdx % WELL_NOTES.length];
 wellNoteIdx = (wellNoteIdx + 1 + Math.floor(Math.random() * 2)) % WELL_NOTES.length;
 const osc = ctx.createOscillator();
 const g = ctx.createGain();
 osc.type = 'sine';
 osc.frequency.setValueAtTime(f * 0.96, now);
 osc.frequency.exponentialRampToValueAtTime(f * 1.04, now + 0.09);
 osc.frequency.exponentialRampToValueAtTime(f, now + 0.28);
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(0.036, now + 0.015);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
 osc.connect(g);
 g.connect(ctx.destination);
 osc.start(now);
 osc.stop(now + 1.2);
 } catch (e) {}
 }

 function spawnWellRipple(cx, cy) {
 if (!tapRipplesLayer) return;
 [0, 220].forEach((delay, idx) => {
 setTimeout(() => {
 const el = document.createElementNS(SVG_NS, 'ellipse');
 el.setAttribute('cx', cx.toFixed(1));
 el.setAttribute('cy', cy.toFixed(1));
 el.setAttribute('rx', idx === 0 ? '14' : '11');
 el.setAttribute('ry', idx === 0 ? '3.8' : '2.9');
 el.setAttribute('stroke', idx === 0 ? '#d8f0ff' : '#f7d682');
 el.setAttribute('stroke-width', idx === 0 ? '1.35' : '1.0');
 el.setAttribute('class', 'cloister-tap-ripple');
 tapRipplesLayer.appendChild(el);
 setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 1750);
 }, delay);
 });
 playWellDropNote();
 }

 function handleBasinTap(e) {
 const svg = document.getElementById('cloisterSceneSvg');
 let sx = 180, sy = 168;
 if (svg && e && typeof e.clientX === 'number') {
 const rect = svg.getBoundingClientRect();
 if (rect.width > 0 && rect.height > 0) {
 sx = ((e.clientX - rect.left) / rect.width) * 360;
 sy = ((e.clientY - rect.top) / rect.height) * 205;
 sx = Math.max(142, Math.min(218, sx));
 sy = Math.max(163.5, Math.min(172.5, sy));
 }
 }
 spawnWellRipple(sx, sy);
 }
 if (basinHit) {
 basinHit.addEventListener('pointerdown', handleBasinTap);
 basinHit.addEventListener('keydown', e => {
 if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spawnWellRipple(180, 168); }
 });
 }

 // --- Coastal Bird & Evening Firefly Sightings ---
 const creaturesLayer = document.getElementById('cloisterCreaturesLayer');
 const sightingsCountEl = document.getElementById('cloisterSightingsCount');
 let cloisterSightings = getCloisterSightings();
 const activeCreatures = [];
 let creatureRafId = null;
 let creatureSpawnTimer = null;

 function syncSightingsUI() {
 if (sightingsCountEl) sightingsCountEl.textContent = String(cloisterSightings.count);
 }
 function saveSighting(desc) {
 cloisterSightings.count += 1;
 cloisterSightings.last = desc;
 try { localStorage.setItem(CLOISTER_SIGHTINGS_KEY, JSON.stringify(cloisterSightings)); } catch (e) {}
 syncSightingsUI();
 const noteEl = document.getElementById('cloisterWeatherNote');
 if (noteEl) noteEl.textContent = desc;
 checkAllUnlocks(true);
 }

 function spawnCreatureSpark(x, y, color) {
 if (!creaturesLayer) return;
 const c = document.createElementNS(SVG_NS, 'circle');
 c.setAttribute('cx', x.toFixed(1));
 c.setAttribute('cy', y.toFixed(1));
 c.setAttribute('r', '7');
 c.setAttribute('fill', 'none');
 c.setAttribute('stroke', color);
 c.setAttribute('stroke-width', '1.8');
 c.setAttribute('class', 'cloister-spark');
 creaturesLayer.appendChild(c);
 setTimeout(() => { if (c.parentNode) c.parentNode.removeChild(c); }, 900);
 }

 function spawnCloisterVisitor() {
 const tabEl = document.getElementById('tab-cloister');
 if (!creaturesLayer || !tabEl || !tabEl.classList.contains('active') || document.hidden) return;
 if (activeCreatures.length >= 2) return;

 const hr = new Date().getHours();
 const isDay = hr >= 6 && hr <= 18;
 const g = document.createElementNS(SVG_NS, 'g');
 g.setAttribute('class', 'cloister-creature');
 const nowMs = performance.now();

 let item;
 if (isDay) {
 const leftToRight = Math.random() > 0.5;
 const startX = leftToRight ? 36 : 324;
 const endX = leftToRight ? 324 : 36;
 const baseY = 46 + Math.random() * 42;
 const durMs = 9500 + Math.random() * 3000;
 g.innerHTML = `
 <circle cx="0" cy="0" r="18" fill="transparent" />
 <path class="cloister-bird-wing" d="M-10,2 Q-5,-5 0,0 Q5,-5 10,2" fill="none" stroke="#e9e2d2" stroke-width="1.8" stroke-linecap="round" />
 `;
 item = { type: 'bird', el: g, startX, endX, baseY, amp: 5 + Math.random() * 6, freq: 1.5, startMs: nowMs, durMs, x: startX, y: baseY };
 } else {
 const startX = 68 + Math.random() * 224;
 const baseY = 66 + Math.random() * 72;
 const driftX = (Math.random() > 0.5 ? 1 : -1) * (42 + Math.random() * 54);
 const durMs = 10000 + Math.random() * 4000;
 g.innerHTML = `
 <circle cx="0" cy="0" r="18" fill="transparent" />
 <circle class="cloister-firefly-glow" cx="0" cy="0" r="7" fill="rgba(255, 224, 128, 0.34)" />
 <circle class="cloister-firefly-glow" cx="0" cy="0" r="2.3" fill="#fff5be" />
 `;
 item = { type: 'firefly', el: g, startX, endX: Math.max(54, Math.min(306, startX + driftX)), baseY, amp: 10 + Math.random() * 10, freq: 2.2, startMs: nowMs, durMs, x: startX, y: baseY };
 }

 g.addEventListener('pointerdown', (e) => {
 e.stopPropagation();
 const idx = activeCreatures.indexOf(item);
 if (idx !== -1) activeCreatures.splice(idx, 1);
 if (g.parentNode) g.parentNode.removeChild(g);
 spawnCreatureSpark(item.x, item.y, item.type === 'bird' ? '#d8f0ff' : '#ffe68a');
 playChime(item.type === 'bird' ? 880.0 : 783.99, 0.9, 0.026);
 const birdNotes = ['Coastal tern gliding past the arch', 'Sea gull crossing the cloister sky', 'Shorebird sweeping above the garth'];
 const flyNotes = ['Evening firefly drifting by the ivy', 'Lantern firefly lingering above the well', 'Golden firefly over the stone walk'];
 const pool = item.type === 'bird' ? birdNotes : flyNotes;
 saveSighting(pool[Math.floor(Math.random() * pool.length)]);
 });

 creaturesLayer.appendChild(g);
 activeCreatures.push(item);
 startCreatureAnim();
 }

 function stepCreatures(nowMs) {
 const tabEl = document.getElementById('tab-cloister');
 if (!tabEl || !tabEl.classList.contains('active') || document.hidden || activeCreatures.length === 0) {
 creatureRafId = null;
 return;
 }
 for (let i = activeCreatures.length - 1; i >= 0; i--) {
 const c = activeCreatures[i];
 const t = (nowMs - c.startMs) / c.durMs;
 if (t >= 1) {
 if (c.el.parentNode) c.el.parentNode.removeChild(c.el);
 activeCreatures.splice(i, 1);
 continue;
 }
 c.x = c.startX + (c.endX - c.startX) * t;
 c.y = c.baseY + Math.sin(t * Math.PI * 2 * c.freq) * c.amp;
 const op = t < 0.12 ? t / 0.12 : (t > 0.85 ? (1 - t) / 0.15 : 1);
 c.el.setAttribute('transform', `translate(${c.x.toFixed(1)}, ${c.y.toFixed(1)})`);
 c.el.setAttribute('opacity', op.toFixed(2));
 }
 if (activeCreatures.length > 0) creatureRafId = requestAnimationFrame(stepCreatures);
 else creatureRafId = null;
 }

 function startCreatureAnim() {
 if (creatureRafId === null && activeCreatures.length > 0) {
 creatureRafId = requestAnimationFrame(stepCreatures);
 }
 }

 function scheduleCloisterVisitors() {
 if (creatureSpawnTimer) clearTimeout(creatureSpawnTimer);
 const tabEl = document.getElementById('tab-cloister');
 if (!tabEl || !tabEl.classList.contains('active') || document.hidden) return;
 creatureSpawnTimer = setTimeout(() => {
 spawnCloisterVisitor();
 scheduleCloisterVisitors();
 }, 7500 + Math.random() * 6500);
 }

 const cloisterTabEl = document.getElementById('tab-cloister');
 if (cloisterTabEl) {
 new MutationObserver(() => {
 if (cloisterTabEl.classList.contains('active') && !document.hidden) {
 startCreatureAnim();
 if (!creatureSpawnTimer) {
 creatureSpawnTimer = setTimeout(() => { spawnCloisterVisitor(); scheduleCloisterVisitors(); }, 2200);
 }
 } else {
 if (creatureSpawnTimer) { clearTimeout(creatureSpawnTimer); creatureSpawnTimer = null; }
 }
 }).observe(cloisterTabEl, { attributes: true, attributeFilter: ['class'] });
 }

 syncSightingsUI();
 onEnter.cloister = () => {
 updateCloisterSky();
 updateCloisterUI();
 syncSightingsUI();
 if (!creatureSpawnTimer) {
 creatureSpawnTimer = setTimeout(() => { spawnCloisterVisitor(); scheduleCloisterVisitors(); }, 2200);
 }
 };
 onVisualModeChange(() => { updateCloisterSky(); updateCloisterUI(); });
 updateCloisterSky();
 updateCloisterUI();
 }

