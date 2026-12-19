import { forwardRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';

// Credit-card proportioned (85.6 x 54 mm), print-ready patient ID card.
// Front: avatar/initials, USID (large), name, age/gender, blood group, address.
// Back: relatives + a QR that encodes ONLY the USID.
const Card = forwardRef(function Card({ patient, side = 'front', langLabel = 'English' }, ref) {
  const initials = (patient.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const common = 'w-[85.6mm] h-[54mm] bg-white text-gray-900 rounded-lg border-2 border-primary shadow p-2 flex flex-col overflow-hidden';
  if (side === 'back') {
    return (
      <div ref={ref} className={common} role="img" aria-label="ID card back">
        <div className="text-[7px] font-bold text-primary border-b border-primary pb-0.5 mb-1">SwasthQueue · Patient ID Card (Back)</div>
        <div className="flex-1 flex items-center gap-2">
          <div className="flex-1 text-[8px] leading-snug">
            <p className="font-bold mb-0.5">Relatives / Emergency contacts:</p>
            {patient.relatives?.r1 && (
              <p>1. {patient.relatives.r1.name} · {patient.relatives.r1.phone}</p>
            )}
            {patient.relatives?.r2 && (
              <p>2. {patient.relatives.r2.name} · {patient.relatives.r2.phone}</p>
            )}
            {!patient.relatives?.r1 && <p>—</p>}
            <p className="mt-1 italic text-gray-600">Please carry this card. Show it at reception.</p>
          </div>
          <div className="shrink-0 bg-white p-0.5 border border-gray-300">
            <QRCodeSVG value={patient.usid} size={110} level="M" />
            <p className="text-[6px] text-center mt-0.5">Scan at reception</p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div ref={ref} className={common} role="img" aria-label="ID card front">
      <div className="flex items-center gap-1 border-b border-primary pb-0.5 mb-1">
        <svg className="w-3 h-3 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
        <span className="text-[7px] font-bold text-primary">SwasthQueue · Patient ID Card</span>
        <span className="ml-auto text-[6px] text-gray-500">{langLabel}</span>
      </div>
      <div className="flex-1 flex items-center gap-2">
        {patient.photo ? (
          <img src={patient.photo} alt="" className="w-[18mm] h-[18mm] rounded-full object-cover border-2 border-accent shrink-0" />
        ) : (
          <div className="w-[18mm] h-[18mm] rounded-full bg-primary text-white flex items-center justify-center text-lg font-bold shrink-0" aria-hidden="true">
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-black tracking-wide text-primary leading-none">{patient.usid}</p>
          <p className="text-[9px] font-bold truncate">{patient.name}</p>
          <p className="text-[8px]">{patient.age} yrs · {patient.gender} · Blood: {patient.bloodGroup}</p>
          <p className="text-[7px] text-gray-600 leading-tight line-clamp-2">{patient.address}</p>
        </div>
      </div>
    </div>
  );
});
export default Card;
