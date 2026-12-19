import { useState } from 'react';
import { update, serverTimestamp } from 'firebase/database';
import { ref as dbRef } from 'firebase/database';
import { db } from '../../firebase.js';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';

// Staff profile: edit staff name and login contact; link to hospital settings.
export default function StaffProfile() {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.name || '');
  const [loginId, setLoginId] = useState(profile?.loginId || '');
  const [savedMsg, setSavedMsg] = useState(false);

  const save = async () => {
    if (!user) return;
    await update(dbRef(db, `users/${user.uid}`), {
      name: name.trim(),
      loginId: loginId.includes('@') ? loginId.trim() : String(loginId).replace(/\D/g, '').slice(-10),
      updatedAt: serverTimestamp(),
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const inputCls = 'w-full px-3 py-3 min-h-tap border-2 border-gray-300 rounded-lg text-base';

  return (
    <Layout
      surface="staff"
      title={`👤 ${t('staff.staffProfile')}`}
      nav={[
        { to: '/staff', icon: '🏠', label: t('staff.home'), end: true },
        { to: '/staff/appointments', icon: '📅', label: t('staff.appointments') },
        { to: '/staff/new', icon: '➕', label: t('staff.newAppointment') },
        { to: '/staff/queue', icon: '📣', label: t('staff.queueControl') },
        { to: '/staff/hospital', icon: '🏥', label: t('staff.hospitalSettings') },
        { to: '/staff/profile', icon: '👤', label: t('staff.staffProfile') },
      ]}
    >
      <div className="bg-white rounded-2xl shadow p-6 max-w-xl space-y-4">
        <div>
          <label htmlFor="sp-name" className="font-semibold block mb-1">{t('staff.staffName')}</label>
          <input id="sp-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="sp-login" className="font-semibold block mb-1">{t('staff.contact')}</label>
          <input id="sp-login" className={inputCls} value={loginId} onChange={(e) => setLoginId(e.target.value)} />
          <p className="text-sm text-gray-500 mt-1">{t('auth.loginId')}</p>
        </div>
        {profile?.hospitalId && (
          <p className="font-mono font-bold text-accent">{t('staff.hospitalId')}: {profile.hospitalId}</p>
        )}
        {savedMsg && <p className="text-green-800 font-bold" role="status">✅ {t('common.saved')}</p>}
        <BigButton icon="💾" onClick={save}>{t('common.saveBtn')}</BigButton>
      </div>
    </Layout>
  );
}
