// Geographic helpers (Haversine distance, bounding box) — pure functions.

export const DEFAULT_CENTER = { lat: 16.8524, lng: 74.5815 }; // Sangli, Maharashtra
export const DEFAULT_ZOOM = 12;

const R_KM = 6371;
function toRad(x) { return (x * Math.PI) / 180; }

export function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(a));
}

export function sortHospitalsByDistance(hospitals, { lat, lng }) {
  const list = Object.entries(hospitals || {}).map(([id, h]) => ({
    id,
    ...h,
    distanceKm: (lat != null && lng != null && h.lat != null && h.lng != null)
      ? haversineKm(lat, lng, h.lat, h.lng)
      : null,
  }));
  list.sort((a, b) => {
    if (a.distanceKm == null && b.distanceKm == null) return String(a.name).localeCompare(String(b.name));
    if (a.distanceKm == null) return 1;
    if (b.distanceKm == null) return -1;
    return a.distanceKm - b.distanceKm;
  });
  return list;
}

export function getUserLocation() {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({ ok: false, reason: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => resolve({ ok: false, reason: err.code === 1 ? 'denied' : 'error' }),
      { timeout: 10000, maximumAge: 60000 }
    );
  });
}

export function fmtKm(km) {
  if (km == null) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

// OSM Nominatim address search (rate-limited, best-effort).
export async function nominatimSearch(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=in&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error('search failed');
  const data = await res.json();
  return data.map((r) => ({ lat: parseFloat(r.lat), lng: parseFloat(r.lon), label: r.display_name }));
}
