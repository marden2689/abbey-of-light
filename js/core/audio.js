import { appState } from './state.js';
import { getComputusAstronomy } from './computus-math.js';

 /* ============================================================
 * 2. SHARED WEB AUDIO ENGINE (CHIMES, CHORDS, BRONZE BELL)
 * ============================================================ */
 export let audioCtx = null;
export function getAudioCtx() { return audioCtx; }
 export let chimesEnabled = true;
export function isChimesEnabled() { return chimesEnabled; }
export function setChimesEnabled(v) { chimesEnabled = Boolean(v); }

 export function ensureAudio() {
 try {
 if (!audioCtx) {
 const Ctx = window.AudioContext || window.webkitAudioContext;
 if (Ctx) audioCtx = new Ctx();
 }
 if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
 return audioCtx;
 } catch (e) {
 return null;
 }
 }

 export function playChime(freq = 523.25, dur = 0.7, vol = 0.028) {
 if (!chimesEnabled) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const osc = ctx.createOscillator();
 const gain = ctx.createGain();
 osc.type = 'sine';
 osc.frequency.setValueAtTime(freq, now);
 gain.gain.setValueAtTime(0.0001, now);
 gain.gain.exponentialRampToValueAtTime(vol, now + 0.018);
 gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
 osc.connect(gain);
 gain.connect(ctx.destination);
 osc.start(now);
 osc.stop(now + dur + 0.05);
 } catch (e) {}
 }

 export function playChord() {
 if (!chimesEnabled) return;
 [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, i) => {
 setTimeout(() => playChime(f, 1.8, 0.025), i * 110);
 });
 }

 export const BELL_PROFILES = {
 bronze: {
 id: 'bronze',
 name: 'Aged Bronze',
 desc: 'Warm F3 monastic tenor',
 unlockText: 'Default sanctuary bell',
 base: 174.61,
 attack: 0.012,
 scale: 0.22,
 grad: ['#5a4326', '#b88c4a', '#e3be76', '#876332', '#47331c'],
 partials: [
 { r: 0.5, a: 0.26, d: 8.6 },
 { r: 1.0, a: 0.32, d: 7.4 },
 { r: 1.18, a: 0.16, d: 5.4 },
 { r: 1.5, a: 0.14, d: 4.4 },
 { r: 2.0, a: 0.17, d: 3.8 },
 { r: 2.76, a: 0.08, d: 2.4 }
 ],
 check: () => ({ ok: true, prog: '' })
 },
 sanctus: {
 id: 'sanctus',
 name: 'Cloister Sanctus',
 desc: 'Bright, crisp A4 brass chime',
 unlockText: 'Kindle 10 total Chapel candles',
 base: 440.0,
 attack: 0.006,
 scale: 0.16,
 grad: ['#6e561e', '#d6b24c', '#fae396', '#a8842a', '#544012'],
 partials: [
 { r: 1.0, a: 0.30, d: 3.4 },
 { r: 2.0, a: 0.22, d: 2.6 },
 { r: 2.756, a: 0.14, d: 1.9 },
 { r: 3.0, a: 0.12, d: 1.6 },
 { r: 4.07, a: 0.08, d: 1.1 }
 ],
 check: () => {
 const n = (appState.chapelSettings && Number(appState.chapelSettings.totalKindled)) || 0;
 return { ok: n >= 10, prog: `${Math.min(n, 10)}/10 candles` };
 }
 },
 iona: {
 id: 'iona',
 name: 'Iona Sea Bell',
 desc: 'Deep C3 coastal resonance',
 unlockText: 'Complete 5 Labyrinth walks',
 base: 130.81,
 attack: 0.022,
 scale: 0.24,
 grad: ['#1f4542', '#4c8f86', '#8ec7bd', '#2d635d', '#142e2c'],
 partials: [
 { r: 0.5, a: 0.30, d: 10.5 },
 { r: 1.0, a: 0.34, d: 9.2 },
 { r: 1.19, a: 0.18, d: 6.8 },
 { r: 1.5, a: 0.12, d: 5.5 },
 { r: 2.0, a: 0.10, d: 4.6 }
 ],
 check: () => {
 const n = Number(appState.walks) || 0;
 return { ok: n >= 5, prog: `${Math.min(n, 5)}/5 walks` };
 }
 },
 scriptorium: {
 id: 'scriptorium',
 name: 'Scriptorium Bowl',
 desc: 'Warm singing bowl swell',
 unlockText: 'Illuminate 2 Scriptorium plates',
 base: 261.63,
 attack: 0.085,
 scale: 0.20,
 grad: ['#5e3c1b', '#c78a3e', '#f0c478', '#966126', '#4a2e12'],
 partials: [
 { r: 1.0, a: 0.34, d: 6.2 },
 { r: 1.5, a: 0.16, d: 4.8 },
 { r: 2.0, a: 0.12, d: 4.0 },
 { r: 2.71, a: 0.07, d: 3.1 }
 ],
 check: () => {
 const n = Array.isArray(appState.platesIlluminated) ? appState.platesIlluminated.length : 0;
 return { ok: n >= 2, prog: `${Math.min(n, 2)}/2 plates` };
 }
 },
 bourdon: {
 id: 'bourdon',
 name: 'Cathedral Bourdon',
 desc: 'Massive low A2 bass bell',
 unlockText: '45m of silent vigil',
 base: 110.0,
 attack: 0.018,
 scale: 0.26,
 grad: ['#292630', '#5a5566', '#948ea3', '#3f3b4a', '#1b1921'],
 partials: [
 { r: 0.5, a: 0.32, d: 11.2 },
 { r: 1.0, a: 0.36, d: 9.8 },
 { r: 1.2, a: 0.18, d: 7.4 },
 { r: 1.5, a: 0.16, d: 6.0 },
 { r: 2.0, a: 0.14, d: 4.8 },
 { r: 2.5, a: 0.08, d: 3.4 }
 ],
 check: () => {
 const n = Number(appState.silenceMinutes) || 0;
 return { ok: n >= 45, prog: `${Math.min(n, 45)}/45 min` };
 }
 },
 carillon: {
 id: 'carillon',
 name: 'Stained-Glass Carillon',
 desc: 'Shimmering high C5 bell',
 unlockText: 'Restore 4 Stained-Glass windows',
 base: 523.25,
 attack: 0.008,
 scale: 0.15,
 grad: ['#4a5366', '#9aa6bf', '#e6edf7', '#6c778f', '#2f3645'],
 partials: [
 { r: 1.0, a: 0.28, d: 4.6 },
 { r: 1.5, a: 0.18, d: 3.8 },
 { r: 2.0, a: 0.20, d: 3.2 },
 { r: 3.0, a: 0.12, d: 2.4 },
 { r: 4.0, a: 0.07, d: 1.8 }
 ],
 check: () => {
 const n = Array.isArray(appState.windowsRestored) ? appState.windowsRestored.length : 0;
 return { ok: n >= 4, prog: `${Math.min(n, 4)}/4 windows` };
 }
 }
 };
 export const BELL_ORDER = ['bronze', 'sanctus', 'iona', 'scriptorium', 'bourdon', 'carillon'];

 export function getActiveBellProfile() {
 const id = appState.selectedBell || 'bronze';
 const prof = BELL_PROFILES[id] || BELL_PROFILES.bronze;
 return prof.check().ok ? prof : BELL_PROFILES.bronze;
 }

 export function synthesizeBell(profile, strength = 1.0, freqOverride = null, maxDur = null) {
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const base = freqOverride || profile.base;
 const atk = profile.attack || 0.012;
 const sc = profile.scale || 0.22;
 profile.partials.forEach(p => {
 const osc = ctx.createOscillator();
 const g = ctx.createGain();
 osc.type = 'sine';
 osc.frequency.setValueAtTime(base * p.r, now);
 const dur = maxDur ? Math.min(p.d, maxDur) : p.d;
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(p.a * sc * strength, now + atk);
 g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
 osc.connect(g);
 g.connect(ctx.destination);
 osc.start(now);
 osc.stop(now + dur + 0.1);
 });
 } catch (e) {}
 }

 export function playBronzeBell(strength = 1.0) {
 synthesizeBell(getActiveBellProfile(), strength);
 }


export const muteListeners = [];

export function onMuteChange(fn) {
  if (typeof fn === 'function') muteListeners.push(fn);
}

export const AbbeyShared = {
  onMuteChange,
  isAudioEnabled: () => chimesEnabled,
  getComputusAstronomy
};
window.AbbeyShared = AbbeyShared;


 const wakeReasons = new Set();
 let wakeSentinel = null;
 async function syncWakeLock() {
 if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
 if (wakeReasons.size > 0 && document.visibilityState === 'visible') {
 if (wakeSentinel && !wakeSentinel.released) return;
 try {
 wakeSentinel = await navigator.wakeLock.request('screen');
 wakeSentinel.addEventListener('release', () => { wakeSentinel = null; });
 } catch (e) {
 wakeSentinel = null;
 }
 } else if (wakeSentinel) {
 try { await wakeSentinel.release(); } catch (e) {}
 wakeSentinel = null;
 }
 }
 document.addEventListener('visibilitychange', () => {
 if (document.visibilityState === 'visible' && wakeReasons.size > 0) syncWakeLock();
 });
export function setWakeLock(reason, active) {
  if (active) wakeReasons.add(reason);
  else wakeReasons.delete(reason);
  syncWakeLock();
}
AbbeyShared.setWakeLock = setWakeLock;

export function initSoundToggle() {
  const soundToggleBtn = document.getElementById('soundToggle');
  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      chimesEnabled = !chimesEnabled;
      const icon = document.getElementById('soundIcon');
      if (icon) icon.textContent = chimesEnabled ? '🔔' : '🔕';
      muteListeners.forEach(fn => { try { fn(chimesEnabled); } catch (e) {} });
      if (chimesEnabled) playChime(587.33, 0.5, 0.025);
    });
  }
}

export function playLabyrinthBell(strength = 1.0) {
  if (!chimesEnabled || appState.labBellEnabled === false) return;
  synthesizeBell(getActiveBellProfile(), strength * 0.85, null, 4.8);
}

export function resumeAudioIfNeeded() {
  if (audioCtx && audioCtx.state === 'suspended' && chimesEnabled) {
    audioCtx.resume().catch(() => {});
  }
}

/* ============================================================
 * ACOUSTIC CLÀRSACH HARP SYNTH (Click-free, 12-voice limited,
 * warm partials + LPF pluck envelope + woody EQ + hall tail + compressor)
 * ============================================================ */
let harpMasterChain = null;
const harpActiveVoices = [];
const HARP_MAX_VOICES = 12;

function ensureHarpChain() {
  const ctx = ensureAudio();
  if (!ctx) return null;
  if (harpMasterChain && harpMasterChain.ctx === ctx) return harpMasterChain;

  const input = ctx.createGain();
  input.gain.value = 0.82;

  const bodyEq = ctx.createBiquadFilter();
  bodyEq.type = 'peaking';
  bodyEq.frequency.value = 265;
  bodyEq.Q.value = 1.05;
  bodyEq.gain.value = 2.8;

  const sheenCut = ctx.createBiquadFilter();
  sheenCut.type = 'lowpass';
  sheenCut.frequency.value = 5400;
  sheenCut.Q.value = 0.6;

  // Lightweight stone-hall feedback echo (zero external Impulse files)
  const delayL = ctx.createDelay(0.6);
  const delayR = ctx.createDelay(0.6);
  delayL.delayTime.value = 0.088;
  delayR.delayTime.value = 0.132;
  const fbL = ctx.createGain();
  const fbR = ctx.createGain();
  fbL.gain.value = 0.28;
  fbR.gain.value = 0.26;
  const damp = ctx.createBiquadFilter();
  damp.type = 'lowpass';
  damp.frequency.value = 2100;
  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.26;
  const dryGain = ctx.createGain();
  dryGain.gain.value = 0.78;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 18;
  comp.ratio.value = 3.2;
  comp.attack.value = 0.012;
  comp.release.value = 0.22;

  const out = ctx.createGain();
  out.gain.value = 0.72;

  input.connect(bodyEq);
  bodyEq.connect(sheenCut);
  sheenCut.connect(dryGain);
  sheenCut.connect(delayL);
  delayL.connect(damp);
  damp.connect(delayR);
  delayR.connect(fbL);
  fbL.connect(delayL);
  delayL.connect(fbR);
  fbR.connect(delayR);
  damp.connect(wetGain);
  delayR.connect(wetGain);

  dryGain.connect(comp);
  wetGain.connect(comp);
  comp.connect(out);
  out.connect(ctx.destination);

  harpMasterChain = { ctx, input, out };
  return harpMasterChain;
}

export function playClarsachPluck(freq = 293.66, vel = 0.75, dur = 3.0, { delaySec = 0, destination = null } = {}) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const chain = ensureHarpChain();
    const targetNode = destination || (chain && chain.input);
    if (!targetNode) return;

    const now = ctx.currentTime;
    const t0 = now + Math.max(0, delaySec);
    const v = Math.max(0.04, Math.min(1.0, vel));
    const tail = Math.max(1.2, Math.min(4.8, dur));

    // Graceful voice limiting: smoothly fade oldest voice over 35ms before stopping
    while (harpActiveVoices.length >= HARP_MAX_VOICES) {
      const oldest = harpActiveVoices.shift();
      if (oldest && !oldest.stolen) {
        oldest.stolen = true;
        try {
          oldest.env.gain.cancelScheduledValues(t0);
          oldest.env.gain.setTargetAtTime(0.0001, t0, 0.012);
          oldest.oscs.forEach(o => { try { o.stop(t0 + 0.05); } catch (e) {} });
        } catch (e) {}
      }
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    // Natural click-free 10–14ms finger-pluck attack
    const attack = 0.010 + (1 - v) * 0.004;
    const peakGain = 0.22 * v;
    env.gain.linearRampToValueAtTime(peakGain, t0 + attack);
    env.gain.setTargetAtTime(0.0001, t0 + attack, tail * 0.26);

    // Velocity & pitch-scaled LPF envelope (bright pluck decaying swiftly to warm fundamental)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.85;
    const brightFreq = Math.min(6800, freq * (4.2 + v * 3.8));
    const warmFreq = Math.max(260, Math.min(1900, freq * 2.05));
    lp.frequency.setValueAtTime(brightFreq, t0);
    lp.frequency.exponentialRampToValueAtTime(warmFreq, t0 + 0.085);
    lp.frequency.setTargetAtTime(Math.max(180, freq * 1.25), t0 + 0.1, tail * 0.22);

    // Blend warm fundamental (triangle + sine) with gentle 2nd & 3rd acoustic partials
    const partials = [
      { type: 'sine', ratio: 1.0, amp: 0.72 },
      { type: 'triangle', ratio: 1.0, amp: 0.26 },
      { type: 'sine', ratio: 2.0, amp: 0.22 * v },
      { type: 'sine', ratio: 3.0, amp: 0.09 * v }
    ];
    const oscs = [];
    const stopAt = t0 + tail + 0.18;
    partials.forEach(p => {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.ratio, t0);
      pg.gain.setValueAtTime(p.amp, t0);
      // Higher partials fade slightly faster like a real gut/wire string
      if (p.ratio >= 2.0) {
        pg.gain.setTargetAtTime(0.0001, t0 + attack, (tail * 0.16) / p.ratio);
      }
      osc.connect(pg);
      pg.connect(lp);
      osc.start(t0);
      osc.stop(stopAt);
      oscs.push(osc);
    });

    lp.connect(env);
    env.connect(targetNode);

    const voice = { env, oscs, stolen: false };
    harpActiveVoices.push(voice);
    setTimeout(() => {
      const idx = harpActiveVoices.indexOf(voice);
      if (idx >= 0) harpActiveVoices.splice(idx, 1);
    }, Math.max(200, Math.round((stopAt - now) * 1000)));
  } catch (e) {}
}

/* ============================================================
 * TACTILE WOODEN TOKEN SFX (Games Table moves, captures, placements)
 * ============================================================ */
function playWoodTap(freq = 280, dur = 0.055, vol = 0.09, delaySec = 0) {
  if (!chimesEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, t0);
    bp.Q.value = 2.6;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.18, t0);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (e) {}
}

export function playWoodPlace() {
  playWoodTap(260, 0.058, 0.11, 0);
}

export function playWoodMove() {
  playWoodTap(210, 0.045, 0.055, 0);
  playWoodTap(310, 0.05, 0.09, 0.075);
}

export function playWoodCapture() {
  playWoodTap(340, 0.042, 0.10, 0);
  playWoodTap(245, 0.056, 0.11, 0.068);
}

