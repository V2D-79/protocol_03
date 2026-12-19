import { onValue, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import { db } from '../firebase.js';

// Subscribe to a Realtime Database path; always detaches on unmount.
// Returns { data, loading, error }.
export function useRealtime(path, { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!enabled || !path) { setLoading(false); return undefined; }
    setLoading(true);
    const unsub = onValue(
      ref(db, path),
      (snap) => { setData(snap.val()); setLoading(false); setError(null); },
      (err) => { setError(err); setLoading(false); }
    );
    return () => unsub();
  }, [path, enabled]);

  return { data, loading, error };
}

// One-shot read helper.
export async function readOnce(path) {
  const snap = await get(ref(db, path));
  return snap.val();
}
