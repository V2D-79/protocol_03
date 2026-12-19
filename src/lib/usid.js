// Short random IDs from an unambiguous alphabet (no 0/O, 1/I/L).

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomChars(n) {
  let out = '';
  const buf = new Uint32Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
    for (let i = 0; i < n; i++) out += ALPHABET[buf[i] % ALPHABET.length];
  } else {
    for (let i = 0; i < n; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
}

// Generate a candidate USID, e.g. "UH-7K3Q9X".
export function candidateUsid() {
  return `UH-${randomChars(6)}`;
}

// Generate a candidate Hospital ID, e.g. "HSP-4F9K2".
export function candidateHospitalId() {
  return `HSP-${randomChars(5)}`;
}

export function candidatePushId() {
  return randomChars(16).toLowerCase();
}

export function isValidUsid(s) {
  return typeof s === 'string' && /^UH-[A-HJ-NP-Z2-9]{6}$/.test(s.trim().toUpperCase());
}

export function normalizeUsid(s) {
  return String(s || '').trim().toUpperCase();
}

export function isValidMobile(s) {
  return /^[6-9]\d{9}$/.test(String(s || '').trim());
}

export function normalizeMobile(s) {
  return String(s || '').replace(/\D/g, '').slice(-10);
}

// Login ID can be an email or a 10-digit mobile. Mobile becomes a pseudo-email.
export function toAuthEmail(loginId) {
  const v = String(loginId || '').trim();
  if (v.includes('@')) return v;
  const m = normalizeMobile(v);
  if (m.length === 10) return `${m}@phone.swasthqueue.local`;
  return v;
}

export function isMobileLogin(loginId) {
  const v = String(loginId || '').trim();
  return !v.includes('@') && /^[0-9]{10}$/.test(v.replace(/\D/g, ''));
}
