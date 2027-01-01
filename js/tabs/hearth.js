import { onEnter } from '../core/nav.js';
import { appState, saveState } from '../core/state.js';
import { audioCtx, chimesEnabled, ensureAudio, playChime, playClarsachPluck, onMuteChange, AbbeyShared } from '../core/audio.js';
import { showToast, unlockRefreshCallbacks, getUnlockMetrics, HEARTH_AIR_CATALOG, isHearthAirUnlocked } from '../core/unlocks.js';
import { NOTE_NAMES, midiToFreq, midiToName, midiClass, REPERTOIRE, PACE_BPM, HEARTH_PRESETS } from '../data/airs-data.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { emitGardenEvent } from '../core/garden-events.js';
import { getStoneTexture, getOakTexture, clearTextureCache, loadIlluminatedImages, getLoadedTextureImage, loadIlluminatedProps, getLoadedPropImage } from '../core/textures.js';

 /* ============================================================
 * 10. TAB 8 — THE HEARTH (CLÀRSACH, AIRS, REACTIVE FIRE & PROPS)
 * ============================================================ */
 export function initHearth() {
 const panel = document.getElementById('tab-hearth');
 const wrap = document.getElementById('hearthCanvasWrap');
 const canvas = document.getElementById('hearthCanvas');
 const ctx = canvas.getContext('2d');


 const strVib = new Float32Array(12);
 const strCols = []; // DOM references populated by buildStringBed()

 // Fire visual & particle state
 let stokeBoost = 0;
 let sleepFadeFactor = 1.0;
 let sleepRemainingSec = 0;
 let sleepIntervalId = null;
 let rafId = null;
 let harpPlaying = false;
 let firePlaying = false;
 let chimneyPlaying = false;
 let hearthPhraseLabel = 'Quiet hearth';
 let hearthActiveChord = '—';
 let hearthLastNote = '';
 let hoveredProp = null; // 'harp' | 'fire' | 'kettle' | 'mug' | null
 let kettleSteamBoost = 0;

 function updateChordReadout(chordLabel, noteMidi) {
 if (chordLabel) hearthActiveChord = chordLabel;
 if (noteMidi != null) hearthLastNote = midiToName(noteMidi);
 const el = document.getElementById('hearthChordReadout');
 if (!el) return;
 if (!harpPlaying && !hearthLastNote) { el.textContent = '♪ —'; return; }
 const parts = [];
 if (hearthActiveChord && hearthActiveChord !== '—') parts.push(hearthActiveChord);
 if (hearthLastNote) parts.push(hearthLastNote);
 el.textContent = '♪ ' + (parts.length ? parts.join(' · ') : '—');
 }

 function playKettleSteamHiss() {
 if (!chimesEnabled) return;
 if (!ensureHearthAudio() || !hearthMaster || !audioCtx) return;
 try {
 const now = audioCtx.currentTime;
 const src = audioCtx.createBufferSource();
 src.buffer = makeHearthNoise('white', 1.6);
 const hp = audioCtx.createBiquadFilter();
 hp.type = 'bandpass';
 hp.frequency.setValueAtTime(2400, now);
 hp.frequency.exponentialRampToValueAtTime(1600, now + 1.4);
 hp.Q.value = 1.4;
 const g = audioCtx.createGain();
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(0.09, now + 0.14);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
 src.connect(hp); hp.connect(g); g.connect(hearthMaster);
 src.start(now); src.stop(now + 1.55);
 } catch (e) {}
 }

 function chordNameFromRoot(rootMidi, tones) {
 const r = NOTE_NAMES[((rootMidi % 12) + 12) % 12];
 const pcs = new Set(tones.map(m => ((m % 12) + 12) % 12));
 const hasMin3 = pcs.has((rootMidi + 3) % 12);
 const hasMaj3 = pcs.has((rootMidi + 4) % 12);
 return hasMin3 ? (r + 'm') : (hasMaj3 ? r : (r + '5'));
 }

 const sparks = Array.from({ length: 38 }, () => ({
 x: 0.40 + Math.random() * 0.22,
 y: 0.72 + Math.random() * 0.12,
 vx: (Math.random() - 0.5) * 0.0012,
 vy: -(0.0018 + Math.random() * 0.0028),
 life: Math.random(),
 size: 1.1 + Math.random() * 2.1
 }));
 const smokePuffs = Array.from({ length: 14 }, (_, i) => ({
 x: 0.46 + (Math.random() - 0.5) * 0.14,
 y: 0.25 + (i / 14) * 0.48,
 r: 0.03 + Math.random() * 0.035,
 drift: Math.random() * Math.PI * 2,
 speed: 0.00055 + Math.random() * 0.00055,
 alpha: 0.05 + Math.random() * 0.06
 }));

 function getFireIntensity() {
 const base = firePlaying ? (appState.hearthSettings.fireVol / 100) : 0.22; // gentle ember glow even when audio off
 return Math.max(0.06, Math.min(1.35, (base + stokeBoost * 0.46) * (0.28 + 0.72 * sleepFadeFactor)));
 }

 function getFireStageLabel(vol) {
 if (vol < 38) return 'Low Embers';
 if (vol < 72) return 'Steady Hearth';
 return 'Roaring Blaze';
 }

 function spawnSparkBurst(count = 20) {
 for (let i = 0; i < count; i++) {
 sparks.push({
 x: 0.43 + Math.random() * 0.18,
 y: 0.73 + Math.random() * 0.07,
 vx: (Math.random() - 0.5) * 0.005,
 vy: -(0.0042 + Math.random() * 0.0058),
 life: 1.0,
 size: 1.5 + Math.random() * 2.5
 });
 }
 if (sparks.length > 86) sparks.splice(0, sparks.length - 86);
 }

 /* ------------------------------------------------------------
 * A. SHARED HEARTH AUDIO BUS + STONE-HALL CONVOLUTION REVERB
 * ------------------------------------------------------------ */
 let hearthMaster = null;
 let harpBus = null;
 let harpDry = null;
 let harpWet = null;
 let reverbNode = null;
 let fireBus = null;
 let windBus = null;
 let fireLayers = null;
 let fireCrackleTimer = null;
 let chimneyNode = null;
 const ksCache = new Map();

 function getTargetHearthMaster() {
 if (!chimesEnabled) return 0.0001;
 return Math.max(0.0001, sleepFadeFactor * 0.92);
 }

 function buildStoneHallImpulse(ctx, seconds = 2.6) {
 const sr = ctx.sampleRate;
 const len = Math.floor(sr * seconds);
 const buf = ctx.createBuffer(2, len, sr);
 const earlyMs = [18, 33, 54, 83, 121];
 for (let ch = 0; ch < 2; ch++) {
 const d = buf.getChannelData(ch);
 let lp = 0;
 for (let i = 0; i < len; i++) {
 const t = i / len;
 const env = Math.pow(1 - t, 2.75);
 const raw = (Math.random() * 2 - 1) * env;
 // Darken tail so stone walls sound warm instead of metallic/hissy
 const alpha = 0.24 + 0.14 * t;
 lp = lp * (1 - alpha) + raw * alpha;
 d[i] = lp * 0.65;
 }
 earlyMs.forEach((ms, k) => {
 const idx = Math.floor(((ms + ch * 4) / 1000) * sr);
 if (idx < len) d[idx] += (0.28 / (k + 1));
 });
 }
 return buf;
 }

 function ensureHearthAudio() {
 const ctx = ensureAudio();
 if (!ctx) return false;
 if (!hearthMaster) {
 hearthMaster = ctx.createGain();
 hearthMaster.gain.setValueAtTime(getTargetHearthMaster(), ctx.currentTime);
 const masterComp = ctx.createDynamicsCompressor();
 masterComp.threshold.value = -16;
 masterComp.knee.value = 18;
 masterComp.ratio.value = 3.0;
 masterComp.attack.value = 0.01;
 masterComp.release.value = 0.2;
 hearthMaster.connect(masterComp);
 masterComp.connect(ctx.destination);

 reverbNode = ctx.createConvolver();
 reverbNode.buffer = buildStoneHallImpulse(ctx, 2.6);

 // Harp bus with woody body EQ + gentle treble smoothing
 harpBus = ctx.createGain();
 harpBus.gain.setValueAtTime(0.0001, ctx.currentTime);
 const bodyEq = ctx.createBiquadFilter();
 bodyEq.type = 'peaking'; bodyEq.frequency.value = 215; bodyEq.Q.value = 1.1; bodyEq.gain.value = 3.2;
 const airCut = ctx.createBiquadFilter();
 airCut.type = 'highshelf'; airCut.frequency.value = 4800; airCut.gain.value = -3.0;

 harpDry = ctx.createGain(); harpDry.gain.value = 0.68;
 harpWet = ctx.createGain(); harpWet.gain.value = 0.42;

 harpBus.connect(bodyEq);
 bodyEq.connect(airCut);
 airCut.connect(harpDry);
 airCut.connect(reverbNode);
 reverbNode.connect(harpWet);
 harpDry.connect(hearthMaster);
 harpWet.connect(hearthMaster);

 // Fire & Chimney buses
 fireBus = ctx.createGain();
 fireBus.gain.setValueAtTime(0.0001, ctx.currentTime);
 fireBus.connect(hearthMaster);

 windBus = ctx.createGain();
 windBus.gain.setValueAtTime(0.0001, ctx.currentTime);
 windBus.connect(hearthMaster);
 // Tiny touch of stone-hall air on chimney wind
 const windWet = ctx.createGain(); windWet.gain.value = 0.14;
 windBus.connect(windWet);
 windWet.connect(reverbNode);
 }
 return true;
 }

 function rampHearthMaster(sec = 0.4) {
 if (!hearthMaster || !audioCtx) return;
 const now = audioCtx.currentTime;
 hearthMaster.gain.cancelScheduledValues(now);
 hearthMaster.gain.setTargetAtTime(getTargetHearthMaster(), now, Math.max(0.06, sec * 0.35));
 }

 if (window.AbbeyShared && window.AbbeyShared.onMuteChange) {
 window.AbbeyShared.onMuteChange(() => rampHearthMaster(1.1));
 }

 /* ------------------------------------------------------------
 * B. KARPLUS-STRONG CLÀRSACH STRING SYNTHESIS (CACHED BUFFERS)
 * ------------------------------------------------------------ */
 function getKarplusBuffer(freq) {
 const key = Math.round(freq * 10);
 if (ksCache.has(key)) return ksCache.get(key);
 const sr = audioCtx.sampleRate;
 const ringSec = Math.max(2.2, Math.min(4.0, 4.0 - (freq - 110.0) * 0.0032));
 const dur = Math.min(4.0, ringSec + 0.35);
 const nSamples = Math.floor(sr * dur);

 const p = 0.28;
 const delayF = sr / freq - p;
 const delayI = Math.max(2, Math.floor(delayF));
 const frac = delayF - delayI;
 const decay = Math.pow(0.01, 1.0 / (freq * ringSec));

 const exc = new Float32Array(delayI + 1);
 let prev = 0, sum = 0;
 for (let i = 0; i <= delayI; i++) {
 const w = Math.random() * 2 - 1;
 const soft = prev * 0.65 + w * 0.35;
 prev = soft;
 const env = Math.sin((Math.PI * i) / Math.max(1, delayI));
 exc[i] = soft * 0.58 + env * 0.42;
 sum += exc[i];
 }
 const mean = sum / exc.length;
 for (let i = 0; i < exc.length; i++) exc[i] -= mean;

 const bufLen = delayI + 4;
 const ring = new Float32Array(bufLen);
 for (let i = 0; i < exc.length; i++) ring[i] = exc[i];

 const ab = audioCtx.createBuffer(1, nSamples, sr);
 const out = ab.getChannelData(0);
 let wIdx = delayI + 1, lastY = 0, peak = 1e-5;
 for (let n = 0; n < nSamples; n++) {
 const i0 = (wIdx - delayI + bufLen) % bufLen;
 const i1 = (wIdx - delayI - 1 + bufLen) % bufLen;
 const val = ring[i0] * (1 - frac) + ring[i1] * frac;
 const y = ((1 - p) * val + p * lastY) * decay;
 lastY = val;
 ring[wIdx % bufLen] = y;
 out[n] = y;
 const a = Math.abs(y);
 if (a > peak) peak = a;
 wIdx++;
 }
 const norm = 0.72 / peak;
 const fadeIn = Math.min(48, nSamples);
 const fadeOut = Math.min(Math.floor(sr * 0.04), nSamples);
 for (let n = 0; n < nSamples; n++) {
 let env = 1.0;
 if (n < fadeIn) env = n / fadeIn;
 else if (n > nSamples - fadeOut) env = (nSamples - n) / fadeOut;
 out[n] *= norm * env;
 }
 if (ksCache.size > 48) ksCache.clear();
 ksCache.set(key, ab);
 return ab;
 }

 function triggerStringVisualByMidi(midi, strength = 1.0) {
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 const pc = ((midi % 12) + 12) % 12;
 let idx = rep.strings.indexOf(midi);
 if (idx === -1) {
 idx = rep.strings.findIndex(m => ((m % 12) + 12) % 12 === pc);
 }
 if (idx === -1) {
 // Pick closest string visually
 let best = 0, bestD = 999;
 rep.strings.forEach((m, i) => {
 const d = Math.abs(m - midi);
 if (d < bestD) { bestD = d; best = i; }
 });
 idx = best;
 }
 strVib[idx] = Math.min(1.0, Math.max(strVib[idx], 0.65 * strength + 0.35));
 const col = strCols[idx];
 if (col) {
 col.classList.remove('plucked');
 void col.offsetWidth;
 col.classList.add('plucked');
 setTimeout(() => col.classList.remove('plucked'), 560);
 }
 }

 function pluckMidi(midi, vel = 0.78, delaySec = 0, visual = true, allowWhenPaused = false) {
 if (!allowWhenPaused && !harpPlaying) return;
 if (!ensureHearthAudio() || !harpBus || !audioCtx) return;
 const freq = midiToFreq(midi);
 const dur = Math.max(2.2, Math.min(4.0, 4.0 - (freq - 110.0) * 0.0032));
 const v = Math.max(0.08, Math.min(1.0, vel));
 playClarsachPluck(freq, v, dur, { delaySec: Math.max(0, delaySec), destination: harpBus });

 if (visual) {
 if (delaySec <= 0.015) { triggerStringVisualByMidi(midi, vel); updateChordReadout(null, midi); }
 else setTimeout(() => { triggerStringVisualByMidi(midi, vel); updateChordReadout(null, midi); }, Math.round(delaySec * 1000));
 }
 }

 function updateHarpGain(rampSec = 0.25) {
 if (!harpBus || !audioCtx) return;
 const target = harpPlaying ? Math.max(0.0001, (appState.hearthSettings.harpVol / 100) * 0.92) : 0.0001;
 const now = audioCtx.currentTime;
 harpBus.gain.cancelScheduledValues(now);
 if (rampSec >= 0.8) {
 harpBus.gain.setValueAtTime(Math.max(0.0001, harpBus.gain.value), now);
 harpBus.gain.linearRampToValueAtTime(target, now + rampSec);
 } else {
 harpBus.gain.setTargetAtTime(target, now, Math.max(0.05, rampSec * 0.4));
 }
 }

 /* ------------------------------------------------------------
 * C. CHORD-DRIVEN A–B–A' GENERATOR & SCORED AIR PLAYER
 * ------------------------------------------------------------ */
 let harpTimer = null;
 let harpBarIdx = 0;
 let harpSectionIdx = 0; // 0=A, 1=B, 2=A' (gen) | 0=A, 1=B (air)
 let lastMelMidi = 62;
 let airPickupDone = false;

 function pickScaleStep(scale, prevMidi, chordTones, preferChord) {
 if (preferChord && Math.random() < 0.78) {
 const near = chordTones.filter(m => Math.abs(m - prevMidi) <= 7);
 const pool = near.length ? near : chordTones;
 return pool[Math.floor(Math.random() * pool.length)];
 }
 let curIdx = scale.indexOf(prevMidi);
 if (curIdx === -1) {
 curIdx = Math.floor(scale.length * 0.65);
 }
 const delta = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
 const nextIdx = Math.max(3, Math.min(scale.length - 1, curIdx + delta));
 return scale[nextIdx];
 }

 function playRolledChord(notes, vel = 0.56, spreadSec = 0.036, baseDelay = 0) {
 notes.forEach((m, i) => {
 const j = (Math.random() - 0.5) * 0.008;
 pluckMidi(m, vel * (0.86 + i * 0.06), baseDelay + i * spreadSec + Math.max(0, j), true);
 });
 }

 function playGraceThenNote(melMidi, scale, vel, delaySec) {
 const idx = scale.indexOf(melMidi);
 if (idx > 0 && idx < scale.length - 1) {
 const grace = Math.random() < 0.6 ? scale[idx + 1] : scale[idx - 1];
 pluckMidi(grace, vel * 0.48, delaySec, true);
 pluckMidi(melMidi, vel, delaySec + 0.058, true);
 } else {
 pluckMidi(melMidi, vel, delaySec, true);
 }
 }

 function scheduleNextBar() {
 if (!harpPlaying) return;
 const modeKey = appState.hearthSettings.harpMode;
 const rep = REPERTOIRE[modeKey] || REPERTOIRE.dorian;
 const pace = appState.hearthSettings.harpPace || 'flowing';
 const bpm = PACE_BPM[pace] || 84;
 const beatSec = 60 / bpm;

 // Build wider melody pool spanning above string bed cleanly
 const scalePool = Array.from(new Set(rep.strings.concat(rep.strings.map(m => m + 12)))).filter(m => m >= 50 && m <= 76).sort((a, b) => a - b);
 let barDurSec = beatSec * 3;
 let isPhraseEnd = false;

 if (rep.kind === 'air') {
 if (!airPickupDone && rep.pickup && rep.pickup.length) {
 airPickupDone = true;
 let tOff = 0;
 rep.pickup.forEach(([m, dur]) => {
 pluckMidi(m, 0.58, tOff, true);
 tOff += dur * beatSec;
 });
 hearthPhraseLabel = `${rep.label} (Opening)`;
 updateHearthCaption();
 harpTimer = setTimeout(scheduleNextBar, Math.round(tOff * 1000));
 return;
 }
 const secBars = harpSectionIdx === 0 ? rep.sectionA : rep.sectionB;
 const bar = secBars[harpBarIdx % secBars.length];
 const secName = harpSectionIdx === 0 ? 'Part I' : 'Part II';
 hearthPhraseLabel = `${rep.label} · ${secName} (${(harpBarIdx % secBars.length) + 1}/${secBars.length})`;
 updateChordReadout(chordNameFromRoot(bar.bass[0], bar.bass), null);

 // Rolling left-hand bass accompaniment (3/4 pattern)
 const [b0, b1, b2] = bar.bass;
 const useRoll = (harpBarIdx % 4 === 0 || harpBarIdx === secBars.length - 1);
 if (useRoll) {
 playRolledChord([b0, b1, b2], 0.44, 0.045, 0);
 } else {
 pluckMidi(b0, 0.50, 0, true);
 pluckMidi(b1, 0.34, beatSec * 1.0, true);
 pluckMidi(b2, 0.32, beatSec * 2.0, true);
 }

 // Melody with subtle Celtic ornamentation on repeats/strong beats
 let tOff = 0;
 bar.notes.forEach(([m, dur], nIdx) => {
 const vel = nIdx === 0 ? 0.78 : (0.60 + Math.random() * 0.14);
 const human = (Math.random() - 0.5) * 0.018;
 const ornament = (nIdx === 0 && dur >= 1.0 && Math.random() < 0.30);
 if (ornament) playGraceThenNote(m, scalePool, vel, Math.max(0, tOff + human));
 else pluckMidi(m, vel, Math.max(0, tOff + human), true);
 tOff += dur * beatSec;
 });

 isPhraseEnd = (harpBarIdx % 4 === 3);
 if (harpBarIdx === secBars.length - 1) {
 harpBarIdx = 0;
 harpSectionIdx = harpSectionIdx === 0 ? 1 : 0;
 barDurSec += beatSec * 0.65; // unhurried breath between A & B
 } else {
 harpBarIdx++;
 }
 } else {
 // Chord-driven generative A–B–A' phrasing
 const prog = harpSectionIdx === 1 ? rep.progB : rep.progA;
 const secName = harpSectionIdx === 0 ? 'Phrase A' : (harpSectionIdx === 1 ? 'Phrase B' : "Phrase A'");
 const chord = prog[harpBarIdx % prog.length];
 const isPrime = harpSectionIdx === 2;
 const isLively68 = pace === 'lively';
 hearthPhraseLabel = `${rep.label} · ${secName}`;
 updateChordReadout(chordNameFromRoot(chord.root, chord.tones), null);

 // Left-hand bass/fifth rolling accompaniment
 const bassTri = [chord.root, chord.root + 7, chord.root + 12];
 if (isLively68) {
 barDurSec = beatSec * 3;
 // Gentle 6/8 harp lilt (two dotted-quarter groups of three eighths)
 pluckMidi(bassTri[0], 0.48, 0, true);
 pluckMidi(bassTri[1], 0.32, beatSec * 0.5, true);
 pluckMidi(bassTri[2], 0.34, beatSec * 1.0, true);
 pluckMidi(bassTri[1], 0.30, beatSec * 1.5, true);
 pluckMidi(bassTri[2], 0.36, beatSec * 2.0, true);
 pluckMidi(bassTri[1], 0.28, beatSec * 2.5, true);

 for (let k = 0; k < 4; k++) {
 if (k === 3 && Math.random() < 0.35) continue;
 const delay = [0, 1.0, 1.5, 2.0][k] * beatSec;
 const m = pickScaleStep(scalePool, lastMelMidi, chord.tones.concat(chord.tones.map(x => x + 12)), k === 0 || k === 2);
 lastMelMidi = m;
 const vel = k === 0 ? 0.72 : 0.56 + Math.random() * 0.14;
 if (k === 0 && isPrime && Math.random() < 0.38) playGraceThenNote(m, scalePool, vel, delay);
 else pluckMidi(m, vel, delay + (Math.random() - 0.5) * 0.015, true);
 }
 } else {
 // Spacious 3/4 Celtic slow air phrasing
 if (harpBarIdx === 0 || (isPrime && harpBarIdx === prog.length - 1)) {
 playRolledChord(bassTri, 0.44, 0.044, 0);
 } else {
 pluckMidi(bassTri[0], 0.46, 0, true);
 pluckMidi(bassTri[1], 0.30, beatSec * 1.0, true);
 if (Math.random() < 0.75) pluckMidi(bassTri[2], 0.28, beatSec * 2.0, true);
 }

 const wideTones = chord.tones.concat(chord.tones.map(x => x + 12)).filter(x => x >= 52 && x <= 74);
 const density = pace === 'still' ? [0, 2] : [0, 1, 2];
 density.forEach((b, idx) => {
 if (idx === 1 && Math.random() < 0.28) return; // breathing rest!
 if (harpBarIdx === prog.length - 1 && idx > 0 && Math.random() < 0.65) return; // cadential hold
 const m = pickScaleStep(scalePool, lastMelMidi, wideTones, idx === 0);
 lastMelMidi = m;
 const vel = idx === 0 ? (isPrime ? 0.76 : 0.68) : (0.52 + Math.random() * 0.16);
 const tAt = b * beatSec + (Math.random() - 0.5) * 0.02;
 if (idx === 0 && (isPrime || Math.random() < 0.24)) {
 playGraceThenNote(m, scalePool, vel, Math.max(0, tAt));
 } else {
 pluckMidi(m, vel, Math.max(0, tAt), true);
 }
 });
 }

 isPhraseEnd = (harpBarIdx === prog.length - 1);
 if (isPhraseEnd) {
 harpBarIdx = 0;
 harpSectionIdx = (harpSectionIdx + 1) % 3; // A -> B -> A' -> A
 barDurSec += beatSec * (pace === 'still' ? 0.9 : 0.45);
 } else {
 harpBarIdx++;
 }
 }

 // Gentle rubato on phrase endings
 const rubato = isPhraseEnd ? 1.12 : (0.98 + Math.random() * 0.04);
 updateHearthCaption();
 harpTimer = setTimeout(scheduleNextBar, Math.round(barDurSec * rubato * 1000));
 }

 function setHarpPlaying(on, fadeSec = 1.2) {
 harpPlaying = on;
 if (harpTimer) { clearTimeout(harpTimer); harpTimer = null; }
 if (on) {
 ensureHearthAudio();
 if (!harpPlaying) return;
 airPickupDone = false;
 updateHarpGain(fadeSec);
 scheduleNextBar();
 } else {
 updateHarpGain(fadeSec);
 hearthPhraseLabel = firePlaying || chimneyPlaying ? 'Embers & silence' : 'Quiet hearth';
 }
 updateHearthUI();
 }

 /* ------------------------------------------------------------
 * D. MULTI-LAYER REACTIVE FIREPLACE & CHIMNEY WIND HUSH
 * ------------------------------------------------------------ */
 function makeHearthNoise(type = 'brown', sec = 4) {
 const len = Math.max(1024, Math.floor(audioCtx.sampleRate * sec));
 const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
 const d = buf.getChannelData(0);
 if (type === 'brown') {
 let last = 0;
 for (let i = 0; i < len; i++) {
 const w = Math.random() * 2 - 1;
 d[i] = (last + 0.02 * w) / 1.02;
 last = d[i];
 d[i] *= 3.0;
 }
 } else if (type === 'pink') {
 let b0 = 0, b1 = 0, b2 = 0;
 for (let i = 0; i < len; i++) {
 const w = Math.random() * 2 - 1;
 b0 = 0.997 * b0 + w * 0.029;
 b1 = 0.985 * b1 + w * 0.032;
 b2 = 0.950 * b2 + w * 0.048;
 d[i] = (b0 + b1 + b2 + w * 0.18) * 0.28;
 }
 } else {
 for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.55;
 }
 return buf;
 }

 function triggerWoodPop(strength = 1.0, deep = false) {
 if (!ensureHearthAudio() || !fireBus || !audioCtx) return;
 const now = audioCtx.currentTime;
 const dur = deep ? 0.14 : 0.036;
 const cSrc = audioCtx.createBufferSource();
 cSrc.buffer = makeHearthNoise(deep ? 'brown' : 'white', dur + 0.01);
 const bp = audioCtx.createBiquadFilter();
 bp.type = 'bandpass';
 bp.frequency.setValueAtTime(deep ? (210 + Math.random() * 140) : (1450 + Math.random() * 2100), now);
 if (deep) bp.frequency.exponentialRampToValueAtTime(95, now + dur);
 bp.Q.value = deep ? 1.8 : 2.3;
 const cg = audioCtx.createGain();
 const amt = (deep ? 0.34 : 0.17) * strength;
 cg.gain.setValueAtTime(0.0001, now);
 cg.gain.linearRampToValueAtTime(Math.max(0.001, amt), now + 0.004);
 cg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
 cSrc.connect(bp); bp.connect(cg); cg.connect(fireBus);
 cSrc.start(now); cSrc.stop(now + dur + 0.02);
 }

 function updateFireReactiveParams(rampSec = 0.25) {
 if (!audioCtx || !fireBus) return;
 const intensity = Math.max(0.12, Math.min(1.4, (appState.hearthSettings.fireVol / 100) + stokeBoost * 0.45));
 const targetBus = firePlaying ? Math.max(0.0001, intensity * 0.52) : 0.0001;
 const now = audioCtx.currentTime;
 fireBus.gain.cancelScheduledValues(now);
 if (rampSec >= 0.8) {
 fireBus.gain.setValueAtTime(Math.max(0.0001, fireBus.gain.value), now);
 fireBus.gain.linearRampToValueAtTime(targetBus, now + rampSec);
 } else {
 fireBus.gain.setTargetAtTime(targetBus, now, Math.max(0.05, rampSec * 0.4));
 }
 if (fireLayers) {
 const cutoff = 185 + Math.min(1.2, intensity) * 230;
 fireLayers.draftLp.frequency.setTargetAtTime(cutoff, now, 0.25);
 fireLayers.sizzleG.gain.setTargetAtTime(0.12 + Math.min(1.1, intensity) * 0.24, now, 0.25);
 }
 }

 function scheduleNextCrackle() {
 if (!firePlaying) return;
 const intensity = (appState.hearthSettings.fireVol / 100) + stokeBoost * 0.5;
 if (Math.random() < Math.min(0.92, 0.36 + intensity * 0.46)) {
 const isDeep = Math.random() < 0.22;
 triggerWoodPop(0.55 + Math.random() * 0.72 * Math.max(0.5, intensity), isDeep);
 }
 const baseMs = Math.max(135, 520 - intensity * 280);
 fireCrackleTimer = setTimeout(scheduleNextCrackle, baseMs + Math.random() * baseMs * 0.85);
 }

 function setFirePlaying(on, fadeSec = 1.4) {
 firePlaying = on;
 if (fireCrackleTimer) { clearTimeout(fireCrackleTimer); fireCrackleTimer = null; }
 if (on) {
 if (!ensureHearthAudio() || !fireBus) { updateHearthUI(); return; }
 if (!fireLayers) {
 const now = audioCtx.currentTime;
 const draft = audioCtx.createBufferSource(); draft.buffer = makeHearthNoise('brown', 4.5); draft.loop = true;
 const draftLp = audioCtx.createBiquadFilter(); draftLp.type = 'lowpass'; draftLp.frequency.value = 280;
 const draftLfo = audioCtx.createOscillator(); const draftLfoG = audioCtx.createGain();
 draftLfo.type = 'sine'; draftLfo.frequency.value = 0.14; draftLfoG.gain.value = 65;
 draftLfo.connect(draftLfoG); draftLfoG.connect(draftLp.frequency);
 const draftG = audioCtx.createGain(); draftG.gain.value = 0.78;
 draft.connect(draftLp); draftLp.connect(draftG); draftG.connect(fireBus);

 const sizzle = audioCtx.createBufferSource(); sizzle.buffer = makeHearthNoise('pink', 4.0); sizzle.loop = true;
 const sizzleBp = audioCtx.createBiquadFilter(); sizzleBp.type = 'bandpass'; sizzleBp.frequency.value = 1150; sizzleBp.Q.value = 0.85;
 const sizzleG = audioCtx.createGain(); sizzleG.gain.value = 0.22;
 sizzle.connect(sizzleBp); sizzleBp.connect(sizzleG); sizzleG.connect(fireBus);

 draft.start(now); draftLfo.start(now); sizzle.start(now);
 fireLayers = {
 draftLp,
 sizzleG,
 stop: () => { try { draft.stop(); draftLfo.stop(); sizzle.stop(); } catch (e) {} }
 };
 }
 updateFireReactiveParams(fadeSec);
 scheduleNextCrackle();
 } else {
 updateFireReactiveParams(fadeSec);
 const fl = fireLayers;
 if (fl) {
 fireLayers = null;
 setTimeout(() => { if (!firePlaying) fl.stop(); }, Math.round(fadeSec * 1000) + 150);
 }
 }
 updateHearthUI();
 }

 function updateChimneyGain(rampSec = 0.25) {
 if (!windBus || !audioCtx) return;
 const target = chimneyPlaying ? Math.max(0.0001, (appState.hearthSettings.windVol / 100) * 0.34) : 0.0001;
 const now = audioCtx.currentTime;
 windBus.gain.cancelScheduledValues(now);
 if (rampSec >= 0.8) {
 windBus.gain.setValueAtTime(Math.max(0.0001, windBus.gain.value), now);
 windBus.gain.linearRampToValueAtTime(target, now + rampSec);
 } else {
 windBus.gain.setTargetAtTime(target, now, Math.max(0.05, rampSec * 0.4));
 }
 }

 function setChimneyPlaying(on, fadeSec = 1.4) {
 chimneyPlaying = on;
 if (on) {
 if (!ensureHearthAudio() || !windBus) { updateHearthUI(); return; }
 if (!chimneyNode) {
 const now = audioCtx.currentTime;
 const src = audioCtx.createBufferSource(); src.buffer = makeHearthNoise('pink', 5.0); src.loop = true;
 const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 285; bp.Q.value = 2.4;
 const lfo = audioCtx.createOscillator(); const lfoG = audioCtx.createGain();
 lfo.type = 'sine'; lfo.frequency.value = 0.08; lfoG.gain.value = 115;
 lfo.connect(lfoG); lfoG.connect(bp.frequency);
 src.connect(bp); bp.connect(windBus);
 src.start(now); lfo.start(now);
 chimneyNode = { stop: () => { try { src.stop(); lfo.stop(); } catch (e) {} } };
 }
 updateChimneyGain(fadeSec);
 } else {
 updateChimneyGain(fadeSec);
 const cn = chimneyNode;
 if (cn) {
 chimneyNode = null;
 setTimeout(() => { if (!chimneyPlaying) cn.stop(); }, Math.round(fadeSec * 1000) + 150);
 }
 }
 updateHearthUI();
 }

 /* ------------------------------------------------------------
 * E. SLEEP / FADE-OUT TIMER (15m / 30m / 60m)
 * ------------------------------------------------------------ */
 function setSleepTimer(mins) {
 if (sleepIntervalId) { clearInterval(sleepIntervalId); sleepIntervalId = null; }
 sleepFadeFactor = 1.0;
 rampHearthMaster(0.3);
 document.querySelectorAll('[data-hearth-sleep]').forEach(btn => {
 btn.classList.toggle('active', Number(btn.getAttribute('data-hearth-sleep')) === mins);
 });
 const statusEl = document.getElementById('hearthSleepStatus');
 if (!mins) {
 sleepRemainingSec = 0;
 if (statusEl) statusEl.classList.add('hidden');
 return;
 }
 sleepRemainingSec = mins * 60;
 if (statusEl) statusEl.classList.remove('hidden');
 const updateSleepLabel = () => {
 const m = Math.floor(sleepRemainingSec / 60);
 const s = sleepRemainingSec % 60;
 if (statusEl) statusEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
 };
 updateSleepLabel();
 sleepIntervalId = setInterval(() => {
 sleepRemainingSec = Math.max(0, sleepRemainingSec - 1);
 updateSleepLabel();
 if (sleepRemainingSec <= 60) {
 sleepFadeFactor = Math.max(0, sleepRemainingSec / 60);
 rampHearthMaster(0.6);
 }
 if (sleepRemainingSec <= 0) {
 clearInterval(sleepIntervalId); sleepIntervalId = null;
 if (statusEl) statusEl.classList.add('hidden');
 setHarpPlaying(false, 0.8);
 setFirePlaying(false, 0.8);
 setChimneyPlaying(false, 0.8);
 sleepFadeFactor = 1.0;
 rampHearthMaster(0.2);
 document.querySelectorAll('[data-hearth-sleep]').forEach(btn => {
 btn.classList.toggle('active', Number(btn.getAttribute('data-hearth-sleep')) === 0);
 });
 showToast('Hearth faded softly into embered stillness.');
 }
 }, 1000);
 }

 /* ------------------------------------------------------------
 * F. INTERACTIVE 12-STRING CLÀRSACH BED
 * ------------------------------------------------------------ */
 let isStrumming = false;
 let lastStrumIdx = -1;

 function buildStringBed() {
 const bed = document.getElementById('hearthStringBed');
 if (!bed) return;
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 document.getElementById('clarsachTuningLabel').textContent = rep.tuning;
 const badgesEl = document.getElementById('clarsachTuningBadges');
 if (badgesEl) {
 badgesEl.innerHTML = '';
 const rootCls = midiClass(rep.strings[0]);
 const seen = new Set();
 rep.strings.forEach(midi => {
 const cls = midiClass(midi);
 if (seen.has(cls)) return;
 seen.add(cls);
 const sp = document.createElement('span');
 sp.className = 'tuning-badge' + (cls === rootCls ? ' is-root' : (cls === 'C' ? ' is-red' : (cls === 'F' ? ' is-blue' : '')));
 sp.textContent = cls + (cls === rootCls ? ' ★' : '');
 badgesEl.appendChild(sp);
 });
 }
 bed.innerHTML = '';
 strCols.length = 0;

 rep.strings.forEach((midi, idx) => {
 const cls = midiClass(midi);
 const col = document.createElement('div');
 col.className = `harp-str-col${cls === 'C' ? ' str-c' : (cls === 'F' ? ' str-f' : '')}`;
 col.setAttribute('role', 'button');
 col.setAttribute('aria-label', `Pluck ${midiToName(midi)}`);
 col.dataset.strIdx = String(idx);

 const wire = document.createElement('div');
 wire.className = 'harp-str-wire';
 const lbl = document.createElement('div');
 lbl.className = 'harp-str-lbl';
 lbl.textContent = midiToName(midi);

 col.appendChild(wire);
 col.appendChild(lbl);
 bed.appendChild(col);
 strCols.push(col);
 });
 }

 function manualPluckAt(clientX, clientY) {
 const el = document.elementFromPoint(clientX, clientY);
 const col = el && el.closest ? el.closest('.harp-str-col') : null;
 if (!col) return;
 const idx = Number(col.dataset.strIdx);
 if (idx === lastStrumIdx) return;
 lastStrumIdx = idx;
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 const midi = rep.strings[idx];
 if (midi == null) return;
 if (!harpPlaying && harpBus && audioCtx) {
 // Ensure manual pluck is audible even when auto-player is paused
 const now = audioCtx.currentTime;
 harpBus.gain.cancelScheduledValues(now);
 harpBus.gain.setTargetAtTime(Math.max(0.05, (appState.hearthSettings.harpVol / 100) * 0.92), now, 0.03);
 }
 ensureHearthAudio();
 if (harpBus && audioCtx && !harpPlaying) {
 harpBus.gain.setTargetAtTime(Math.max(0.05, (appState.hearthSettings.harpVol / 100) * 0.92), audioCtx.currentTime, 0.02);
 }
 pluckMidi(midi, 0.78, 0, true, true);
 }

 const stringBed = document.getElementById('hearthStringBed');
 if (stringBed) {
 stringBed.addEventListener('pointerdown', e => {
 isStrumming = true;
 lastStrumIdx = -1;
 manualPluckAt(e.clientX, e.clientY);
 });
 stringBed.addEventListener('pointermove', e => {
 if (isStrumming) manualPluckAt(e.clientX, e.clientY);
 });
 window.addEventListener('pointerup', () => { isStrumming = false; lastStrumIdx = -1; });
 window.addEventListener('pointercancel', () => { isStrumming = false; lastStrumIdx = -1; });
 }

 /* ------------------------------------------------------------
 * G. LIVING FIREPLACE CANVAS (WINDOW, TAPERS, CAT, MUG, HARP)
 * ------------------------------------------------------------ */
 function resizeHearth() {
 const rect = wrap.getBoundingClientRect();
 if (rect.width <= 0) return;
 const dpr = Math.min(window.devicePixelRatio || 1, 2);
 canvas.width = Math.round(rect.width * dpr);
 canvas.height = Math.round(rect.height * dpr);
 ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
 }

 function drawMiniMoon(cx, cy, r, phase) {
 const p = ((phase % 1) + 1) % 1;
 const k = Math.cos(p * Math.PI * 2);
 const rx = Math.abs(k) * r;
 const waxing = p < 0.5;
 ctx.save();
 ctx.beginPath();
 ctx.arc(cx, cy, r, 0, Math.PI * 2);
 ctx.fillStyle = '#12182b';
 ctx.fill();
 if (p >= 0.02 && p <= 0.98) {
 ctx.beginPath();
 if (Math.abs(p - 0.5) < 0.02) {
 ctx.arc(cx, cy, r, 0, Math.PI * 2);
 } else if (waxing) {
 ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
 ctx.ellipse(cx, cy, Math.max(0.2, rx), r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
 } else {
 ctx.arc(cx, cy, r, Math.PI / 2, -Math.PI / 2, false);
 ctx.ellipse(cx, cy, Math.max(0.2, rx), r, 0, -Math.PI / 2, Math.PI / 2, k > 0);
 }
 ctx.fillStyle = '#f7ebc2';
 ctx.fill();
 }
 ctx.restore();
 }

 // Offscreen pre-rendered hand-hewn stone masonry (Illuminated Mode only)
 let stoneCache = null;
 let stoneCacheW = 0;
 let stoneCacheH = 0;
 const dustMotes = Array.from({ length: 18 }, (_, i) => ({
 x: ((i * 53) % 97) / 97,
 y: ((i * 37) % 89) / 89,
 r: 0.9 + (i % 3) * 0.55,
 spd: 0.006 + (i % 5) * 0.003,
 phase: i * 1.37
 }));
 const prefersReducedMotion = () => (
 typeof window !== 'undefined' &&
 window.matchMedia &&
 window.matchMedia('(prefers-reduced-motion: reduce)').matches
 );
 const ensureStoneCache = (w, h) => getStoneTexture(w, h, { seed: 407 });
 const onTexReady = () => {
 if (panel.classList.contains('active')) drawHearth(performance.now());
 };
 if (isIlluminated()) { loadIlluminatedImages(onTexReady); loadIlluminatedProps(onTexReady); }
 onVisualModeChange(() => {
 clearTextureCache();
 stoneCacheW = 0;
 if (isIlluminated()) { loadIlluminatedImages(onTexReady); loadIlluminatedProps(onTexReady); }
 if (panel.classList.contains('active')) drawHearth(performance.now());
 });

 function drawHearth(nowMs) {
 const w = wrap.getBoundingClientRect().width;
 const h = wrap.getBoundingClientRect().height;
 if (w <= 0 || h <= 0) return;
 const illum = isIlluminated();

 const t = nowMs * 0.001;
 if (stokeBoost > 0) {
 stokeBoost = Math.max(0, stokeBoost - 0.0025);
 if (firePlaying && Math.floor(t * 6) !== Math.floor((t - 0.016) * 6)) updateFireReactiveParams(0.25);
 }

 const intensity = getFireIntensity();
 const pulse = (0.86 + Math.sin(t * 2.9) * 0.07 + Math.sin(t * 6.8) * 0.04) * intensity;
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date())
 : { hourName: 'Compline', skyTop: '#10162c', skyMid: '#182442', skyBot: '#21304f', starsOp: 0.9, sunOp: 0, moonOp: 0.9, phase: 0.35 };
 const litCandles = Array.isArray(appState.candles) ? appState.candles.filter(c => c.lit).length : 2;

 ctx.clearRect(0, 0, w, h);

 // 1. Stone Masonry Wall (Real CC0 WebP in Illuminated Mode, graceful procedural fallback)
 const realStone = illum ? getLoadedTextureImage('stone') : null;
 if (realStone) {
 ctx.drawImage(realStone, 0, 0, w, h);
 const scrim = ctx.createLinearGradient(0, 0, 0, h);
 scrim.addColorStop(0, 'rgba(18, 14, 22, 0.56)');
 scrim.addColorStop(0.55, 'rgba(18, 14, 18, 0.42)');
 scrim.addColorStop(1, 'rgba(12, 10, 12, 0.66)');
 ctx.fillStyle = scrim;
 ctx.fillRect(0, 0, w, h);
 } else {
 const cachedStone = illum ? ensureStoneCache(w, h) : null;
 if (cachedStone) {
 ctx.drawImage(cachedStone, 0, 0, w, h);
 } else {
 const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
 wallGrad.addColorStop(0, '#1e1926');
 wallGrad.addColorStop(1, '#120e18');
 ctx.fillStyle = wallGrad;
 ctx.fillRect(0, 0, w, h);
 }
 }

 // Only draw Classic Mode uniform mortar grid when not using Illuminated irregular stone
 if (!illum) {
 ctx.strokeStyle = 'rgba(8, 6, 12, 0.52)';
 ctx.lineWidth = 1.4;
 for (let row = 0; row < 7; row++) {
 const y = (row / 7) * h;
 ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
 const off = (row % 2) * (w * 0.085);
 for (let col = 0; col < 7; col++) {
 const x = off + (col / 6) * w;
 ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h / 7); ctx.stroke();
 }
 }
 }

 // Pulsing warm stone firelight wash
 const washR = w * (0.44 + Math.min(0.32, intensity * 0.24));
 const wash = ctx.createRadialGradient(w * 0.52, h * 0.72, w * 0.04, w * 0.52, h * 0.64, washR);
 wash.addColorStop(0, `rgba(255, 168, 58, ${Math.min(0.55, 0.36 * pulse).toFixed(3)})`);
 wash.addColorStop(0.52, `rgba(210, 82, 24, ${Math.min(0.28, 0.16 * pulse).toFixed(3)})`);
 wash.addColorStop(1, 'rgba(210, 82, 24, 0)');
 ctx.fillStyle = wash;
 ctx.fillRect(0, 0, w, h);

 // 2. Side Lancet Window (Synced to Computus sky & moon)
 const wx = w * 0.095, wy = h * 0.18, ww = w * 0.11, wh = h * 0.30;
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(wx - ww / 2, wy + wh);
 ctx.lineTo(wx - ww / 2, wy + wh * 0.32);
 ctx.quadraticCurveTo(wx - ww / 2, wy, wx, wy - h * 0.03);
 ctx.quadraticCurveTo(wx + ww / 2, wy, wx + ww / 2, wy + wh * 0.32);
 ctx.lineTo(wx + ww / 2, wy + wh);
 ctx.closePath();
 const skyG = ctx.createLinearGradient(0, wy - h * 0.03, 0, wy + wh);
 skyG.addColorStop(0, astro.skyTop);
 skyG.addColorStop(0.6, astro.skyMid);
 skyG.addColorStop(1, astro.skyBot);
 ctx.fillStyle = skyG;
 ctx.fill();
 ctx.save();
 ctx.clip();
 if (astro.starsOp > 0.1) {
 ctx.fillStyle = `rgba(250, 240, 210, ${(astro.starsOp * (0.65 + 0.3 * Math.sin(t * 2.1))).toFixed(2)})`;
 ctx.beginPath(); ctx.arc(wx - ww * 0.22, wy + wh * 0.28, 1.1, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.arc(wx + ww * 0.24, wy + wh * 0.18, 0.9, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.arc(wx + ww * 0.08, wy + wh * 0.45, 0.9, 0, Math.PI * 2); ctx.fill();
 }
 if (astro.sunOp > 0.1) {
 ctx.fillStyle = `rgba(255, 232, 168, ${(astro.sunOp * 0.78).toFixed(2)})`;
 ctx.beginPath(); ctx.arc(wx + ww * 0.12, wy + wh * 0.28, ww * 0.18, 0, Math.PI * 2); ctx.fill();
 }
 if (astro.moonOp > 0.18) {
 ctx.globalAlpha = astro.moonOp;
 drawMiniMoon(wx - ww * 0.06, wy + wh * 0.28, Math.max(4, ww * 0.15), astro.phase);
 ctx.globalAlpha = 1;
 }
 // Subtle leaded mullions
 ctx.strokeStyle = 'rgba(18, 14, 24, 0.85)';
 ctx.lineWidth = 1.6;
 ctx.beginPath();
 ctx.moveTo(wx, wy - h * 0.03); ctx.lineTo(wx, wy + wh);
 ctx.moveTo(wx - ww / 2, wy + wh * 0.56); ctx.lineTo(wx + ww / 2, wy + wh * 0.56);
 ctx.stroke();
 ctx.restore();
 ctx.strokeStyle = '#4c4257';
 ctx.lineWidth = 4;
 ctx.stroke();
 ctx.restore();

 // 3. Stone Fireplace Arch
 const archL = w * 0.25, archR = w * 0.79, archTop = h * 0.24, archBase = h * 0.86;
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(archL, archBase);
 ctx.lineTo(archL, h * 0.48);
 ctx.quadraticCurveTo(archL, archTop, (archL + archR) / 2, archTop);
 ctx.quadraticCurveTo(archR, archTop, archR, h * 0.48);
 ctx.lineTo(archR, archBase);
 ctx.closePath();

 const innerGrad = ctx.createRadialGradient((archL + archR) / 2, h * 0.74, w * 0.03, (archL + archR) / 2, h * 0.64, w * 0.34);
 innerGrad.addColorStop(0, `rgba(110, 38, 12, ${Math.min(1, 0.55 + intensity * 0.42).toFixed(2)})`);
 innerGrad.addColorStop(0.58, '#1b1216');
 innerGrad.addColorStop(1, '#09070c');
 ctx.fillStyle = innerGrad;
 ctx.fill();
 ctx.clip();

 const cxF = (archL + archR) / 2;

 // Drifting smoke curls inside flue
 smokePuffs.forEach(sm => {
 sm.y -= sm.speed * (0.7 + intensity * 0.5);
 if (sm.y < 0.20) { sm.y = 0.72; sm.x = 0.44 + Math.random() * 0.16; }
 const sx = sm.x * w + Math.sin(t * 1.1 + sm.drift) * w * 0.018;
 const sy = sm.y * h;
 const smokeAlpha = sm.alpha * (intensity < 0.45 ? 1.5 : 0.85);
 const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, sm.r * w);
 sg.addColorStop(0, `rgba(155, 146, 160, ${smokeAlpha.toFixed(3)})`);
 sg.addColorStop(1, 'rgba(155, 146, 160, 0)');
 ctx.fillStyle = sg;
 ctx.beginPath(); ctx.arc(sx, sy, sm.r * w, 0, Math.PI * 2); ctx.fill();
 });

 // Glowing Ember Bed
 const eRx = w * (0.17 + Math.min(0.08, intensity * 0.05));
 const emberGrad = ctx.createRadialGradient(cxF, h * 0.81, w * 0.015, cxF, h * 0.81, eRx);
 emberGrad.addColorStop(0, `rgba(255, 206, 90, ${Math.min(1, 0.45 + intensity * 0.55).toFixed(2)})`);
 emberGrad.addColorStop(0.48, `rgba(222, 70, 20, ${Math.min(0.95, 0.35 + intensity * 0.5).toFixed(2)})`);
 emberGrad.addColorStop(1, 'rgba(120, 22, 10, 0)');
 ctx.fillStyle = emberGrad;
 ctx.beginPath(); ctx.ellipse(cxF, h * 0.82, eRx, h * 0.068, 0, 0, Math.PI * 2); ctx.fill();

 // Split Logs
 function drawLog(lx, ly, len, thick, angle) {
 ctx.save(); ctx.translate(lx, ly); ctx.rotate(angle);
 const lg = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
 lg.addColorStop(0, '#4d301e'); lg.addColorStop(0.55, '#2b1910'); lg.addColorStop(1, '#180d08');
 ctx.fillStyle = lg; ctx.strokeStyle = '#110a07'; ctx.lineWidth = 1.5;
 ctx.beginPath(); ctx.roundRect(-len / 2, -thick / 2, len, thick, thick * 0.38); ctx.fill(); ctx.stroke();
 ctx.strokeStyle = `rgba(255, 138, 42, ${Math.min(0.95, 0.38 + intensity * 0.45).toFixed(2)})`;
 ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.moveTo(-len * 0.28, thick * 0.16); ctx.lineTo(len * 0.26, thick * 0.22); ctx.stroke();
 ctx.restore();
 }
 drawLog(cxF - w * 0.055, h * 0.79, w * 0.24, h * 0.062, 0.14);
 drawLog(cxF + w * 0.055, h * 0.78, w * 0.24, h * 0.062, -0.17);
 drawLog(cxF, h * 0.745, w * 0.21, h * 0.054, 0.03);

 // 3-Stage Animated Flames
 function drawFlame(fx, baseY, fw, fh, sway, colorTop, colorBot) {
 if (fh < 3) return;
 const grad = ctx.createLinearGradient(fx, baseY, fx, baseY - fh);
 grad.addColorStop(0, colorBot); grad.addColorStop(1, colorTop);
 ctx.fillStyle = grad;
 ctx.beginPath();
 ctx.moveTo(fx - fw * 0.5, baseY);
 ctx.bezierCurveTo(fx - fw * 0.65, baseY - fh * 0.42, fx - fw * 0.2 + sway, baseY - fh * 0.75, fx + sway, baseY - fh);
 ctx.bezierCurveTo(fx + fw * 0.25 + sway, baseY - fh * 0.72, fx + fw * 0.65, baseY - fh * 0.38, fx + fw * 0.5, baseY);
 ctx.closePath(); ctx.fill();
 }
 const hScale = Math.max(0.22, Math.min(1.42, 0.22 + intensity * 0.88));
 const sw1 = Math.sin(t * 4.2) * w * 0.015 * hScale;
 const sw2 = Math.cos(t * 5.3 + 1.1) * w * 0.013 * hScale;
 const sw3 = Math.sin(t * 6.4 + 2.4) * w * 0.011 * hScale;

 drawFlame(cxF - w * 0.055, h * 0.755, w * 0.13, h * 0.30 * hScale, sw2, 'rgba(196, 46, 18, 0.05)', 'rgba(210, 56, 20, 0.80)');
 drawFlame(cxF + w * 0.055, h * 0.755, w * 0.13, h * 0.28 * hScale, -sw1, 'rgba(196, 46, 18, 0.05)', 'rgba(210, 56, 20, 0.78)');
 drawFlame(cxF, h * 0.745, w * 0.18, h * 0.40 * hScale, sw1, 'rgba(224, 78, 22, 0.08)', 'rgba(228, 86, 24, 0.88)');
 drawFlame(cxF - w * 0.025, h * 0.755, w * 0.11, h * 0.26 * hScale, sw3, 'rgba(255, 178, 56, 0.12)', 'rgba(255, 152, 38, 0.88)');
 drawFlame(cxF + w * 0.028, h * 0.755, w * 0.11, h * 0.24 * hScale, -sw2, 'rgba(255, 178, 56, 0.12)', 'rgba(255, 152, 38, 0.86)');
 drawFlame(cxF, h * 0.755, w * 0.085, h * 0.18 * hScale, sw3 * 0.6, 'rgba(255, 246, 200, 0.25)', 'rgba(255, 232, 138, 0.94)');

 // Sparks
 for (let i = 0; i < sparks.length; i++) {
 const sp = sparks[i];
 sp.x += sp.vx + Math.sin(t * 3 + i) * 0.0005;
 sp.y += sp.vy * (0.65 + intensity * 0.65);
 sp.life -= 0.0095;
 if (sp.life <= 0 || sp.y < 0.24) {
 sp.x = 0.42 + Math.random() * 0.20;
 sp.y = 0.72 + Math.random() * 0.07;
 sp.vx = (Math.random() - 0.5) * 0.0014;
 sp.vy = -(0.0018 + Math.random() * 0.0028);
 sp.life = 0.45 + Math.random() * 0.5;
 }
 ctx.fillStyle = `rgba(255, 214, 118, ${Math.max(0, sp.life * Math.min(1, 0.35 + intensity * 0.7)).toFixed(2)})`;
 ctx.beginPath(); ctx.arc(sp.x * w, sp.y * h, sp.size, 0, Math.PI * 2); ctx.fill();
 }
 ctx.restore();

 // Arch Stone Trim
 ctx.strokeStyle = '#53475e';
 ctx.lineWidth = Math.max(5.5, w * 0.016);
 ctx.beginPath();
 ctx.moveTo(archL, archBase); ctx.lineTo(archL, h * 0.48);
 ctx.quadraticCurveTo(archL, archTop, (archL + archR) / 2, archTop);
 ctx.quadraticCurveTo(archR, archTop, archR, h * 0.48); ctx.lineTo(archR, archBase);
 ctx.stroke();

 ctx.strokeStyle = 'rgba(224, 168, 38, 0.44)';
 ctx.lineWidth = 1.3; ctx.setLineDash([4, 4]);
 ctx.beginPath();
 ctx.moveTo(archL + 4, archBase - 3); ctx.lineTo(archL + 4, h * 0.48);
 ctx.quadraticCurveTo(archL + 4, archTop + 4, (archL + archR) / 2, archTop + 4);
 ctx.quadraticCurveTo(archR - 4, archTop + 4, archR - 4, h * 0.48); ctx.lineTo(archR - 4, archBase - 3);
 ctx.stroke(); ctx.setLineDash([]);

 // 4. Timber Mantle Shelf + Chapel-Synced Taper Candles
 const mY = h * 0.145;
 const mH = h * 0.048;
 ctx.fillStyle = '#3b281c'; ctx.strokeStyle = '#18100a'; ctx.lineWidth = 1.8;
 ctx.beginPath(); ctx.roundRect(w * 0.21, mY, w * 0.62, mH, 4); ctx.fill(); ctx.stroke();
 if (illum) {
 const mantelOak = getLoadedTextureImage('oak') || getOakTexture(256, 32, { seed: 919 });
 if (mantelOak) {
 ctx.save();
 ctx.beginPath(); ctx.roundRect(w * 0.21, mY, w * 0.62, mH, 4); ctx.clip();
 ctx.globalAlpha = 0.72;
 ctx.drawImage(mantelOak, w * 0.21, mY, w * 0.62, mH);
 ctx.fillStyle = 'rgba(20, 12, 6, 0.34)';
 ctx.fillRect(w * 0.21, mY, w * 0.62, mH);
 ctx.restore();
 }
 // Subtle upper highlight & lower bevel on mantel beam
 ctx.strokeStyle = 'rgba(232, 194, 132, 0.24)'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(w * 0.215, mY + 1); ctx.lineTo(w * 0.825, mY + 1); ctx.stroke();
 }

 // Up to 12 slender tapers split across the mantle
 const reducedM = illum && prefersReducedMotion();
 for (let i = 0; i < 12; i++) {
 const sideLeft = i < 6;
 const slotIdx = sideLeft ? i : i - 6;
 const tx = sideLeft ? (w * 0.25 + slotIdx * w * 0.030) : (w * 0.64 + slotIdx * w * 0.030);
 const th = h * (0.060 + ((i * 7) % 3) * 0.016);
 const isLit = i < litCandles;
 if (!illum) {
 ctx.fillStyle = isLit ? '#f1dfc0' : '#7f7264';
 ctx.fillRect(tx - 2.2, mY - th, 4.4, th);
 if (isLit) {
 const flk = Math.sin(t * 7 + i * 1.9) * 1.0;
 const hg = ctx.createRadialGradient(tx, mY - th - 4, 0.5, tx, mY - th - 4, 15);
 hg.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
 hg.addColorStop(1, 'rgba(245, 162, 54, 0)');
 ctx.fillStyle = hg;
 ctx.beginPath(); ctx.arc(tx, mY - th - 4, 15, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = '#ffe58a';
 ctx.beginPath(); ctx.ellipse(tx + flk * 0.4, mY - th - 4, 2.0, 4.2, 0, 0, Math.PI * 2); ctx.fill();
 }
 } else {
 // Tapered beeswax/tallow candle (real cutout when loaded, graceful procedural fallback)
 const taperImg = getLoadedPropImage('taperCandle');
 if (taperImg) {
 const tw = Math.max(7.2, th * 0.24);
 ctx.save();
 if (!isLit) ctx.globalAlpha = 0.62;
 ctx.drawImage(taperImg, tx - tw / 2, mY - th - 2, tw, th + 2);
 ctx.restore();
 } else {
 const botW = 3.0, topW = 2.0;
 const waxG = ctx.createLinearGradient(tx - botW, mY - th, tx + botW, mY);
 if (isLit) {
 waxG.addColorStop(0, '#fff0c8');
 waxG.addColorStop(0.28, '#ead09e');
 waxG.addColorStop(1, '#9d7c52');
 } else {
 waxG.addColorStop(0, '#968776');
 waxG.addColorStop(1, '#584d42');
 }
 ctx.fillStyle = waxG;
 ctx.beginPath();
 ctx.moveTo(tx - topW, mY - th);
 ctx.lineTo(tx + topW, mY - th);
 ctx.lineTo(tx + botW, mY);
 ctx.lineTo(tx - botW, mY);
 ctx.closePath();
 ctx.fill();

 // Grounded contact shadow & small melted collar at rim
 ctx.fillStyle = 'rgba(0,0,0,0.38)';
 ctx.beginPath(); ctx.ellipse(tx, mY + 0.8, 3.8, 1.2, 0, 0, Math.PI * 2); ctx.fill();
 if (isLit) {
 ctx.fillStyle = 'rgba(255, 232, 180, 0.85)';
 ctx.beginPath(); ctx.ellipse(tx, mY - th + 0.5, 2.5, 1.1, 0, 0, Math.PI * 2); ctx.fill();
 const dripSide = (i % 2 === 0) ? 1 : -1;
 ctx.fillStyle = 'rgba(235, 206, 152, 0.82)';
 ctx.beginPath(); ctx.roundRect(tx + dripSide * 1.4 - 0.7, mY - th, 1.4, 4.5 + (i % 3) * 1.8, 0.7); ctx.fill();
 }
 // Charred dark wick
 ctx.strokeStyle = '#1b120c'; ctx.lineWidth = 1;
 ctx.beginPath(); ctx.moveTo(tx, mY - th); ctx.lineTo(tx, mY - th - 2.6); ctx.stroke();
 }

 if (isLit) {
 const flk = reducedM ? 0 : (Math.sin(t * 6.8 + i * 1.9) * 0.85 + Math.sin(t * 13.1 + i) * 0.25);
 const fy = mY - th - 5.2;
 // Outer warm amber halo
 const outerH = ctx.createRadialGradient(tx, fy, 0.5, tx, fy, 20);
 outerH.addColorStop(0, 'rgba(255, 210, 118, 0.72)');
 outerH.addColorStop(0.45, 'rgba(238, 146, 48, 0.26)');
 outerH.addColorStop(1, 'rgba(238, 146, 48, 0)');
 ctx.fillStyle = outerH;
 ctx.beginPath(); ctx.arc(tx, fy, 20, 0, Math.PI * 2); ctx.fill();
 // Golden inner flame
 ctx.fillStyle = '#f8bd4f';
 ctx.beginPath(); ctx.ellipse(tx + flk * 0.35, fy, 2.1, 4.6, flk * 0.08, 0, Math.PI * 2); ctx.fill();
 // Pale ivory core
 ctx.fillStyle = '#fff9e6';
 ctx.beginPath(); ctx.ellipse(tx + flk * 0.2, fy + 1.0, 1.0, 2.3, flk * 0.05, 0, Math.PI * 2); ctx.fill();
 }
 }
 }

 // 5. Stone Hearth Ledge
 ctx.fillStyle = '#2d2534'; ctx.strokeStyle = '#14101a'; ctx.lineWidth = 2;
 ctx.beginPath(); ctx.roundRect(w * 0.05, archBase - 2, w * 0.90, h * 0.11, 5); ctx.fill(); ctx.stroke();

 // 6. Carved Wooden Clàrsach Harp (Left of Hearth) with Live Shimmering Strings
 const hx = w * 0.145, hy = archBase - 2;
 ctx.save();
 const harpImg = illum ? getLoadedPropImage('harp') : null;
 if (harpImg) {
 const hh = h * 0.36;
 const hw = hh * (harpImg.naturalWidth / harpImg.naturalHeight);
 ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
 ctx.beginPath(); ctx.ellipse(hx, hy + 2, hw * 0.46, 4.5, 0, 0, Math.PI * 2); ctx.fill();
 ctx.drawImage(harpImg, hx - hw * 0.5, hy - hh + 4, hw, hh);
 } else {
 // Soundbox
 ctx.strokeStyle = '#5f3b21'; ctx.fillStyle = '#472c18'; ctx.lineWidth = 2;
 ctx.beginPath();
 ctx.moveTo(hx - w * 0.036, hy - h * 0.01);
 ctx.lineTo(hx + w * 0.008, hy - h * 0.01);
 ctx.lineTo(hx + w * 0.052, hy - h * 0.28);
 ctx.lineTo(hx + w * 0.032, hy - h * 0.29);
 ctx.closePath(); ctx.fill(); ctx.stroke();
 // Harmonic curve neck
 ctx.beginPath();
 ctx.moveTo(hx - w * 0.044, hy - h * 0.29);
 ctx.bezierCurveTo(hx - w * 0.012, hy - h * 0.37, hx + w * 0.022, hy - h * 0.24, hx + w * 0.046, hy - h * 0.29);
 ctx.lineWidth = 4.5; ctx.strokeStyle = '#6c4426'; ctx.stroke();
 // Curved forepillar
 ctx.beginPath();
 ctx.moveTo(hx - w * 0.036, hy - h * 0.01);
 ctx.quadraticCurveTo(hx - w * 0.072, hy - h * 0.16, hx - w * 0.044, hy - h * 0.29);
 ctx.lineWidth = 5; ctx.strokeStyle = '#754a2a'; ctx.stroke();
 }

 // 12 vibrating strings (kept subtle over harpImg, full classic over vector)
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 for (let s = 0; s < 12; s++) {
 const frac = s / 11;
 const xTop = (hx - w * 0.036) + frac * (w * 0.072);
 const yTop = (hy - h * 0.29) - Math.sin(frac * Math.PI) * h * 0.035 + frac * h * 0.012;
 const xBot = (hx - w * 0.018) + frac * (w * 0.062);
 const yBot = (hy - h * 0.02) - frac * h * 0.24;
 const vib = strVib[s];
 const dx = vib > 0.01 ? Math.sin(t * 58 + s * 1.7) * vib * 2.6 : 0;
 const cls = midiClass(rep.strings[s]);
 ctx.strokeStyle = vib > 0.08
 ? 'rgba(255, 240, 175, 0.96)'
 : (cls === 'C' ? 'rgba(210, 82, 52, 0.78)' : (cls === 'F' ? 'rgba(98, 146, 224, 0.78)' : 'rgba(235, 198, 108, 0.72)'));
 ctx.lineWidth = vib > 0.08 ? 1.5 : 0.9;
 ctx.beginPath();
 ctx.moveTo(xTop, yTop);
 ctx.quadraticCurveTo((xTop + xBot) / 2 + dx, (yTop + yBot) / 2, xBot, yBot);
 ctx.stroke();
 strVib[s] *= 0.92;
 }
 ctx.restore();

 // 7. Hammered Copper Kettle (Hearthstone Right-Center)
 const kx = w * 0.79, ky = archBase + h * 0.008;
 ctx.save();
 ctx.fillStyle = 'rgba(10, 7, 14, 0.45)';
 ctx.beginPath(); ctx.ellipse(kx, ky + 5, w * 0.056, h * 0.016, 0, 0, Math.PI * 2); ctx.fill();
 const kettleImg = illum ? getLoadedPropImage('kettle') : null;
 if (kettleImg) {
 const kh = h * 0.145;
 const kw = kh * (kettleImg.naturalWidth / kettleImg.naturalHeight);
 ctx.drawImage(kettleImg, kx - kw * 0.5, ky - kh + 6, kw, kh);
 } else {
 const kGrad = ctx.createLinearGradient(kx - w * 0.048, ky - h * 0.085, kx + w * 0.048, ky);
 kGrad.addColorStop(0, '#78391c');
 kGrad.addColorStop(0.35, '#d97b43');
 kGrad.addColorStop(0.62, '#f3b074');
 kGrad.addColorStop(1, '#5a2813');
 ctx.fillStyle = kGrad; ctx.strokeStyle = '#2b140b'; ctx.lineWidth = 1.6;
 ctx.beginPath();
 ctx.ellipse(kx, ky - h * 0.036, w * 0.048, h * 0.042, 0, 0, Math.PI * 2);
 ctx.fill(); ctx.stroke();
 ctx.beginPath();
 ctx.moveTo(kx - w * 0.042, ky - h * 0.054);
 ctx.quadraticCurveTo(kx - w * 0.072, ky - h * 0.088, kx - w * 0.082, ky - h * 0.074);
 ctx.lineWidth = 5; ctx.strokeStyle = '#c86e3b'; ctx.stroke();
 ctx.beginPath();
 ctx.arc(kx, ky - h * 0.064, w * 0.036, Math.PI, 0, false);
 ctx.lineWidth = 3.2; ctx.strokeStyle = '#4a2e1d'; ctx.stroke();
 ctx.fillStyle = '#f7d682';
 ctx.beginPath(); ctx.arc(kx, ky - h * 0.078, 3.2, 0, Math.PI * 2); ctx.fill();
 }
 ctx.restore();

 if (kettleSteamBoost > 0.02) {
 kettleSteamBoost = Math.max(0, kettleSteamBoost - 0.012);
 ctx.save();
 ctx.strokeStyle = `rgba(245, 240, 232, ${(0.55 * kettleSteamBoost).toFixed(2)})`;
 ctx.lineWidth = 2.2;
 for (let ks = 0; ks < 3; ks++) {
 const ph = (t * 1.4 + ks * 0.33) % 1;
 const sx = kx - w * 0.082 + Math.sin(t * 5 + ks) * 4;
 const sy = ky - h * 0.082 - ph * 34;
 ctx.beginPath(); ctx.moveTo(sx, sy + 8); ctx.quadraticCurveTo(sx - 5, sy + 2, sx + 2, sy - 6); ctx.stroke();
 }
 ctx.restore();
 }
 if (hoveredProp === 'kettle' || hoveredProp === 'harp' || hoveredProp === 'mug') {
 ctx.save();
 ctx.strokeStyle = 'rgba(247, 214, 130, 0.65)';
 ctx.lineWidth = 2;
 ctx.setLineDash([4, 3]);
 if (hoveredProp === 'kettle') ctx.strokeRect(kx - w * 0.088, ky - h * 0.10, w * 0.155, h * 0.125);
 if (hoveredProp === 'harp') ctx.strokeRect(hx - w * 0.075, hy - h * 0.34, w * 0.145, h * 0.34);
 if (hoveredProp === 'mug') ctx.strokeRect(w * 0.875, archBase - h * 0.085, w * 0.075, h * 0.088);
 ctx.restore();
 }
 // 8. Steaming Stoneware Mug (Right Ledge Corner)
 const mx = w * 0.905, my = archBase - h * 0.006;
 ctx.save();
 const mugImg = illum ? getLoadedPropImage('mug') : null;
 if (mugImg) {
 const mh = h * 0.095;
 const mw = mh * (mugImg.naturalWidth / mugImg.naturalHeight);
 ctx.drawImage(mugImg, mx - mw * 0.5, my - mh + 3, mw, mh);
 } else {
 ctx.fillStyle = '#5a4332'; ctx.strokeStyle = '#241812'; ctx.lineWidth = 1.4;
 ctx.beginPath(); ctx.roundRect(mx - 9, my - 19, 18, 20, 3); ctx.fill(); ctx.stroke();
 ctx.strokeStyle = '#6c523e'; ctx.lineWidth = 2.6;
 ctx.beginPath(); ctx.arc(mx + 9, my - 9, 5.2, -Math.PI / 2, Math.PI / 2); ctx.stroke();
 ctx.fillStyle = '#d4aa6e'; ctx.fillRect(mx - 8.5, my - 18.5, 17, 3.2);
 }
 // Rising steam wisps
 ctx.strokeStyle = 'rgba(235, 224, 208, 0.34)'; ctx.lineWidth = 1.5;
 for (let s = 0; s < 2; s++) {
 const ph = (t * 0.65 + s * 0.5) % 1;
 const sy = my - 22 - ph * 28;
 const sx = mx + (s === 0 ? -3 : 3) + Math.sin(t * 2.1 + s * 2) * 3.5;
 ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.65;
 ctx.beginPath();
 ctx.moveTo(sx, sy + 10);
 ctx.quadraticCurveTo(sx + 4, sy + 4, sx - 2, sy - 4);
 ctx.stroke();
 }
 ctx.globalAlpha = 1;
 ctx.restore();

 // Illuminated Mode: soot throat, oak mantel grain, contact shadows, rim light & dust motes
 if (illum) {
 ctx.save();

 // Subtle soot darkening rising inside firebox arch & chimney throat
 const soot = ctx.createRadialGradient(w * 0.50, h * 0.44, w * 0.03, w * 0.50, h * 0.42, w * 0.24);
 soot.addColorStop(0, 'rgba(6, 4, 4, 0.46)');
 soot.addColorStop(0.55, 'rgba(10, 7, 6, 0.2)');
 soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
 ctx.fillStyle = soot;
 ctx.fillRect(w * 0.26, h * 0.16, w * 0.48, h * 0.46);

 // Grounded contact shadows beneath harp, kettle & mug
 ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
 ctx.beginPath(); ctx.ellipse(hx, hy + 2, w * 0.056, 4.8, 0, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.ellipse(kx, ky + 1.5, w * 0.052, 4.2, 0, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.ellipse(mx, my + 2, 12.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();

 // Additive flickering firelight bounce & asymmetric directional rim glow
 ctx.globalCompositeOperation = 'lighter';
 const bounce = ctx.createRadialGradient(w * 0.50, h * 0.66, w * 0.04, w * 0.50, h * 0.62, w * 0.58);
 const warmAlpha = Math.min(0.32, 0.10 + pulse * 0.18);
 bounce.addColorStop(0, `rgba(255, 168, 72, ${warmAlpha.toFixed(3)})`);
 bounce.addColorStop(0.48, `rgba(208, 102, 36, ${(warmAlpha * 0.48).toFixed(3)})`);
 bounce.addColorStop(1, 'rgba(0, 0, 0, 0)');
 ctx.fillStyle = bounce;
 ctx.fillRect(0, 0, w, h);

 // Warm directional rim sheen & copper/ceramic specular gleams facing the flame
 const rimA = Math.min(0.48, 0.15 + pulse * 0.25);
 ctx.fillStyle = `rgba(255, 198, 108, ${rimA.toFixed(3)})`;
 ctx.beginPath(); ctx.ellipse(hx + w * 0.036, hy - h * 0.14, 4, h * 0.11, -0.08, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.ellipse(kx - w * 0.032, ky - h * 0.045, 3.5, h * 0.04, 0.12, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.ellipse(mx - 8, my - 9, 2.2, 7.5, 0, 0, Math.PI * 2); ctx.fill();
 ctx.fillStyle = `rgba(255, 240, 200, ${(rimA * 0.55).toFixed(3)})`;
 ctx.beginPath(); ctx.ellipse(kx - w * 0.016, ky - h * 0.056, 2.2, 5.2, -0.25, 0, Math.PI * 2); ctx.fill();
 ctx.beginPath(); ctx.ellipse(mx - 4, my - 11, 1.3, 4.5, 0, 0, Math.PI * 2); ctx.fill();

 // Soft floating dust motes (calm stillness under prefers-reduced-motion)
 const reduced = prefersReducedMotion();
 const moteAlphaBase = 0.08 + intensity * 0.18;
 for (let i = 0; i < dustMotes.length; i++) {
 const m = dustMotes[i];
 const drift = reduced ? 0 : t * m.spd;
 const mxp = ((m.x + Math.sin(drift * 6 + m.phase) * 0.03) * w);
 const myp = (((m.y - drift) % 1 + 1) % 1) * h * 0.88;
 const twinkle = reduced ? 0.6 : (0.35 + 0.65 * Math.sin(t * 1.4 + m.phase));
 ctx.fillStyle = `rgba(255, 224, 152, ${(moteAlphaBase * twinkle).toFixed(3)})`;
 ctx.beginPath();
 ctx.arc(mxp, myp, m.r, 0, Math.PI * 2);
 ctx.fill();
 }
 ctx.restore();
 }
 }

 function hitTestHearthProp(clientX, clientY) {
 const rect = canvas.getBoundingClientRect();
 if (rect.width <= 0 || rect.height <= 0) return null;
 const nx = (clientX - rect.left) / rect.width;
 const ny = (clientY - rect.top) / rect.height;
 if (nx >= 0.06 && nx <= 0.22 && ny >= 0.52 && ny <= 0.88) return 'harp';
 if (nx >= 0.71 && nx <= 0.86 && ny >= 0.74 && ny <= 0.90) return 'kettle';
 if (nx >= 0.87 && nx <= 0.96 && ny >= 0.74 && ny <= 0.89) return 'mug';
 if (nx >= 0.30 && nx <= 0.72 && ny >= 0.36 && ny <= 0.84) return 'fire';
 return null;
 }

 canvas.addEventListener('pointermove', e => {
 const p = hitTestHearthProp(e.clientX, e.clientY);
 hoveredProp = p;
 canvas.style.cursor = p ? 'pointer' : 'default';
 const labels = {
 harp: 'Click to strum the clàrsach harp',
 kettle: 'Click for a gentle kettle steam hiss',
 mug: 'Warm spiced tea by the hearth',
 fire: 'Click to stoke the fire'
 };
 canvas.title = p ? labels[p] : '';
 });
 canvas.addEventListener('pointerleave', () => { hoveredProp = null; canvas.style.cursor = 'default'; canvas.title = ''; });
 canvas.addEventListener('pointerdown', e => {
 const p = hitTestHearthProp(e.clientX, e.clientY);
 if (!p) return;
 if (p === 'harp') {
 ensureHearthAudio();
 if (harpBus && audioCtx && !harpPlaying) {
 harpBus.gain.setTargetAtTime(Math.max(0.05, (appState.hearthSettings.harpVol / 100) * 0.92), audioCtx.currentTime, 0.02);
 }
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 rep.strings.forEach((midi, idx) => pluckMidi(midi, 0.58 + (idx % 2) * 0.10, idx * 0.075, true, true));
 showToast('Strummed the clàrsach harp.');
 } else if (p === 'kettle') {
 kettleSteamBoost = 1.0;
 playKettleSteamHiss();
 showToast('Kettle hissing softly on the hearth.');
 } else if (p === 'mug') {
 playChime(587.33, 0.65, 0.016);
 showToast('A quiet sip of warm tea.');
 } else if (p === 'fire') {
 stokeBoost = 1.0;
 spawnSparkBurst(22);
 updateFireReactiveParams(0.25);
 triggerWoodPop(1.2, true);
 updateHearthCaption();
 }
 });

 function stopHearthAnim() {
 if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
 }

 function hearthAnimLoop(nowMs) {
 if (!panel.classList.contains('active') || document.hidden) {
 rafId = null;
 return;
 }
 drawHearth(nowMs);
 rafId = requestAnimationFrame(hearthAnimLoop);
 }

 function startHearthAnim() {
 if (rafId !== null) return;
 if (panel.classList.contains('active') && !document.hidden) {
 rafId = requestAnimationFrame(hearthAnimLoop);
 }
 }

 document.addEventListener('visibilitychange', () => {
 if (document.hidden) stopHearthAnim();
 else startHearthAnim();
 });

 /* ------------------------------------------------------------
 * H. UI UPDATES & EVENT LISTENERS
 * ------------------------------------------------------------ */
 function updateHearthCaption() {
 const hs = appState.hearthSettings;
 const stage = getFireStageLabel(hs.fireVol + Math.round(stokeBoost * 32));
 const litCount = Array.isArray(appState.candles) ? appState.candles.filter(c => c.lit).length : 0;
 const astro = (window.AbbeyShared && window.AbbeyShared.getComputusAstronomy)
 ? window.AbbeyShared.getComputusAstronomy(new Date()) : null;

 const fStage = document.getElementById('hearthFireStage');
 if (fStage) fStage.textContent = stage;
 const sStage = document.getElementById('hearthSliderStage');
 if (sStage) sStage.textContent = getFireStageLabel(hs.fireVol);
 const mLbl = document.getElementById('hearthMantleLabel');
 if (mLbl) mLbl.textContent = `${litCount}/12 lit`;
 const sLbl = document.getElementById('hearthSkyLabel');
 if (sLbl && astro) sLbl.textContent = `${astro.hourName} · ${astro.illum}% moon`;
 const np = document.getElementById('hearthNowPlaying');
 if (np) np.textContent = harpPlaying ? hearthPhraseLabel : (firePlaying || chimneyPlaying ? 'Embers & silence' : 'Quiet hearth');
 }

 function updateHearthUI() {
 const hs = appState.hearthSettings;
 const harpBtn = document.getElementById('toggleHarp');
 harpBtn.textContent = harpPlaying ? 'Pause Harp' : 'Play Harp';
 harpBtn.classList.toggle('active', harpPlaying);
 document.getElementById('harpCard').classList.toggle('on', harpPlaying);
 document.getElementById('volHarp').value = String(hs.harpVol);
 document.getElementById('valHarp').textContent = `${hs.harpVol}%`;

 document.querySelectorAll('[data-harp-mode]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-harp-mode') === hs.harpMode);
 });
 document.querySelectorAll('[data-harp-pace]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-harp-pace') === hs.harpPace);
 });
 document.querySelectorAll('[data-hearth-preset]').forEach(btn => {
 btn.classList.toggle('active', btn.getAttribute('data-hearth-preset') === hs.preset);
 });

 const fireBtn = document.getElementById('toggleHearthFire');
 fireBtn.textContent = firePlaying ? 'On' : 'Off';
 fireBtn.classList.toggle('active', firePlaying);
 document.getElementById('hearthFireCard').classList.toggle('on', firePlaying || chimneyPlaying);
 document.getElementById('volHearthFire').value = String(hs.fireVol);
 document.getElementById('valHearthFire').textContent = `${hs.fireVol}%`;

 const windBtn = document.getElementById('toggleChimneyWind');
 windBtn.textContent = chimneyPlaying ? 'On' : 'Off';
 windBtn.classList.toggle('active', chimneyPlaying);
 document.getElementById('volChimneyWind').value = String(hs.windVol);
 document.getElementById('valChimneyWind').textContent = `${hs.windVol}%`;

 const parts = [];
 if (harpPlaying) parts.push('Harp');
 if (firePlaying) parts.push('Fire');
 if (chimneyPlaying) parts.push('Wind');
 const activeLabel = parts.length ? parts.join(' & ') : 'Quiet Hearth';
 document.getElementById('hearthActiveBadge').textContent = activeLabel;
 const pill = document.getElementById('hearthStatusPill');
 pill.classList.toggle('hidden', parts.length === 0);
 document.getElementById('hearthPillText').textContent = parts.length ? `Hearth: ${activeLabel}` : 'Quiet Hearth';

 updateHearthCaption();
 }

 document.getElementById('stokeFireBtn').addEventListener('click', () => {
 stokeBoost = 1.0;
 spawnSparkBurst(24);
 updateFireReactiveParams(0.25);
 triggerWoodPop(1.25, true);
 setTimeout(() => triggerWoodPop(1.0, false), 110);
 setTimeout(() => triggerWoodPop(0.85, false), 240);
 updateHearthCaption();
 });

 document.getElementById('toggleHarp').addEventListener('click', () => setHarpPlaying(!harpPlaying, 1.2));
 document.getElementById('toggleHearthFire').addEventListener('click', () => setFirePlaying(!firePlaying, 1.4));
 document.getElementById('toggleChimneyWind').addEventListener('click', () => setChimneyPlaying(!chimneyPlaying, 1.4));

 document.getElementById('volHarp').addEventListener('input', e => {
 appState.hearthSettings.harpVol = Number(e.target.value);
 appState.hearthSettings.preset = '';
 updateHarpGain(0.2);
 updateHearthUI(); saveState();
 });
 document.getElementById('volHearthFire').addEventListener('input', e => {
 appState.hearthSettings.fireVol = Number(e.target.value);
 appState.hearthSettings.preset = '';
 updateFireReactiveParams(0.2);
 updateHearthUI(); saveState();
 });
 document.getElementById('volChimneyWind').addEventListener('input', e => {
 appState.hearthSettings.windVol = Number(e.target.value);
 appState.hearthSettings.preset = '';
 updateChimneyGain(0.2);
 updateHearthUI(); saveState();
 });

 function syncAirUnlocks() {
 const m = getUnlockMetrics();
 let tradUnlockedCount = 0;
 HEARTH_AIR_CATALOG.forEach(item => {
 const ok = item.starter || item.check(m).ok;
 const btn = document.querySelector(`[data-harp-mode="${item.id}"]`);
 if (btn) {
 btn.classList.toggle('hidden', !ok);
 btn.disabled = !ok;
 btn.textContent = item.label;
 }
 if (ok && item.group === 'trad') tradUnlockedCount++;
 });
 const tradLbl = document.getElementById('hearthTradLabel');
 if (tradLbl) tradLbl.classList.toggle('hidden', tradUnlockedCount === 0);
 if (!isHearthAirUnlocked(appState.hearthSettings.harpMode, m)) {
 appState.hearthSettings.harpMode = 'dorian';
 }
 }
 unlockRefreshCallbacks.push(syncAirUnlocks);
 document.querySelectorAll('[data-harp-mode]').forEach(btn => {
 btn.addEventListener('click', () => {
 const modeKey = btn.getAttribute('data-harp-mode');
 if (!isHearthAirUnlocked(modeKey)) return;
 appState.hearthSettings.harpMode = modeKey;
 appState.hearthSettings.preset = '';
 harpBarIdx = 0; harpSectionIdx = 0; airPickupDone = false;
 buildStringBed();
 saveState(); updateHearthUI();
 if (harpPlaying) {
 if (harpTimer) { clearTimeout(harpTimer); harpTimer = null; }
 scheduleNextBar();
 }
 });
 });

 document.querySelectorAll('[data-harp-pace]').forEach(btn => {
 btn.addEventListener('click', () => {
 appState.hearthSettings.harpPace = btn.getAttribute('data-harp-pace');
 appState.hearthSettings.preset = '';
 saveState(); updateHearthUI();
 });
 });

 document.querySelectorAll('[data-hearth-preset]').forEach(btn => {
 btn.addEventListener('click', () => {
 const id = btn.getAttribute('data-hearth-preset');
 const p = HEARTH_PRESETS[id];
 if (!p) return;
 appState.hearthSettings.fireVol = p.fireVol;
 appState.hearthSettings.harpVol = p.harpVol;
 appState.hearthSettings.windVol = p.windVol;
 appState.hearthSettings.harpMode = isHearthAirUnlocked(p.harpMode) ? p.harpMode : (id === 'winter' ? 'pentatonic' : 'dorian');
 appState.hearthSettings.harpPace = p.harpPace;
 appState.hearthSettings.preset = id;
 harpBarIdx = 0; harpSectionIdx = 0; airPickupDone = false;
 buildStringBed();
 setFirePlaying(p.fireOn, 1.4);
 setChimneyPlaying(p.windOn, 1.4);
 setHarpPlaying(p.harpOn, 1.4);
 saveState(); updateHearthUI();
 });
 });

 document.querySelectorAll('[data-hearth-sleep]').forEach(btn => {
 btn.addEventListener('click', () => {
 setSleepTimer(Number(btn.getAttribute('data-hearth-sleep')));
 });
 });

 document.getElementById('hearthSilenceBtn').addEventListener('click', () => {
 setSleepTimer(0);
 setHarpPlaying(false, 1.4);
 setFirePlaying(false, 1.4);
 setChimneyPlaying(false, 1.4);
 });

 window.addEventListener('resize', () => {
 if (panel.classList.contains('active')) { resizeHearth(); drawHearth(performance.now()); }
 });
 window.addEventListener('orientationchange', () => {
 setTimeout(() => { if (panel.classList.contains('active')) { resizeHearth(); drawHearth(performance.now()); } }, 180);
 });

 const H_MIX_KEY = 'abbey_hearth_my_mix_v1';
 const hSaveBtn = document.getElementById('hearthSaveMixBtn');
 const hLoadBtn = document.getElementById('hearthMyMixBtn');
 if (hSaveBtn) {
 hSaveBtn.addEventListener('click', () => {
 const payload = {
 fireOn: firePlaying, harpOn: harpPlaying, windOn: chimneyPlaying,
 settings: { ...appState.hearthSettings }
 };
 try { localStorage.setItem(H_MIX_KEY, JSON.stringify(payload)); } catch (e) {}
 showToast('Saved current Hearth setup as My Mix.');
 playChime(587.33, 0.5, 0.02);
 });
 }
 if (hLoadBtn) {
 hLoadBtn.addEventListener('click', () => {
 try {
 const raw = localStorage.getItem(H_MIX_KEY);
 if (!raw) { showToast('Tap Save Mix first to store your Hearth setup.'); return; }
 const p = JSON.parse(raw);
 if (p.settings) {
 appState.hearthSettings = { ...appState.hearthSettings, ...p.settings };
 if (!isHearthAirUnlocked(appState.hearthSettings.harpMode)) appState.hearthSettings.harpMode = 'dorian';
 }
 harpBarIdx = 0; harpSectionIdx = 0; airPickupDone = false;
 buildStringBed();
 setFirePlaying(Boolean(p.fireOn), 1.4);
 setChimneyPlaying(Boolean(p.windOn), 1.4);
 setHarpPlaying(Boolean(p.harpOn), 1.4);
 saveState(); updateHearthUI();
 showToast('Loaded Hearth My Mix.');
 } catch (e) { showToast('Could not load saved Hearth mix.'); }
 });
 }
 const strumBtn = document.getElementById('clarsachStrumBtn');
 if (strumBtn) {
 strumBtn.addEventListener('click', () => {
 ensureHearthAudio();
 if (harpBus && audioCtx && !harpPlaying) {
 harpBus.gain.setTargetAtTime(Math.max(0.05, (appState.hearthSettings.harpVol / 100) * 0.92), audioCtx.currentTime, 0.02);
 }
 const rep = REPERTOIRE[appState.hearthSettings.harpMode] || REPERTOIRE.dorian;
 rep.strings.forEach((midi, idx) => {
 pluckMidi(midi, 0.62 + (idx % 2) * 0.12, idx * 0.085, true, true);
 });
 });
 }
 onEnter.hearth = () => {
 emitGardenEvent('hearth_visit');
 syncAirUnlocks();
 buildStringBed();
 requestAnimationFrame(() => { resizeHearth(); updateHearthUI(); startHearthAnim(); });
 };

 syncAirUnlocks();
 buildStringBed();
 updateHearthUI();
 if (panel.classList.contains('active')) {
 resizeHearth();
 startHearthAnim();
 }
 }

