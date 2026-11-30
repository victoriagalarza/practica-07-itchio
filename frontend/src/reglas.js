// Copia en JavaScript de las reglas de geo.php (para el modo demo sin servidor).
// Debe mantenerse idéntica a geo_idoneidad() y geo_decisiones() del backend.
const cl = (x) => Math.max(0, Math.min(1, x));
export const TEMP_OPTIMA = 20;

export function idoneidad(c, s, occ, tOpt = TEMP_OPTIMA) {
  const p = [[0.35, 1 - cl(Math.abs(c.temp_media - tOpt) / 15)], [0.30, cl(c.precip_anual / 800)]];
  if (s && s.ph != null) p.push([0.15, 1 - cl(Math.abs(s.ph - 6.5) / 2)]);
  if (occ != null) p.push([0.20, occ > 0 ? 1 : 0.2]);
  const w = p.reduce((a, x) => a + x[0], 0);
  return Math.round(1000 * p.reduce((a, x) => a + x[0] * x[1], 0) / w) / 10;
}

export function decisiones(c, s, occ) {
  const d = [], add = (nivel, alerta, recomendacion) => d.push({ nivel, alerta, recomendacion });
  if (c.precip_anual < 400) add('critico', `Precipitación baja (${c.precip_anual} mm/año)`, 'Riego suplementario obligatorio.');
  if (c.temp_media > 35) add('critico', `Temperatura media ${c.temp_media} °C`, 'Estrés térmico severo: considerar variedad resistente.');
  if (occ === 0) add('peligro', 'Especie no reportada en esta región (GBIF, 200 km)', 'Alto riesgo: no hay evidencia de adaptación local.');
  if (s && s.ph != null && s.ph < 5.5) add('peligro', `Suelo ácido (pH ${s.ph})`, 'Encalar antes de sembrar.');
  if (c.radiacion > 25) add('aviso', `Radiación alta (${c.radiacion} MJ/m²/día)`, 'Considerar sombra parcial.');
  return d;
}

/** Distancia en km entre dos coordenadas (haversine). */
export function distKm(a, b, c, d) {
  const r = (x) => x * Math.PI / 180, R = 6371;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Lugar demo más cercano a (lat,lon), con idoneidad y decisiones calculadas. */
export function analisisDemo(demo, lat, lon) {
  let mejor = null, dm = Infinity;
  for (const l of demo.lugares) { const k = distKm(lat, lon, l.lat, l.lon); if (k < dm) { dm = k; mejor = l; } }
  return { lat: mejor.lat, lon: mejor.lon, especie: demo.especie, lugar: mejor.lugar, clima: mejor.clima, suelo: mejor.suelo,
    ocurrencias: mejor.ocurrencias, idoneidad: mejor.idoneidad ?? idoneidad(mejor.clima, mejor.suelo, mejor.ocurrencias),
    decisiones: mejor.decisiones ?? decisiones(mejor.clima, mejor.suelo, mejor.ocurrencias), demo: true, distancia_km: Math.round(dm) };
}
