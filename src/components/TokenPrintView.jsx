import { QRCodeSVG } from 'qrcode.react';
import { formatNiceDate } from '../lib/dates.js';
import { useI18n } from '../i18n/index.jsx';

// Paper token print view for 80mm thermal printers and A5/A4.
// Content: hospital, date, slot/walk-in, HUGE token number, people ahead,
// approx wait, tiny QR to /t/..., and the "keep this paper" note.
// No medical info; patient first name only (optional).
export default function TokenPrintView({ appointment, peopleAhead, waitMin, qrLink }) {
  const { lang } = useI18n();
  const notes = {
    en: 'Please keep this paper. Listen for your number.',
    hi: 'यह कागज़ अपने पास रखें। अपना नंबर सुनें।',
    mr: 'हा कागद स्वतःजवळ ठेवा. आपला क्रमांक ऐका.',
  }[lang] || 'Please keep this paper. Listen for your number.';
  const tokenLabel = { en: 'TOKEN NUMBER', hi: 'टोकन नंबर', mr: 'टोकन क्रमांक' }[lang] || 'TOKEN NUMBER';
  const aheadLabel = { en: 'People ahead', hi: 'आपसे पहले', mr: 'तुमच्याआधी' }[lang] || 'People ahead';
  const waitLabel = { en: 'Approx. wait', hi: 'अनुमानित इंतज़ार', mr: 'अंदाजे थांबा' }[lang] || 'Approx. wait';

  const firstName = appointment.patientName
    ? String(appointment.patientName).split(/\s+/)[0]
    : '';

  return (
    <div className="print-area thermal-token bg-white text-black mx-auto p-3 font-sans" style={{ width: '72mm', maxWidth: '100%' }}>
      <p className="text-center font-bold text-sm leading-tight">{appointment.hospitalName}</p>
      <p className="text-center text-xs">{formatNiceDate(appointment.date)}</p>
      <p className="text-center text-xs">
        {appointment.slotStart ? `Slot ${appointment.slotStart.slice(0, 2)}:${appointment.slotStart.slice(2, 4)}` : 'Walk-in'}
      </p>
      {firstName && <p className="text-center text-xs">{firstName}</p>}
      <hr className="my-2 border-black" />
      <p className="text-center text-sm font-bold tracking-widest">{tokenLabel}</p>
      <p
        className="text-center font-black leading-none"
        style={{ fontSize: '96pt', letterSpacing: '2px' }}
      >
        {appointment.tokenNo}
      </p>
      <hr className="my-2 border-black" />
      <p className="text-xs font-semibold">{aheadLabel}: {peopleAhead}</p>
      <p className="text-xs font-semibold">{waitLabel}: ~{waitMin} min</p>
      {qrLink && (
        <div className="text-center mt-1">
          <QRCodeSVG value={qrLink} size={72} level="M" />
        </div>
      )}
      <p className="text-[10px] text-center mt-1 leading-tight">{notes}</p>
    </div>
  );
}
