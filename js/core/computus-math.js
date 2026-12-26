export const SYNODIC = 29.530588853;
export const J2000_NM = Date.UTC(2000, 0, 6, 18, 14, 0);
export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX'];

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

export function dayOfYear(d) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000) / 86400000);
}

export function addDays(d, n) {
  const r = new Date(d.getTime());
  r.setDate(r.getDate() + n);
  return r;
}

export function fmtShort(d) {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getEaster(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
}

export function getAdventSunday(year) {
  const xmas = new Date(year, 11, 25), dow = xmas.getDay();
  return addDays(xmas, -(dow === 0 ? 28 : dow + 21));
}

export function getMedievalComputus(year) {
  const golden = (year % 19) + 1, century = Math.floor(year / 100);
  const solar = Math.floor((3 * (century + 1)) / 4), lunar = Math.floor((8 * century + 5) / 25);
  let epact = (11 * (golden - 1) - solar + lunar + 8) % 30;
  if (epact < 0) epact += 30;
  const jan1Dow = new Date(year, 0, 1).getDay(), letters = ['A', 'G', 'F', 'E', 'D', 'C', 'B'];
  let dom = letters[jan1Dow];
  if (isLeap(year)) dom = dom + letters[(jan1Dow + 1) % 7];
  return { golden, epact, dom };
}

export function jdeToDate(jde) {
  return new Date((jde - 2440587.5) * 86400000);
}

export function getSolarEvents(year) {
  const Y = (year - 2000) / 1000, Y2 = Y * Y, Y3 = Y2 * Y, Y4 = Y3 * Y;
  return {
    vernal: jdeToDate(2451623.80984 + 365242.37404 * Y + 0.05169 * Y2 - 0.00411 * Y3 - 0.00057 * Y4),
    summer: jdeToDate(2451716.56767 + 365241.62603 * Y + 0.00325 * Y2 + 0.00888 * Y3 - 0.00030 * Y4),
    autumn: jdeToDate(2451810.21715 + 365242.01767 * Y - 0.11575 * Y2 + 0.00337 * Y3 + 0.00078 * Y4),
    winter: jdeToDate(2451900.05952 + 365242.74049 * Y - 0.06223 * Y2 - 0.00823 * Y3 + 0.00032 * Y4)
  };
}

export function getLunarInfo(date) {
  const daysSince = (date.getTime() - J2000_NM) / 86400000;
  const M = ((357.5291 + 0.98560028 * daysSince) * Math.PI) / 180;
  const Mp = ((134.9634 + 13.06499295 * daysSince) * Math.PI) / 180;
  const corr = -0.4068 * Math.sin(Mp) + 0.1734 * Math.sin(M);
  let age = (daysSince + corr) % SYNODIC; if (age < 0) age += SYNODIC;
  const phase = age / SYNODIC, illum = (1 - Math.cos(phase * Math.PI * 2)) * 50;
  let name = 'New Moon';
  if (age < 1.1 || age > SYNODIC - 1.1) name = 'New Moon';
  else if (age < 6.4) name = 'Waxing Crescent';
  else if (age < 8.4) name = 'First Quarter';
  else if (age < 13.7) name = 'Waxing Gibbous';
  else if (age < 15.8) name = 'Full Moon';
  else if (age < 21.1) name = 'Waning Gibbous';
  else if (age < 23.1) name = 'Last Quarter';
  else name = 'Waning Crescent';
  return { age, phase, illum, name };
}

export function getLiturgicalInfo(date) {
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

export function getEightfoldLandmarks(year) {
  const sol = getSolarEvents(year);
  return [
    { id: 'imbolc', name: 'Imbolc', gaelic: 'Oimelc', dt: new Date(year, 1, 1), kind: 'cross', glyph: '✦', note: 'Midpoint between winter solstice and spring equinox — the first quiet thaw and candlemas light.' },
    { id: 'ostara', name: 'Vernal Equinox', gaelic: 'Còir an Earraich', dt: sol.vernal, kind: 'cardinal', glyph: '☉', note: 'Day and night stand in even measure as light lengthens across the abbey cloister.' },
    { id: 'beltane', name: 'Beltane', gaelic: 'Bealtainn', dt: new Date(year, 4, 1), kind: 'cross', glyph: '✦', note: 'The turning toward summer heat, hawthorn blossom, and hearth-fires lit on the hills.' },
    { id: 'litha', name: 'Summer Solstice', gaelic: 'Grian-stad an t-Samhraidh', dt: sol.summer, kind: 'cardinal', glyph: '☉', note: 'The sun climbs to its highest arc and lingers over the northern sea until late twilight.' },
    { id: 'lughnasadh', name: 'Lughnasadh', gaelic: 'Lùnastal', dt: new Date(year, 7, 1), kind: 'cross', glyph: '✦', note: 'First harvest and Lammas bread — giving thanks as the high summer begins to lean.' },
    { id: 'mabon', name: 'Autumn Equinox', gaelic: 'Còir an Fhoghair', dt: sol.autumn, kind: 'cardinal', glyph: '☉', note: 'Light and shadow balance once more before the long inward watch of autumn.' },
    { id: 'samhain', name: 'Samhain', gaelic: 'Samhuinn', dt: new Date(year, 10, 1), kind: 'cross', glyph: '✦', note: 'Celtic threshold of the darkening year — remembrance, lantern-light, and All Hallows.' },
    { id: 'yule', name: 'Winter Solstice', gaelic: 'Grian-stad a’ Gheamhraidh', dt: sol.winter, kind: 'cardinal', glyph: '☉', note: 'The longest night yields silently to the returning sun as Advent watches toward dawn.' }
  ];
}

export function polar(cx, cy, r, a) {
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

export function arcPath(cx, cy, r, a0, a1) {
  const p0 = polar(cx, cy, r, a0), p1 = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  return `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
}

export function buildMoonSvg(phase, cx, cy, r) {
  const p = ((phase % 1) + 1) % 1, k = Math.cos(p * Math.PI * 2), rx = Math.abs(k) * r, waxing = p < 0.5;
  let litPath = '';
  if (p < 0.015 || p > 0.985) litPath = '';
  else if (Math.abs(p - 0.5) < 0.015) litPath = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e6ecf5"/>`;
  else {
    const outerSweep = waxing ? 1 : 0, innerSweep = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    litPath = `<path d="M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z" fill="#e6ecf5"/>`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#171923" stroke="rgba(224,168,38,0.45)" stroke-width="1"/>${litPath}`;
}

export function getComputusAstronomy(dateObj = new Date()) {
  const daysSince = (dateObj.getTime() - J2000_NM) / 86400000;
  const M = ((357.5291 + 0.98560028 * daysSince) * Math.PI) / 180;
  const Mp = ((134.9634 + 13.06499295 * daysSince) * Math.PI) / 180;
  const corr = -0.4068 * Math.sin(Mp) + 0.1734 * Math.sin(M);
  let age = (daysSince + corr) % SYNODIC;
  if (age < 0) age += SYNODIC;
  const phase = age / SYNODIC;
  const illum = Math.round((1 - Math.cos(phase * Math.PI * 2)) * 50);
  let moonName = 'New Moon';
  if (age < 1.1 || age > SYNODIC - 1.1) moonName = 'New Moon';
  else if (age < 6.4) moonName = 'Waxing Crescent';
  else if (age < 8.4) moonName = 'First Quarter';
  else if (age < 13.7) moonName = 'Waxing Gibbous';
  else if (age < 15.8) moonName = 'Full Moon';
  else if (age < 21.1) moonName = 'Waning Gibbous';
  else if (age < 23.1) moonName = 'Last Quarter';
  else moonName = 'Waning Crescent';

  const h = dateObj.getHours();
  let hourName = 'Compline', skyTop = '#0f162c', skyMid = '#172242', skyBot = '#1b2847', starsOp = 0.92, sunOp = 0, moonOp = 0.96;
  if (h < 4) {
    hourName = 'Matins'; skyTop = '#090d1c'; skyMid = '#111830'; skyBot = '#16203a'; starsOp = 0.98; sunOp = 0; moonOp = 0.98;
  } else if (h < 6) {
    hourName = 'Lauds'; skyTop = '#262348'; skyMid = '#5c3c5c'; skyBot = '#c47b59'; starsOp = 0.35; sunOp = 0.42; moonOp = 0.55;
  } else if (h < 9) {
    hourName = 'Prime'; skyTop = '#305482'; skyMid = '#6184a8'; skyBot = '#d4b48a'; starsOp = 0; sunOp = 0.78; moonOp = 0.18;
  } else if (h < 12) {
    hourName = 'Terce'; skyTop = '#265387'; skyMid = '#4c7fb0'; skyBot = '#95b9d6'; starsOp = 0; sunOp = 0.92; moonOp = 0.10;
  } else if (h < 15) {
    hourName = 'Sext'; skyTop = '#1f4b82'; skyMid = '#3e73a8'; skyBot = '#84afd1'; starsOp = 0; sunOp = 0.95; moonOp = 0.08;
  } else if (h < 17) {
    hourName = 'None'; skyTop = '#2c4c7a'; skyMid = '#5d7c9e'; skyBot = '#bfa68a'; starsOp = 0; sunOp = 0.80; moonOp = 0.22;
  } else if (h < 20) {
    hourName = 'Vespers'; skyTop = '#232046'; skyMid = '#633858'; skyBot = '#c97648'; starsOp = 0.45; sunOp = 0.35; moonOp = 0.78;
  } else {
    hourName = 'Compline'; skyTop = '#0e152b'; skyMid = '#182444'; skyBot = '#1e2c4a'; starsOp = 0.94; sunOp = 0; moonOp = 0.96;
  }

  const lit = getLiturgicalInfo(dateObj);
  return {
    age, phase, illum, moonName,
    hourName, skyTop, skyMid, skyBot, starsOp, sunOp, moonOp,
    seasonName: lit.season, seasonHex: lit.color
  };
}
