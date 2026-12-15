'use client';
import { useState } from 'react';

// Takes a photo (or picks a file), shrinks it in the browser, and keeps it in a hidden field.
export default function ReceiptField() {
  const [data, setData] = useState('');
  const [busy, setBusy] = useState(false);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      const url = URL.createObjectURL(f);
      const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const max = 1400; const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      setData(c.toDataURL('image/jpeg', 0.72));
    } catch { setData(''); }
    setBusy(false);
  }
  return (
    <div className="field" style={{ flex: 1 }}>
      <label>Photo of invoice / delivery slip</label>
      <input type="file" accept="image/*" capture="environment" onChange={pick} />
      <input type="hidden" name="receipt" value={data} />
      {busy && <div className="m">Preparing photo…</div>}
      {data && <img src={data} alt="Preview" style={{ marginTop: 8, maxHeight: 120, borderRadius: 10, border: '1px solid var(--line, #ddd)' }} />}
    </div>
  );
}
