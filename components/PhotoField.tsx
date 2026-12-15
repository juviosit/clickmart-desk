'use client';
import { useId, useState } from 'react';

const MAX = 5;
// Pick or take up to five photos. Each is shrunk in the browser and sent with the form as a hidden field.
export default function PhotoField({ name = 'receipt', label = 'Reference photos (invoice, delivery slip)', wide = true }: { name?: string; label?: string; wide?: boolean }) {
  const id = useId();
  const [imgs, setImgs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function shrink(f: File) {
    const url = URL.createObjectURL(f);
    try {
      const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, 1400 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.72);
    } finally { URL.revokeObjectURL(url); }
  }
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX - imgs.length);
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    const out: string[] = [];
    for (const f of files) { try { out.push(await shrink(f)); } catch { /* skip unreadable file */ } }
    setImgs((p) => [...p, ...out].slice(0, MAX));
    setBusy(false);
  }
  return (
    <div className={`field${wide ? ' wide' : ''}`} style={{ flex: 1 }}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="file" accept="image/*" multiple onChange={pick} disabled={imgs.length >= MAX} />
      {imgs.map((d, i) => <input key={i} type="hidden" name={name} value={d} />)}
      {busy && <div className="m" role="status">Preparing photos…</div>}
      {imgs.length > 0 && (
        <div className="thumbs">
          {imgs.map((d, i) => (
            <div className="thumb" key={i}>
              <img src={d} alt={`Photo ${i + 1}`} />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setImgs((p) => p.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
        </div>
      )}
      <div className="m" style={{ fontSize: 12, marginTop: 4 }}>Up to {MAX} photos.</div>
    </div>
  );
}
