import { describe, it, expect } from 'vitest';
import { addDays, isValidDateStr, hhmmToMinutes, minutesToHHMM, slotIdToHHMM } from '../src/lib/dates.js';
import { candidateUsid, isValidUsid, toAuthEmail, normalizeMobile, isValidMobile, candidateHospitalId } from '../src/lib/usid.js';
import { computeAvgServiceSec, serviceDurationSec, waitMinutesLabel, estimateWaitSec } from '../src/lib/wait.js';
import { groupTokens, peopleAhead, slotIdOf, slotLabel } from '../src/lib/queue.js';
import { haversineKm, fmtKm } from '../src/lib/geo.js';
import { phraseFor, pickVoice } from '../src/lib/voice.js';

describe('dates', () => {
  it('adds days across month boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('validates date strings', () => {
    expect(isValidDateStr('2026-12-19')).toBe(true);
    expect(isValidDateStr('19-12-2026')).toBe(false);
  });
  it('converts HH:MM <-> minutes', () => {
    expect(hhmmToMinutes('09:30')).toBe(570);
    expect(minutesToHHMM(570)).toBe('09:30');
    expect(slotIdToHHMM('0930')).toBe('09:30');
  });
});

describe('usid helpers', () => {
  it('generates valid USIDs and Hospital IDs', () => {
    for (let i = 0; i < 50; i++) {
      expect(isValidUsid(candidateUsid())).toBe(true);
      expect(candidateHospitalId()).toMatch(/^HSP-[A-HJ-NP-Z2-9]{5}$/);
    }
  });
  it('rejects ambiguous chars (0/O, 1/I/L)', () => {
    expect(isValidUsid('UH-O0I1L9')).toBe(false);
  });
  it('mobile -> pseudo-email login', () => {
    expect(toAuthEmail('9876543210')).toBe('9876543210@phone.swasthqueue.local');
    expect(toAuthEmail('a@b.com')).toBe('a@b.com');
  });
  it('validates Indian mobiles', () => {
    expect(isValidMobile('9876543210')).toBe(true);
    expect(isValidMobile('1234567890')).toBe(false);
    expect(normalizeMobile('+91 98765 43210')).toBe('9876543210');
  });
});

describe('wait estimation', () => {
  it('uses default 300s until 3 samples', () => {
    expect(computeAvgServiceSec([100, 200]).avgSec).toBe(300);
    expect(computeAvgServiceSec([100, 200, 300]).avgSec).toBe(200);
  });
  it('clamps to 60-1800s and keeps last 10', () => {
    expect(computeAvgServiceSec(Array(15).fill(10)).avgSec).toBe(60);
    expect(computeAvgServiceSec(Array(15).fill(99999)).avgSec).toBe(1800);
  });
  it('service duration bounds', () => {
    expect(serviceDurationSec(1000, 61000)).toBe(60);
    expect(serviceDurationSec(1000, 1000)).toBeNull();
    expect(serviceDurationSec(1000, 7 * 3600 * 1000)).toBeNull();
  });
  it('rounds wait up to next 5 min', () => {
    expect(waitMinutesLabel(60)).toBe(5);
    expect(waitMinutesLabel(301)).toBe(10); // 5.02 min -> next 5-min step = 10
    expect(waitMinutesLabel(0)).toBe(0);
  });
  it('estimates people + seconds', () => {
    const r = estimateWaitSec(105, 3, true, 300);
    expect(r.people).toBe(4);
    expect(r.sec).toBe(1200);
  });
});

describe('queue helpers', () => {
  const appts = {
    a1: { tokenNo: 101, status: 'served' },
    a2: { tokenNo: 102, status: 'waiting' },
    a3: { tokenNo: 103, status: 'called' },
    a4: { tokenNo: 104, status: 'skipped' },
    a5: { tokenNo: 105, status: 'waiting' },
  };
  it('groups tokens by status sorted by number', () => {
    const g = groupTokens(appts);
    expect(g.waiting.map((w) => w.tokenNo)).toEqual([102, 105]);
    expect(g.called[0].tokenNo).toBe(103);
    expect(g.served.map((s) => s.tokenNo)).toEqual([101]);
  });
  it('people ahead: waiting lower numbers + called', () => {
    expect(peopleAhead(105, [{ tokenNo: 102 }], true)).toBe(2);
    expect(peopleAhead(101, [], false)).toBe(0);
  });
  it('slot helpers', () => {
    expect(slotIdOf('09:30')).toBe('0930');
    expect(slotLabel('0930')).toBe('09:30');
    expect(slotLabel(null)).toBe('Walk-in');
  });
});

describe('geo', () => {
  it('haversine Sangli -> Pune is roughly 200km', () => {
    const km = haversineKm(16.8524, 74.5815, 18.5236, 73.8478);
    expect(km).toBeGreaterThan(180);
    expect(km).toBeLessThan(230);
  });
  it('formats distances', () => {
    expect(fmtKm(0.4)).toBe('400 m');
    expect(fmtKm(12.34)).toBe('12.3 km');
  });
});

describe('voice', () => {
  it('phrases per language', () => {
    expect(phraseFor('en-IN', 103)).toContain('103');
    expect(phraseFor('hi-IN', 103)).toContain('103');
    expect(phraseFor('mr-IN', 103)).toContain('103');
    expect(phraseFor('xx-XX', 103)).toContain('103'); // fallback en
  });
  it('picks best installed voice with fallback', () => {
    const voices = [{ lang: 'en-IN', name: 'x' }];
    const { voice, fallback } = pickVoice('mr-IN', voices);
    expect(voice).toBe(voices[0]);
    expect(fallback).toBe(true);
    expect(pickVoice('hi-IN', [{ lang: 'hi-IN' }]).fallback).toBe(false);
  });
});
