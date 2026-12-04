// Posição do sol pelo algoritmo da NOAA (precisão de centésimos de grau entre 1901 e 2099).
// Entradas em graus; longitude positiva a leste. Saída: azimute a partir do norte, no sentido horário,
// e altura acima do horizonte já corrigida pela refração atmosférica.

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export const SITE = {
  name: 'Lote 132 · Rua Taquari com Rua Carlos Schuler · Vacaria, RS',
  lat: -28.485676,
  lon: -50.936501,
  utcOffset: -3, // horário de Brasília, sem horário de verão desde 2019
};

function julianCentury(dateUtcMs) {
  const jd = dateUtcMs / 86400000 + 2440587.5;
  return (jd - 2451545) / 36525;
}

export function sunPosition(dateUtcMs, lat = SITE.lat, lon = SITE.lon) {
  const T = julianCentury(dateUtcMs);
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T))
    + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T)
    + Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = (125.04 - 1934.136 * T) * RAD;
  const lambda = (trueLong - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
  const eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
  const eps = (eps0 + 0.00256 * Math.cos(omega)) * RAD;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));

  const y = Math.tan(eps / 2) ** 2;
  const L0r = L0 * RAD;
  const eqTime = 4 * DEG * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr)
    + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r)
    - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr)); // minutos

  const d = new Date(dateUtcMs);
  const minutesUtc = d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 + d.getUTCMilliseconds() / 60000;
  let trueSolar = (minutesUtc + eqTime + 4 * lon) % 1440;
  if (trueSolar < 0) trueSolar += 1440;
  const hourAngle = (trueSolar / 4 - 180) * RAD;

  const phi = lat * RAD;
  const cosZenith = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hourAngle);
  const zenith = Math.acos(Math.min(1, Math.max(-1, cosZenith)));
  let elevation = 90 - zenith * DEG;

  // Refração (Bennett), relevante perto do horizonte.
  if (elevation > -2) {
    const h = Math.max(elevation, -0.575);
    elevation += 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * RAD) / 60;
  }

  let azimuth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) * DEG + 180;
  azimuth = ((azimuth % 360) + 360) % 360;
  return { azimuth, elevation, declination: decl * DEG, eqTime };
}

// Converte uma data local (ano, mês 1-12, dia) e hora decimal local para milissegundos UTC.
export function localToUtcMs(year, month, day, hours, offset = SITE.utcOffset) {
  return Date.UTC(year, month - 1, day, 0, 0, 0) + (hours - offset) * 3600000;
}

// Nascer e pôr do sol (altura aparente de -0,833°) por busca minuto a minuto com refinamento.
export function sunTimes(year, month, day) {
  const el = h => sunPosition(localToUtcMs(year, month, day, h)).elevation + 0.833;
  const find = (a, b) => {
    let fa = el(a);
    for (let i = 0; i < 60; i++) {
      const m = (a + b) / 2, fm = el(m);
      if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m;
    }
    return (a + b) / 2;
  };
  let sunrise = null, sunset = null, noon = 12, best = -99;
  let prev = el(0);
  for (let m = 5; m <= 1440; m += 5) {
    const h = m / 60, v = el(h);
    if (prev <= 0 && v > 0 && sunrise == null) sunrise = find(h - 5 / 60, h);
    if (prev > 0 && v <= 0) sunset = find(h - 5 / 60, h);
    if (v > best) { best = v; noon = h; }
    prev = v;
  }
  // refina o meio-dia solar (máxima altura) em torno do melhor ponto
  let a = noon - 0.1, b = noon + 0.1;
  for (let i = 0; i < 40; i++) {
    const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
    if (el(m1) < el(m2)) a = m1; else b = m2;
  }
  noon = (a + b) / 2; best = el(noon);
  return { sunrise, sunset, noon, maxElevation: best - 0.833 };
}

export const COMPASS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export function compassName(azimuth) {
  return COMPASS[Math.round(azimuth / 45) % 8];
}

export function formatHour(h) {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60) % 24, mm = total % 60;
  return `${hh}h${String(mm).padStart(2, '0')}`;
}
