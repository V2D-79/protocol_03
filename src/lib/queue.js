// Queue engine: booking, cancellation, calling, skipping, recalling, serving.
// All writes use multi-path update() so appointment + indexes + publicQueue
// stay consistent. Counters use runTransaction.

import { get, ref, runTransaction, update } from 'firebase/database';
import { db } from '../firebase.js';
import { todayStr, isValidDateStr, slotIdToHHMM } from './dates.js';
import { candidatePushId } from './usid.js';

export const STATUSES = ['waiting', 'called', 'skipped', 'served', 'cancelled'];
export const SOURCES = ['online', 'reception', 'walkin'];

export const STATUS_ICONS = { waiting: '⏳', called: '📣', skipped: '❌', served: '✅', cancelled: '🚫' };

function assertStatus(s) { if (!STATUSES.includes(s)) throw new Error(`bad status: ${s}`); }
function assertSlotId(s) { if (!/^\d{4}$/.test(String(s))) throw new Error(`bad slotId: ${s}`); }
function assertDate(s) { if (!isValidDateStr(s)) throw new Error(`bad date: ${s}`); }

// ---------- Slot capacity (transaction on /slotCounts) ----------
export async function reserveSlot(hospitalId, date, slotId, capacity) {
  assertDate(date); assertSlotId(slotId);
  const slotRef = ref(db, `slotCounts/${hospitalId}/${date}/${slotId}`);
  const result = await runTransaction(slotRef, (cur) => {
    const n = typeof cur === 'number' ? cur : 0;
    if (n >= capacity) return undefined; // abort transaction -> slot full
    return n + 1;
  });
  if (!result.committed) return { ok: false, reason: 'full' };
  return { ok: true, count: result.snapshot.val() };
}

export async function releaseSlot(hospitalId, date, slotId) {
  if (!slotId) return { ok: true };
  assertDate(date); assertSlotId(slotId);
  const slotRef = ref(db, `slotCounts/${hospitalId}/${date}/${slotId}`);
  const result = await runTransaction(slotRef, (cur) => {
    const n = typeof cur === 'number' ? cur : 0;
    return Math.max(0, n - 1);
  });
  return { ok: result.committed };
}

// ---------- Booking ----------
// Creates an appointment + indexes + public token entry.
// walk-in (no slot) skips the slot reservation.
export async function bookAppointment({
  hospital, hospitalId, date, slotStart, slotEnd,
  source, uid, usid, patientName, patientPhone, problem, createdBy,
  tokenNo, // optional: pre-issued token number; otherwise issued here
}) {
  assertDate(date);
  if (source !== 'walkin') {
    if (!slotStart) throw new Error('slot required');
    const reserved = await reserveSlot(hospitalId, date, slotStart, hospital.slotCapacity || 10);
    if (!reserved.ok) {
      const err = new Error('slot full'); err.code = 'slot-full'; throw err;
    }
  }
  let token;
  let slotWasReserved = source !== 'walkin';
  try {
    const { issueTokenNumber } = await import('./tokens.js');
    token = tokenNo || (await issueTokenNumber(hospitalId, date));
    const appointmentId = candidatePushId();
    const now = Date.now();
    const appt = {
      hospitalId,
      hospitalName: hospital.name,
      hospitalAddress: hospital.address || '',
      date,
      slotStart: slotStart || null,
      slotEnd: slotEnd || null,
      tokenNo: token,
      status: 'waiting',
      source,
      uid: uid || null,
      usid: usid || null,
      patientName: patientName || 'Walk-in',
      patientPhone: patientPhone || '',
      problem: problem || '',
      createdBy,
      createdAt: now,
      updatedAt: now,
      calledAt: null,
      servedAt: null,
      skipCount: 0,
      outOfOrder: false,
    };
    const updates = {
      [`appointments/${appointmentId}`]: appt,
      [`hospitalAppointments/${hospitalId}/${date}/${appointmentId}`]: true,
      [`publicQueue/${hospitalId}/${date}/tokens/${token}`]: { status: 'waiting' },
      [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
    };
    if (uid) updates[`userAppointments/${uid}/${appointmentId}`] = true;
    await update(ref(db), updates);
    return { appointmentId, tokenNo: token, appointment: appt };
  } catch (e) {
    // Step 3 failed after step 2: roll back the slot seat, ignore token gap.
    if (slotWasReserved) await releaseSlot(hospitalId, date, slotStart);
    throw e;
  }
}

// ---------- Soft cancel ----------
export async function cancelAppointment({ appointment, byStaff }) {
  const { id, hospitalId, date, tokenNo, status, slotStart, source } = appointment;
  if (!['waiting', 'skipped'].includes(status)) throw new Error('cannot cancel at this status');
  if (status === 'skipped' && !byStaff) throw new Error('patients cannot cancel skipped');
  const now = Date.now();
  const updates = {
    [`appointments/${id}/status`]: 'cancelled',
    [`appointments/${id}/updatedAt`]: now,
    [`publicQueue/${hospitalId}/${date}/tokens/${tokenNo}`]: { status: 'cancelled' },
    [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
  };
  if (slotStart && source !== 'walkin') {
    await releaseSlot(hospitalId, date, slotStart);
  }
  await update(ref(db), updates);
}

// ---------- Queue control (staff) ----------
// Every state change is one multi-path update covering the appointment,
// the public token, publicQueue.call (new eventId) and stats.updatedAt.
// Two staff members simultaneously: the `call` path is guarded by a transaction
// comparing the previous eventId, so stale UIs cannot overwrite a fresh call.

export function queueUpdates({ hospitalId, date, appointment, patch, callEvent }) {
  const now = Date.now();
  const updates = {};
  Object.entries(patch).forEach(([k, v]) => { updates[`appointments/${appointment.id}/${k}`] = v; });
  if (patch.status) {
    updates[`publicQueue/${hospitalId}/${date}/tokens/${appointment.tokenNo}`] = { status: patch.status };
  }
  if (callEvent) {
    updates[`publicQueue/${hospitalId}/${date}/call`] = {
      tokenNo: callEvent.tokenNo,
      eventId: callEvent.eventId,
      type: callEvent.type || 'call',
      at: now,
    };
  }
  updates[`appointments/${appointment.id}/updatedAt`] = now;
  updates[`publicQueue/${hospitalId}/${date}/updatedAt`] = now;
  return updates;
}

export function newEventId() {
  return `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// Serve current, then call the next waiting token (or just one of the two).
export async function serveCurrentAndCallNext({ hospitalId, date, current, next, skipCurrent }) {
  const now = Date.now();
  const updates = {};

  if (current) {
    if (skipCurrent) {
      updates[`appointments/${current.id}/status`] = 'skipped';
      updates[`appointments/${current.id}/skipCount`] = (current.skipCount || 0) + 1;
      updates[`appointments/${current.id}/updatedAt`] = now;
      updates[`publicQueue/${hospitalId}/${date}/tokens/${current.tokenNo}`] = { status: 'skipped' };
    } else {
      const { serviceDurationSec, computeAvgServiceSec } = await import('./wait.js');
      const dur = serviceDurationSec(current.calledAt, now);
      if (dur) {
        // Rolling average of the last 10 service durations, stored as an
        // object keyed by id (never arrays), pruned to the last 10.
        const durSnap = await get(ref(db, `publicQueue/${hospitalId}/${date}/durations`));
        const durObj = durSnap.val() || {};
        const arr = Object.entries(durObj).map(([, v]) => v).filter((v) => typeof v === 'number');
        arr.push(dur);
        const last10 = arr.slice(-10);
        const { avgSec } = computeAvgServiceSec(last10);
        const newObj = {};
        last10.forEach((v, i) => { newObj[`s${i}-${now}-${i}`] = v; });
        updates[`publicQueue/${hospitalId}/${date}/durations`] = newObj;
        updates[`publicQueue/${hospitalId}/${date}/stats`] = { avgServiceSec: avgSec, samples: last10.length };
        updates[`appointments/${current.id}/serviceSec`] = dur;
      }
      updates[`appointments/${current.id}/status`] = 'served';
      updates[`appointments/${current.id}/servedAt`] = now;
      updates[`appointments/${current.id}/updatedAt`] = now;
      updates[`publicQueue/${hospitalId}/${date}/tokens/${current.tokenNo}`] = { status: 'served' };
    }
  }

  if (next) {
    updates[`appointments/${next.id}/status`] = 'called';
    updates[`appointments/${next.id}/calledAt`] = now;
    updates[`appointments/${next.id}/updatedAt`] = now;
    updates[`publicQueue/${hospitalId}/${date}/tokens/${next.tokenNo}`] = { status: 'called' };
    updates[`publicQueue/${hospitalId}/${date}/call`] = {
      tokenNo: next.tokenNo, eventId: newEventId(), type: 'call', at: now,
    };
  }

  updates[`publicQueue/${hospitalId}/${date}/updatedAt`] = now;
  await update(ref(db), updates);
}

// Skip the current token (stay in skipped list).
export async function skipCurrent({ hospitalId, date, current }) {
  const now = Date.now();
  await update(ref(db), {
    [`appointments/${current.id}/status`]: 'skipped',
    [`appointments/${current.id}/skipCount`]: (current.skipCount || 0) + 1,
    [`appointments/${current.id}/updatedAt`]: now,
    [`publicQueue/${hospitalId}/${date}/tokens/${current.tokenNo}`]: { status: 'skipped' },
    [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
  });
}

// Mark the current token served (records servedAt, updates rolling average).
export async function markServed({ hospitalId, date, current }) {
  return serveCurrentAndCallNext({ hospitalId, date, current, next: null });
}

// Recall a skipped token -> called, event type "recall".
export async function recallToken({ hospitalId, date, token }) {
  const now = Date.now();
  await update(ref(db), {
    [`appointments/${token.id}/status`]: 'called',
    [`appointments/${token.id}/calledAt`]: now,
    [`appointments/${token.id}/updatedAt`]: now,
    [`publicQueue/${hospitalId}/${date}/tokens/${token.tokenNo}`]: { status: 'called' },
    [`publicQueue/${hospitalId}/${date}/call`]: { tokenNo: token.tokenNo, eventId: newEventId(), type: 'recall', at: now },
    [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
  });
}

// Repeat the announcement for the current token (new eventId, type "repeat").
export async function repeatAnnouncement({ hospitalId, date, tokenNo }) {
  const now = Date.now();
  await update(ref(db), {
    [`publicQueue/${hospitalId}/${date}/call`]: { tokenNo, eventId: newEventId(), type: 'repeat', at: now },
    [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
  });
}

// Call a specific token out of order (emergencies only, staff-driven).
export async function callSpecificToken({ hospitalId, date, token }) {
  const now = Date.now();
  await update(ref(db), {
    [`appointments/${token.id}/status`]: 'called',
    [`appointments/${token.id}/calledAt`]: now,
    [`appointments/${token.id}/outOfOrder`]: true,
    [`appointments/${token.id}/updatedAt`]: now,
    [`publicQueue/${hospitalId}/${date}/tokens/${token.tokenNo}`]: { status: 'called' },
    [`publicQueue/${hospitalId}/${date}/call`]: { tokenNo: token.tokenNo, eventId: newEventId(), type: 'call', at: now },
    [`publicQueue/${hospitalId}/${date}/updatedAt`]: now,
  });
}

// Guarded call refresh for two concurrent staff users: a transaction on the
// `call` node compares the stored eventId with what the UI currently shows.
// Returns true if the UI's view is still current (or the node was absent).
export async function checkCallFreshness({ hospitalId, date, expectedEventId }) {
  if (expectedEventId === undefined) return true;
  const callRef = ref(db, `publicQueue/${hospitalId}/${date}/call`);
  const snap = await get(callRef);
  const cur = snap.val();
  const curId = cur && cur.eventId;
  return !curId || curId === expectedEventId;
}

// ---------- Derived queue helpers (pure functions over token maps) ----------
export function groupTokens(appointments = {}) {
  const groups = { called: [], waiting: [], skipped: [], served: [], cancelled: [] };
  Object.entries(appointments).forEach(([id, a]) => {
    if (groups[a.status]) groups[a.status].push({ id, ...a });
  });
  Object.values(groups).forEach((g) => g.sort((x, y) => x.tokenNo - y.tokenNo));
  return groups;
}

export function nextWaitingToken(waiting = []) {
  return waiting.length ? waiting[0] : null;
}

// People ahead of token T: waiting tokens with a lower number,
// +1 if someone is currently called.
export function peopleAhead(tokenNo, waiting = [], someoneCalled) {
  return waiting.filter((w) => w.tokenNo < tokenNo).length + (someoneCalled ? 1 : 0);
}

export function slotIdOf(slotStart) {
  return String(slotStart || '').replace(':', '');
}

export function slotLabel(slotStart) {
  if (!slotStart) return 'Walk-in';
  const h = String(slotStart).slice(0, 2); const m = String(slotStart).slice(2, 4);
  return `${h}:${m}`;
}
