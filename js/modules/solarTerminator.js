/**
 * Lightweight pure-JS Solar Terminator (Day/Night twilight boundary) generator.
 * Returns a GeoJSON Polygon representing the night side of Earth at `date`.
 */
export function buildSolarTerminatorGeoJSON(date = new Date()) {
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const jd = date.getTime() / 86400000 + 2440587.5;
  const d = jd - 2451545.0;

  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * Math.sin(g * rad) + 0.02 * Math.sin(2 * g * rad)) % 360;
  const e = 23.439 - 0.00000036 * d;

  const ra = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg;
  const dec = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;

  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const subSolarLon = ((ra - gmst * 15) % 360 + 540) % 360 - 180;
  const decRad = dec * rad;

  const coords = [];
  for (let lon = -180; lon <= 180; lon += 4) {
    const ha = (lon - subSolarLon) * rad;
    const lat =
      Math.abs(dec) < 0.01
        ? 0
        : Math.atan(-Math.cos(ha) / Math.tan(decRad)) * deg;
    coords.push([lon, Math.max(-85, Math.min(85, lat))]);
  }

  const nightPoleLat = dec >= 0 ? -85 : 85;
  coords.push([180, nightPoleLat]);
  coords.push([-180, nightPoleLat]);
  coords.push(coords[0]);

  return {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [coords],
    },
    properties: {
      timestamp: date.toISOString(),
    },
  };
}
