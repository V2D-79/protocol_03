import { onAuthStateChanged } from 'firebase/auth';
import { ref, onValue, get } from 'firebase/database';
import { useEffect, useState } from 'react';
import { auth, db } from '../firebase.js';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let detach = null;
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (detach) { detach(); detach = null; }
      if (u) {
        const profileRef = ref(db, `users/${u.uid}`);
        detach = onValue(profileRef, (snap) => {
          setProfile(snap.val());
          setLoading(false);
        }, () => setLoading(false));
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => { unsub(); if (detach) detach(); };
  }, []);

  return { user, profile, loading };
}
