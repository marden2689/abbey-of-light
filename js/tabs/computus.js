import { onEnter } from '../core/nav.js';
import { isIlluminated, onVisualModeChange } from '../core/visual-mode.js';
import { appState, saveState } from '../core/state.js';
import { chimesEnabled, ensureAudio, playChime } from '../core/audio.js';
import { showToast, checkAllUnlocks } from '../core/unlocks.js';

 /* ============================================================
 * 10B. TAB 9 — THE COMPUTUS (LUNAR, SOLAR & LITURGICAL WHEEL)
 * ============================================================ */
 export function initComputus() {
 const svg = document.getElementById('computusSvg');
 const SYNODIC = 29.530588853;
 const J2000_NM = Date.UTC(2000, 0, 6, 18, 14, 0);
 const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
 const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI','XXII','XXIII','XXIV','XXV','XXVI','XXVII','XXVIII','XXIX','XXX'];

 let selectedDate = new Date();
 let draggingWheel = false;
 let lastClickDay = -1;
 let activeLandmarkNote = 'Drag the golden sun or click a turning pill to inspect the eightfold Celtic solar year.';

 function playAstrolabeClick() {
 if (!chimesEnabled || !appState.computusClick) return;
 const ctx = ensureAudio();
 if (!ctx) return;
 try {
 const now = ctx.currentTime;
 const osc = ctx.createOscillator();
 const g = ctx.createGain();
 osc.type = 'triangle';
 osc.frequency.setValueAtTime(1480, now);
 osc.frequency.exponentialRampToValueAtTime(620, now + 0.025);
 g.gain.setValueAtTime(0.0001, now);
 g.gain.linearRampToValueAtTime(0.018, now + 0.003);
 g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
 osc.connect(g); g.connect(ctx.destination);
 osc.start(now); osc.stop(now + 0.04);
 } catch (e) {}
 }

 function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0); }
 function dayOfYear(d) {
 const start = new Date(d.getFullYear(), 0, 0);
 return Math.floor((d - start) / 86400000);
 }
 function addDays(d, n) { const r = new Date(d.getTime()); r.setDate(r.getDate() + n); return r; }
 function fmtShort(d) { return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }

 function getEaster(year) {
 const a = year % 19, b = Math.floor(year / 100), c = year % 100;
 const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
 const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
 const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
 const m = Math.floor((a + 11 * h + 22 * l) / 451);
 return new Date(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
 }
 function getAdventSunday(year) {
 const xmas = new Date(year, 11, 25), dow = xmas.getDay();
 return addDays(xmas, -(dow === 0 ? 28 : dow + 21));
 }
 function getMedievalComputus(year) {
 const golden = (year % 19) + 1, century = Math.floor(year / 100);
 const solar = Math.floor((3 * (century + 1)) / 4), lunar = Math.floor((8 * century + 5) / 25);
 let epact = (11 * (golden - 1) - solar + lunar + 8) % 30;
 if (epact < 0) epact += 30;
 const jan1Dow = new Date(year, 0, 1).getDay(), letters = ['A', 'G', 'F', 'E', 'D', 'C', 'B'];
 let dom = letters[jan1Dow];
 if (isLeap(year)) dom += letters[(jan1Dow + 1) % 7];
 return { golden, epact, dom };
 }
 function jdeToDate(jde) { return new Date((jde - 2440587.5) * 86400000); }
 function getSolarEvents(year) {
 const Y = (year - 2000) / 1000, Y2 = Y * Y, Y3 = Y2 * Y, Y4 = Y3 * Y;
 return {
 vernal: jdeToDate(2451623.80984 + 365242.37404 * Y + 0.05169 * Y2 - 0.00411 * Y3 - 0.00057 * Y4),
 summer: jdeToDate(2451716.56767 + 365241.62603 * Y + 0.00325 * Y2 + 0.00888 * Y3 - 0.00030 * Y4),
 autumn: jdeToDate(2451810.21715 + 365242.01767 * Y - 0.11575 * Y2 + 0.00337 * Y3 + 0.00078 * Y4),
 winter: jdeToDate(2451900.05952 + 365242.74049 * Y - 0.06223 * Y2 - 0.00823 * Y3 + 0.00032 * Y4)
 };
 }
 function getLunarInfo(date) {
 const daysSince = (date.getTime() - J2000_NM) / 86400000;
 const M = ((357.5291 + 0.98560028 * daysSince) * Math.PI) / 180;
 const Mp = ((134.9634 + 13.06499295 * daysSince) * Math.PI) / 180;
 const corr = -0.4068 * Math.sin(Mp) + 0.1734 * Math.sin(M);
 let age = (daysSince + corr) % SYNODIC; if (age < 0) age += SYNODIC;
 const phase = age / SYNODIC, illum = (1 - Math.cos(phase * Math.PI * 2)) * 50;
 let name = 'New Moon';
 if (age < 1.1 || age > SYNODIC - 1.1) name = 'New Moon';
 else if (age < 6.4) name = 'Waxing Crescent'; else if (age < 8.4) name = 'First Quarter';
 else if (age < 13.7) name = 'Waxing Gibbous'; else if (age < 15.8) name = 'Full Moon';
 else if (age < 21.1) name = 'Waning Gibbous'; else if (age < 23.1) name = 'Last Quarter'; else name = 'Waning Crescent';
 return { age, phase, illum, name, toFull: (SYNODIC * 0.5 - age + SYNODIC) % SYNODIC, toNew: (SYNODIC - age) % SYNODIC, lunaDay: Math.min(30, Math.max(1, Math.floor(age) + 1)) };
 }
 function getLiturgicalInfo(date) {
 const y = date.getFullYear(), easter = getEaster(y), ashWed = addDays(easter, -46), pentecost = addDays(easter, 49);
 const advent = getAdventSunday(y), epiphany = new Date(y, 0, 6), xmas = new Date(y, 11, 25);
 const d = new Date(y, date.getMonth(), date.getDate());
 let season = 'Ordinary Time', color = '#1e6b4f', key = 'ordinary';
 if (d >= xmas || d < epiphany) { season = 'Christmastide'; color = '#e0a826'; key = 'christmas'; }
 else if (d >= epiphany && d < addDays(epiphany, 8)) { season = 'Epiphany'; color = '#f4ead5'; key = 'epiphany'; }
 else if (d >= ashWed && d < easter) { season = 'Lent'; color = '#6a2e63'; key = 'lent'; }
 else if (d >= easter && d < pentecost) { season = 'Eastertide'; color = '#e0a826'; key = 'easter'; }
 else if (d.getTime() === pentecost.getTime()) { season = 'Pentecost'; color = '#c43e22'; key = 'pentecost'; }
 else if (d >= advent && d < xmas) { season = 'Advent'; color = '#5b2b6b'; key = 'advent'; }
 return { season, color, key, easter, ashWed, pentecost, advent };
 }

 const REFLECTIONS = {
 advent: '“Watch in the lengthening dark; the morning star rises softly over the western sea.”',
 christmas: '“Light shines in the deep winter stillness, and the darkness has not overcome it.”',
 epiphany: '“By starlight and quiet wonder, every distant shore is drawn toward the Light.”',
 lent: '“Walk lightly upon the stone; in simplicity and silence the heart is made clear.”',
 easter: '“Dawn breaks across the cloister garth; all creation wakes in unhurried joy.”',
 pentecost: '“May the gentle wind of the Spirit kindle warmth in every quiet room.”',
 ordinary: '“Bless the turning of the ordinary days, the tide’s return, and the work of calm hands.”'
 };

 function polar(cx, cy, r, a) { return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }; }
 function arcPath(cx, cy, r, a0, a1) {
 const p0 = polar(cx, cy, r, a0), p1 = polar(cx, cy, r, a1);
 return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${r} ${r} 0 ${(a1 - a0) > Math.PI ? 1 : 0} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
 }

 function buildMoonSvg(phase, cx, cy, r) {
 const p = ((phase % 1) + 1) % 1, k = Math.cos(p * Math.PI * 2), rx = Math.abs(k) * r, waxing = p < 0.5;
 let litPath = '';
 if (p >= 0.015 && p <= 0.985) {
 if (Math.abs(p - 0.5) < 0.015) litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f7e6b2" />`;
 else if (waxing) litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - r} Z" fill="#f7e6b2" />`;
 else litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 1 : 0} ${cx} ${cy - r} Z" fill="#f7e6b2" />`;
 }
 return `<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="none" stroke="#8c5828" stroke-width="1.4" stroke-dasharray="4,3" /><circle cx="${cx}" cy="${cy}" r="${r}" fill="#1d1828" stroke="#7d5b34" stroke-width="2.2" />${litPath}`;
 }

 function getEightfoldLandmarks(year) {
 const sol = getSolarEvents(year);
 return [
 { id: 'imbolc', short: 'Imbolc', gaelic: 'Imbolc · Brigid', dt: new Date(year, 1, 1), kind: 'cross', col: '#2a539e', note: 'First stir of spring light; Brigid’s threshold in the monastic year.' },
 { id: 'vernal', short: 'Vernal', gaelic: 'Vernal Equinox', dt: sol.vernal, kind: 'cardinal', col: '#c43e22', note: 'Equal day and night; balance of light and dark across the garth.' },
 { id: 'beltane', short: 'Beltane', gaelic: 'Bealtaine', dt: new Date(year, 4, 1), kind: 'cross', col: '#1e6b4f', note: 'Greening fire and summer pasture; renewal of field and cloister.' },
 { id: 'summer', short: 'Summer', gaelic: 'Summer Solstice', dt: sol.summer, kind: 'cardinal', col: '#e0a826', note: 'Longest day; zenith of the solar wheel.' },
 { id: 'lugh', short: 'Lugh', gaelic: 'Lughnasadh · Lammas', dt: new Date(year, 7, 1), kind: 'cross', col: '#2a539e', note: 'First-fruits and harvest gathering on the high ridge.' },
 { id: 'autumn', short: 'Autumn', gaelic: 'Autumnal Equinox', dt: sol.autumn, kind: 'cardinal', col: '#c43e22', note: 'Second balance of day and night as the orchard turns.' },
 { id: 'samhain', short: 'Samhain', gaelic: 'Samhain · Vigil', dt: new Date(year, 10, 1), kind: 'cross', col: '#6a2e63', note: 'Threshold of the dark half-year and remembrance of kindred.' },
 { id: 'winter', short: 'Winter', gaelic: 'Winter Solstice', dt: sol.winter, kind: 'cardinal', col: '#e0a826', note: 'Deepest night; the unyielding promise of returning light.' }
 ];
 }

 function renderSnapBar(landmarks) {
 const bar = document.getElementById('compSnapBar');
 if (!bar) return;
 bar.innerHTML = '';
 landmarks.forEach(lm => {
 const b = document.createElement('button');
 b.type = 'button';
 b.className = 'pill-btn';
 b.textContent = appState.computusGaelic ? lm.gaelic.split(' · ')[0] : lm.short;
 b.title = `${lm.gaelic} (${fmtShort(lm.dt)})`;
 b.addEventListener('click', () => {
 selectedDate = new Date(lm.dt.getFullYear(), lm.dt.getMonth(), lm.dt.getDate(), 12, 0);
 activeLandmarkNote = `${lm.gaelic} (${fmtShort(lm.dt)}) — ${lm.note}`;
 playAstrolabeClick();
 renderComputus();
 });
 bar.appendChild(b);
 });
 }

 function renderComputus() {
 const d = selectedDate, y = d.getFullYear(), totalDays = isLeap(y) ? 366 : 365, doy = dayOfYear(d);
 const sunAngle = ((doy - 1) / totalDays) * Math.PI * 2 - Math.PI / 2;
 const lunar = getLunarInfo(d), lit = getLiturgicalInfo(d), med = getMedievalComputus(y);
 const landmarks = getEightfoldLandmarks(y).concat(getEightfoldLandmarks(y + 1).slice(0, 2));
 const overlay = appState.computusOverlay || 'both';
 const wrap = document.getElementById('computusWheelWrap');
 if (wrap) wrap.classList.toggle('celtic-mode', overlay === 'celtic');

 renderSnapBar(getEightfoldLandmarks(y));

 const dp = document.getElementById('compDatePicker');
 if (dp) { const mm = String(d.getMonth() + 1).padStart(2, '0'); const dd = String(d.getDate()).padStart(2, '0'); dp.value = `${d.getFullYear()}-${mm}-${dd}`; }
 const isToday = new Date().toDateString() === d.toDateString();
 document.getElementById('computusDateBadge').textContent = `${isToday ? 'Today · ' : ''}${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}`;
 document.getElementById('compGlossToggle').classList.toggle('active', Boolean(appState.computusGaelic));
 document.getElementById('compGlossToggle').textContent = appState.computusGaelic ? 'Gaelic Gloss: On' : 'Gaelic Gloss: Off';

 document.getElementById('compLunarPhase').textContent = lunar.name;
 document.getElementById('compLunarIllum').textContent = `${Math.round(lunar.illum)}%`;
 document.getElementById('compLunarAge').textContent = `Luna ${ROMAN[lunar.lunaDay - 1]} (${lunar.age.toFixed(1)}d)`;
 document.getElementById('compNextFull').textContent = lunar.toFull < 0.8 ? 'Tonight' : `in ${lunar.toFull.toFixed(1)}d`;
 document.getElementById('compNextNew').textContent = lunar.toNew < 0.8 ? 'Tonight' : `in ${lunar.toNew.toFixed(1)}d`;

 document.getElementById('compLitSeason').innerHTML = `<span class="lit-swatch" style="background:${lit.color};"></span>${lit.season}`;
 document.getElementById('compEaster').textContent = fmtShort(lit.easter);
 document.getElementById('compAshPent').textContent = `${fmtShort(lit.ashWed)} / ${fmtShort(lit.pentecost)}`;
 document.getElementById('compAdvent').textContent = fmtShort(lit.advent);
 document.getElementById('compMedievalNums').textContent = `${med.golden} / ${med.epact} / ${med.dom}`;

 const lms = getEightfoldLandmarks(y);
 let nearest = landmarks[0], bestDiff = Infinity;
 landmarks.forEach(lm => {
 const diff = Math.abs(lm.dt.getTime() - d.getTime()) / 86400000;
 if (diff < bestDiff) { bestDiff = diff; nearest = lm; }
 });
 document.getElementById('compNearestTurning').textContent = bestDiff < 0.8 ? `${nearest.short} (Today)` : `${nearest.short} (${bestDiff.toFixed(0)}d)`;
 document.getElementById('compVernal').textContent = `${fmtShort(lms[0].dt)} / ${fmtShort(lms[1].dt)}`;
 document.getElementById('compSummer').textContent = `${fmtShort(lms[2].dt)} / ${fmtShort(lms[3].dt)}`;
 document.getElementById('compAutumn').textContent = `${fmtShort(lms[4].dt)} / ${fmtShort(lms[5].dt)}`;
 document.getElementById('compWinter').textContent = `${fmtShort(lms[6].dt)} / ${fmtShort(lms[7].dt)}`;

 document.getElementById('compReflectTitle').textContent = `${lit.season.toUpperCase()} · ${lunar.name.toUpperCase()} · ${y}`;
 document.getElementById('compReflectText').textContent = REFLECTIONS[lit.key] || REFLECTIONS.ordinary;
 document.getElementById('compLandmarkNote').textContent = activeLandmarkNote;

 const cx = 240, cy = 240;
 const doyToAng = (n) => ((n - 1) / totalDays) * Math.PI * 2 - Math.PI / 2;
 const dateToAng = (dt) => doyToAng(dayOfYear(dt));
 const litOp = overlay === 'celtic' ? '0.18' : '0.88';
 const celticBoost = overlay === 'celtic' ? 1.0 : 0.72;

 const segs = [
 { a0: doyToAng(1), a1: doyToAng(6), col: '#e0a826' },
 { a0: doyToAng(6), a1: dateToAng(lit.ashWed), col: '#1e6b4f' },
 { a0: dateToAng(lit.ashWed), a1: dateToAng(lit.easter), col: '#6a2e63' },
 { a0: dateToAng(lit.easter), a1: dateToAng(lit.pentecost), col: '#e0a826' },
 { a0: dateToAng(lit.pentecost), a1: dateToAng(lit.advent), col: '#1e6b4f' },
 { a0: dateToAng(lit.advent), a1: doyToAng(359), col: '#5b2b6b' },
 { a0: doyToAng(359), a1: doyToAng(totalDays) + 0.017, col: '#e0a826' }
 ];
 const litArcs = segs.map(s => `<path d="${arcPath(cx, cy, 134, s.a0, s.a1)}" fill="none" stroke="${s.col}" stroke-width="13" opacity="${litOp}" />`).join('');

 let monthSvg = '';
 for (let m = 0; m < 12; m++) {
 const a = dateToAng(new Date(y, m, 1));
 const p1 = polar(cx, cy, 150, a), p2 = polar(cx, cy, 190, a);
 monthSvg += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="#5c4124" stroke-width="1.2" opacity="0.55" />`;
 const pt = polar(cx, cy, 171, a + Math.PI / 12);
 monthSvg += `<text x="${pt.x.toFixed(1)}" y="${(pt.y + 3.5).toFixed(1)}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="10" font-weight="700" fill="#3a2415" opacity="0.82">${MONTHS[m]}</text>`;
 }

const pathId = 'compLabelPath_' + y;
 const labelArcDefs = `
 <defs>
 <path id="${pathId}" d="M ${cx} ${cy - 216} A 216 216 0 1 1 ${cx - 0.01} ${cy - 216}" fill="none" />
 </defs>
 `;

 const spokesAndNodes = lms.map(lm => {
 const a = dateToAng(lm.dt);
 const pIn = polar(cx, cy, 62, a), pRim = polar(cx, cy, 196, a), pNode = polar(cx, cy, 150, a);
 const isCard = lm.kind === 'cardinal';
 const sw = isCard ? 2.2 : (overlay === 'celtic' ? 2.0 : 1.4);
 const dash = isCard ? '' : 'stroke-dasharray="5,4"';
 const deg = (((a + Math.PI / 2) * 180) / Math.PI + 360) % 360;
 const pct = (deg / 360) * 100;
 return `
 <line x1="${pIn.x.toFixed(1)}" y1="${pIn.y.toFixed(1)}" x2="${pRim.x.toFixed(1)}" y2="${pRim.y.toFixed(1)}" stroke="${lm.col}" stroke-width="${sw}" ${dash} opacity="${celticBoost}" />
 <circle cx="${pNode.x.toFixed(1)}" cy="${pNode.y.toFixed(1)}" r="${isCard ? 5.6 : 4.6}" fill="${lm.col}" stroke="#f6ebd1" stroke-width="1.5" opacity="${celticBoost}" />
 <text font-family="Palatino, Georgia, serif" font-size="9.2" font-weight="700" fill="${lm.col}" opacity="0.96">
 <textPath href="#${pathId}" startOffset="${pct.toFixed(2)}%" text-anchor="middle">${lm.short}</textPath>
 </text>
 `;
 }).join('');

 const sunPos = polar(cx, cy, 150, sunAngle), sunLineEnd = polar(cx, cy, 62, sunAngle);
 const illum = isIlluminated();
 const moonClipId = 'compMoonClip_' + y;
 const moonSoftId = 'compMoonSoft_' + y;

 // Keep Classic Mode viewBox strictly untouched; expand in Illuminated Mode so the
 // Celtic knotwork bezel (inner_radius_ratio = 0.3887) clears all labels cleanly.
 svg.setAttribute('viewBox', illum ? '-70 -70 620 620' : '0 0 480 480');

 const plateLayer = illum
 ? `<image href="./assets/illuminated/computus/computus_plate.webp" x="-9" y="-9" width="498" height="498" preserveAspectRatio="xMidYMid meet" />`
 : '';
 const bezelLayer = illum
 ? `<image href="./assets/illuminated/computus/computus_bezel.webp" x="-60" y="-60" width="600" height="600" preserveAspectRatio="xMidYMid meet" pointer-events="none" />`
 : '';
 const moonLayer = illum
 ? (() => {
   const r = 52;
   const p = ((lunar.phase % 1) + 1) % 1;
   const k = Math.cos(p * Math.PI * 2);
   const rx = Math.abs(k) * r;
   const waxing = p < 0.5;
   const imgSize = r * 5.52;
   let shadowD = '';
   if (p < 0.015 || p > 0.985) {
     shadowD = `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 -${r * 2} 0`;
   } else if (Math.abs(p - 0.5) >= 0.015) {
     shadowD = waxing
       ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 1 : 0} ${cx} ${cy - r} Z`
       : `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} ${cx} ${cy - r} Z`;
   }
   return `<g><defs><clipPath id="${moonClipId}"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath><filter id="${moonSoftId}"><feGaussianBlur stdDeviation="2.2" /></filter></defs>
    <circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="none" stroke="#8c5828" stroke-width="1.4" stroke-dasharray="4,3" />
    <image href="./assets/illuminated/sky/sky_moon.webp" x="${(cx - imgSize / 2).toFixed(1)}" y="${(cy - imgSize / 2).toFixed(1)}" width="${imgSize.toFixed(1)}" height="${imgSize.toFixed(1)}" clip-path="url(#${moonClipId})" preserveAspectRatio="xMidYMid meet" />
    ${shadowD ? `<path d="${shadowD}" fill="rgba(12,11,20,0.84)" clip-path="url(#${moonClipId})" filter="url(#${moonSoftId})" />` : ''}
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#7d5b34" stroke-width="1.8" /></g>`;
 })()
 : buildMoonSvg(lunar.phase, cx, cy, 52);
 const sunHandleLayer = illum
 ? `<g id="computusSunHandle" style="cursor:grab;">
    <circle cx="${sunPos.x.toFixed(1)}" cy="${sunPos.y.toFixed(1)}" r="16" fill="rgba(224,168,38,0.28)" />
    <image href="./assets/illuminated/computus/computus_sun_handle.webp" x="${(sunPos.x - 19).toFixed(1)}" y="${(sunPos.y - 19).toFixed(1)}" width="38" height="38" preserveAspectRatio="xMidYMid meet" />
    </g>`
 : `<g id="computusSunHandle">
    <circle cx="${sunPos.x.toFixed(1)}" cy="${sunPos.y.toFixed(1)}" r="13.5" fill="rgba(224,168,38,0.34)" />
    <circle cx="${sunPos.x.toFixed(1)}" cy="${sunPos.y.toFixed(1)}" r="8.8" fill="#f7d682" stroke="#7d4a10" stroke-width="2.2" />
    <circle cx="${sunPos.x.toFixed(1)}" cy="${sunPos.y.toFixed(1)}" r="3" fill="#fffdf0" />
    </g>`;

 svg.innerHTML = `
 ${labelArcDefs}
 ${plateLayer}
 <circle cx="${cx}" cy="${cy}" r="196" fill="none" stroke="#593b24" stroke-width="2.4" />
 <circle cx="${cx}" cy="${cy}" r="150" fill="none" stroke="#593b24" stroke-width="1.8" />
 <circle cx="${cx}" cy="${cy}" r="118" fill="none" stroke="#593b24" stroke-width="1.4" opacity="0.7" />
 ${litArcs}
 ${monthSvg}
 ${spokesAndNodes}
 <line x1="${sunLineEnd.x.toFixed(1)}" y1="${sunLineEnd.y.toFixed(1)}" x2="${sunPos.x.toFixed(1)}" y2="${sunPos.y.toFixed(1)}" stroke="#e0a826" stroke-width="2.4" />
 ${moonLayer}
 <text x="${cx}" y="${cy + 74}" text-anchor="middle" font-family="Palatino, Georgia, serif" font-size="10.5" font-weight="700" fill="#3a2415">LUNA ${ROMAN[lunar.lunaDay - 1]} · ${y}</text>
 ${bezelLayer}
 ${sunHandleLayer}
 `;
 }

 function setDateFromPointer(clientX, clientY) {
 const rect = svg.getBoundingClientRect();
 const dx = clientX - (rect.left + rect.width / 2), dy = clientY - (rect.top + rect.height / 2);
 let ang = Math.atan2(dy, dx) + Math.PI / 2; if (ang < 0) ang += Math.PI * 2;
 const y = selectedDate.getFullYear(), totalDays = isLeap(y) ? 366 : 365;
 const targetDoy = Math.max(1, Math.min(totalDays, Math.round((ang / (Math.PI * 2)) * totalDays) + 1));
 if (targetDoy !== lastClickDay) {
 lastClickDay = targetDoy;
 selectedDate = new Date(y, 0, targetDoy, selectedDate.getHours(), selectedDate.getMinutes());
 playAstrolabeClick();
 renderComputus();
 }
 }

 svg.addEventListener('pointerdown', e => { draggingWheel = true; svg.setPointerCapture(e.pointerId); setDateFromPointer(e.clientX, e.clientY); });
 svg.addEventListener('pointermove', e => { if (draggingWheel) setDateFromPointer(e.clientX, e.clientY); });
 svg.addEventListener('pointerup', () => { draggingWheel = false; });
 svg.addEventListener('pointercancel', () => { draggingWheel = false; });

 function stepDate(days) { selectedDate = addDays(selectedDate, days); playAstrolabeClick(); renderComputus(); }
 function stepYearSafe(deltaYr) {
 const targetY = selectedDate.getFullYear() + deltaYr;
 const m = selectedDate.getMonth();
 const day = selectedDate.getDate();
 const maxDay = new Date(targetY, m + 1, 0).getDate();
 selectedDate = new Date(targetY, m, Math.min(day, maxDay), selectedDate.getHours(), selectedDate.getMinutes());
 playAstrolabeClick();
 renderComputus();
 }
 document.getElementById('compPrevYr').addEventListener('click', () => stepYearSafe(-1));
 document.getElementById('compNextYr').addEventListener('click', () => stepYearSafe(1));
 document.getElementById('compPrevLun').addEventListener('click', () => stepDate(-30));
 document.getElementById('compNextLun').addEventListener('click', () => stepDate(30));
 document.getElementById('compPrevWk').addEventListener('click', () => stepDate(-7));
 document.getElementById('compNextWk').addEventListener('click', () => stepDate(7));
 document.getElementById('compPrevDay').addEventListener('click', () => stepDate(-1));
 document.getElementById('compNextDay').addEventListener('click', () => stepDate(1));
 document.getElementById('compTodayBtn').addEventListener('click', () => { selectedDate = new Date(); playChime(523.25, 0.5, 0.02); renderComputus(); });
 const compDatePicker = document.getElementById('compDatePicker');
 if (compDatePicker) {
 compDatePicker.addEventListener('change', () => {
 if (!compDatePicker.value) return;
 const [yy, mm, dd] = compDatePicker.value.split('-').map(Number);
 if (yy && mm && dd) {
 selectedDate = new Date(yy, mm - 1, dd, 12, 0);
 playAstrolabeClick();
 renderComputus();
 }
 });
 }

 document.getElementById('compGlossToggle').addEventListener('click', () => {
 appState.computusGaelic = !appState.computusGaelic; saveState(); renderComputus();
 });
 document.getElementById('compSendCellBtn').addEventListener('click', () => {
 const CELL_KEY = 'abbey_cell_entries_v1';
 try {
 const arr = JSON.parse(localStorage.getItem(CELL_KEY) || '[]');
 if (!Array.isArray(arr)) return;
 const now = new Date();
 arr.unshift({
 id: 'cell_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
 title: document.getElementById('compReflectTitle').textContent,
 body: `${document.getElementById('compReflectText').textContent}
${activeLandmarkNote}`,
 category: 'Passage',
 tags: ['computus', 'celtic'],
 createdAt: now.getTime(),
 dateLabel: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
 hour: now.getHours() < 6 ? 'Lauds' : (now.getHours() < 12 ? 'Terce' : (now.getHours() < 18 ? 'None' : 'Vespers')),
 starred: false
 });
 localStorage.setItem(CELL_KEY, JSON.stringify(arr));
 showToast('Sent Computus blessing to The Cell.');
 checkAllUnlocks(true);
 playChime(659.25, 0.5, 0.02);
 } catch (e) {}
 });

 const compPrayReadingsBtn = document.getElementById('compPrayReadingsBtn');
 if (compPrayReadingsBtn) {
 compPrayReadingsBtn.addEventListener('click', () => {
 window.dispatchEvent(new CustomEvent('abbey:open-lectio', {
 detail: { date: new Date(selectedDate.getTime()), source: 'lectionary' }
 }));
 });
 }

 function updateOverlayButtons() {
 document.querySelectorAll('[data-comp-overlay]').forEach(btn => { btn.classList.toggle('active', btn.getAttribute('data-comp-overlay') === appState.computusOverlay); });
 document.getElementById('computusClickToggle').checked = appState.computusClick;
 }
 document.querySelectorAll('[data-comp-overlay]').forEach(btn => {
 btn.addEventListener('click', () => { appState.computusOverlay = btn.getAttribute('data-comp-overlay'); saveState(); updateOverlayButtons(); renderComputus(); });
 });
 document.getElementById('computusClickToggle').addEventListener('change', e => { appState.computusClick = e.target.checked; saveState(); });

 onEnter.computus = () => { updateOverlayButtons(); renderComputus(); };
 onVisualModeChange(() => { renderComputus(); });
 updateOverlayButtons();
 renderComputus();
}

