// Token numbering: sequential per hospital per day via runTransaction.
// Tokens start at 101 each day (assumption: a friendly "101-style" number).

import { ref, runTransaction } from 'firebase/database';
import { db } from '../firebase.js';

export const FIRST_TOKEN = 101;

export async function issueTokenNumber(hospitalId, date) {
  const counterRef = ref(db, `counters/${hospitalId}/${date}/lastToken`);
  const result = await runTransaction(counterRef, (current) => {
    const n = typeof current === 'number' ? current : FIRST_TOKEN - 1;
    return n + 1;
  });
  if (!result.committed) throw new Error('token counter failed');
  return result.snapshot.val();
}

export async function releaseTokenNumber(hospitalId, date) {
  // Tokens are never reused; a decrement on cancel is allowed by rules but
  // the app intentionally does NOT decrement (documented in README).
  return true;
}
