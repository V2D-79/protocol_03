// One shared helper for all date handling. All dates in the app are
// "YYYY-MM-DD" strings computed in the Asia/Kolkata timezone.

const IST_OFFSET_MIN = 330; // UTC+5:30

export function istNow() {
  const now = new Date();
  return new Date(now.getTime() + (now.getTimezoneOffset() + IST_OFFSET_MIN) * 60000);
}

export function istDateString(d = new Date()) {
  const ist = d instanceof Date && !(d._istFake) ? istNow() : istNow();
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const day = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function istTimeString(d = new Date()) {
  const ist = istNow();
  const h = String(ist.getHours()).padStart(2, '0');
  const m = String(ist.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

// Add N days to a "YYYY-MM-DD" string, staying in IST logic (pure string math).
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + n);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function isValidDateStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

export function dateIsBeforeOrEqual(a, b) {
  return String(a) <= String(b); // ISO date strings compare lexicographically
}

export function todayStr() {
  return istDateString();
}

// Convert "HH:MM" into minutes since midnight.
export function hhmmToMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
}

export function minutesToHHMM(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function istMinutesNow() {
  const ist = istNow();
  return ist.getHours() * 60 + ist.getMinutes();
}

export function slotIdToHHMM(slotId) {
  return `${slotId.slice(0, 2)}:${slotId.slice(2, 4)}`;
}

export function formatNiceDate(dateStr) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch { return dateStr; }
}
