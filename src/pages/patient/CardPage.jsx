import { useRef } from 'react';
import Layout from '../../components/Layout.jsx';
import BigButton from '../../components/BigButton.jsx';
import IdCard from '../../components/IdCard.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useRealtime } from '../../hooks/useRealtime.js';
import { downloadCardPng, toPdf } from '../../lib/cardExport.js';

// /app/card — patient ID card with PNG/PDF/print downloads.
export default function CardPage() {
  const { t } = useI18n();
  const { profile } = useAuth();
  const usid = profile?.usid;
  const { data: patient } = useRealtime(usid ? `patients/${usid}` : null);
  const frontRef = useRef(null);
  const backRef = useRef(null);

  const cardPatient = patient ? { ...patient, usid } : { usid, name: profile?.name || '' };

  return (
    <Layout
      surface="patient"
      title={`🪪 ${t('patient.idCard')}`}
      nav={[
        { to: '/app', icon: '🏠', label: t('patient.home'), end: true },
        { to: '/app/near-me', icon: '🗺️', label: t('patient.nearMe') },
        { to: '/app/book', icon: '📅', label: t('patient.book') },
        { to: '/app/appointments', icon: '🎫', label: t('patient.myAppointments') },
        { to: '/app/profile', icon: '👤', label: t('patient.profileTitle') },
      ]}
    >
      <div className="flex flex-col items-center gap-4">
        <p className="font-semibold text-gray-700">{t('patient.cardFront')}</p>
        <IdCard ref={frontRef} patient={cardPatient} side="front" langLabel={t('common.language')} />
        <p className="font-semibold text-gray-700">{t('patient.cardBack')}</p>
        <IdCard ref={backRef} patient={cardPatient} side="back" langLabel={t('common.language')} />

        <div className="flex flex-wrap justify-center gap-3 mt-2">
          <BigButton icon="⬇️" onClick={() => downloadCardPng(frontRef.current, `idcard-front.png`)} className="!text-base">
            {t('patient.downloadPng')}
          </BigButton>
          <BigButton icon="📄" onClick={() => toPdf(cardPatient, t('common.language'))} className="!text-base">
            {t('patient.downloadPdf')}
          </BigButton>
          <BigButton variant="secondary" icon="🖨️" onClick={() => window.print()} className="!text-base">
            {t('common.print')}
          </BigButton>
        </div>
      </div>
    </Layout>
  );
}
