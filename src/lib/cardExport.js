// ID card export helpers: PNG (html-to-image) and PDF (jsPDF), credit-card sized.
import { toPng as htmlToPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { createRoot } from 'react-dom/client';
import React from 'react';
import IdCard from '../components/IdCard.jsx';

function renderCardOffscreen(patient, side, langLabel) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-2000px';
    host.style.top = '0';
    document.body.appendChild(host);
    const root = createRoot(host);
    root.render(React.createElement(IdCard, { patient, side, langLabel, ref: (el) => {
      // Give React one paint cycle, then capture.
      setTimeout(() => resolve({ host, root, el }), 120);
    } }));
  });
}

async function cardPng(patient, side, langLabel) {
  const { host, root, el } = await renderCardOffscreen(patient, side, langLabel);
  try {
    const dataUrl = await toPng(el, { pixelRatio: 4, backgroundColor: '#ffffff' });
    return dataUrl;
  } finally {
    root.unmount();
    host.remove();
  }
}

// downloadPng(reactRef, filename) for an already-mounted card.
export async function downloadCardPng(el, filename) {
  if (!el) return;
    const dataUrl = await htmlToPng(el, { pixelRatio: 4, backgroundColor: '#ffffff' });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
}

export async function toPng(patient, side = 'front') {
  const dataUrl = await cardPng(patient, side, 'English');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `idcard-${side}.png`;
  a.click();
}

export async function toPdf(patient, langLabel = 'English') {
  // Render both sides and place them on an A4 PDF.
  const front = await cardPng(patient, 'front', langLabel);
  const back = await cardPng(patient, 'back', langLabel);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const cardW = 85.6, cardH = 54;
  const place = (dataUrl, y) => {
    doc.setFillColor(20, 83, 45);
    doc.rect(0, 0, W, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(12);
    doc.text('SwasthQueue — Patient ID Card', 10, 6.5);
    doc.setTextColor(20, 20, 20);
    doc.addImage(dataUrl, 'PNG', (W - cardW) / 2, y, cardW, cardH);
  };
  place(front, 30);
  place(back, 100);
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text('Cut along the card border. Carry this card — it contains your USID.', (W - 120) / 2, 170);
  doc.save(`idcard-${patient.usid}.pdf`);
}

export default { toPng, toPdf, downloadCardPng };
