// Token PDF generation with jsPDF — large readable type, no medical details beyond
// what the patient chose to store. The patient version includes name and phone.

import { jsPDF } from 'jspdf';
import { formatNiceDate } from './dates.js';

function bigCentered(doc, text, y, size) {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(size);
  const w = doc.getTextWidth(text);
  const x = (doc.internal.pageSize.getWidth() - w) / 2;
  doc.text(text, x, y);
}

export function downloadTokenPdf(a) {
  // a: { hospitalName, hospitalAddress, patientName, patientPhone, tokenNo, date, slot, appointmentId, baseUrl }
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
  const W = doc.internal.pageSize.getWidth();

  doc.setFillColor(20, 83, 45);
  doc.rect(0, 0, W, 26, 'F');
  doc.setTextColor(255, 255, 255);
  bigCentered(doc, String(a.hospitalName || ''), 14, 18);
  bigCentered(doc, 'SwasthQueue Token', 22, 11);

  doc.setTextColor(20, 20, 20);
  let y = 42;
  bigCentered(doc, 'TOKEN NUMBER', y, 13); y += 22;
  doc.setTextColor(184, 134, 11);
  bigCentered(doc, String(a.tokenNo), y + 14, 58);
  doc.setTextColor(20, 20, 20);
  y += 40;

  const line = (label, value) => {
    if (!value) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    const lw = doc.getTextWidth(`${label}: `);
    doc.text(`${label}:`, 16, y);
    doc.setFont('helvetica', 'bold');
    doc.text(String(value), 16 + lw, y);
    y += 9;
  };

  doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text('Hospital:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(a.hospitalName || '-'), 16 + doc.getTextWidth('Hospital: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Address:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(a.hospitalAddress || '-'), 16 + doc.getTextWidth('Address: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Patient:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(a.patientName || '-'), 16 + doc.getTextWidth('Patient: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Phone:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(a.patientPhone || '-'), 16 + doc.getTextWidth('Phone: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Date:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(formatNiceDate(a.date), 16 + doc.getTextWidth('Date: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Slot:', 16, y);
  doc.setFont('helvetica', 'normal');
  doc.text(String(a.slot || '-'), 16 + doc.getTextWidth('Slot: '), y); y += 8;
  doc.setFont('helvetica', 'bold');
  doc.text('Appointment ID:', 16, y);
  doc.setFont('helvetica', 'normal');
  const idX = 16 + doc.getTextWidth('Appointment ID: ');
  doc.setFontSize(10);
  doc.text(String(a.appointmentId || '-'), idX, y);
  doc.setFontSize(13);
  y += 14;

  if (a.qrDataUrl) {
    try {
      doc.addImage(a.qrDataUrl, 'PNG', (W - 26) / 2, y, 26, 26);
      y += 30;
    } catch { /* ignore qr */ }
  }

  doc.setFont('helvetica', 'italic'); doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text('Please keep this paper. Listen for your number.', 16, y);
  doc.text('Synthetic data only — demo.', 16, y + 6);

  doc.save(`token-${a.tokenNo}.pdf`);
}
