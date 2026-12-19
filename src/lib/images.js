// Client-side profile-photo compression (target ≤ 20 KB) for the ID card.

export async function compressImageToDataUrl(file, maxBytes = 20 * 1024) {
  const dataUrl = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('read failed'));
    fr.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('image decode failed'));
    i.src = dataUrl;
  });

  let quality = 0.8;
  let size = 256;
  let out = dataUrl;
  for (let attempt = 0; attempt < 8; attempt++) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, size / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    out = canvas.toDataURL('image/jpeg', quality);
    if (out.length * 0.75 <= maxBytes) return out;
    quality -= 0.15;
    if (quality < 0.25) { quality = 0.7; size = Math.floor(size * 0.75); }
  }
  return out; // best effort
}
