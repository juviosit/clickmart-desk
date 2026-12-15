'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/browser';

export default function PasswordForm() {
  const [p1, setP1] = useState(''); const [p2, setP2] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    if (p1 !== p2) return setMsg({ ok: false, t: 'Passwords do not match.' });
    setBusy(true);
    const { error } = await supabaseBrowser().auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) setMsg({ ok: false, t: error.message }); else { setMsg({ ok: true, t: 'Password updated.' }); setP1(''); setP2(''); }
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="f-new-password-characters">New password (10+ characters)</label><input id="f-new-password-characters" type="password" minLength={10} required value={p1} onChange={(e) => setP1(e.target.value)} /></div>
      <div className="field"><label htmlFor="f-repeat-new-password">Repeat new password</label><input id="f-repeat-new-password" type="password" minLength={10} required value={p2} onChange={(e) => setP2(e.target.value)} /></div>
      {msg && <div role={msg.ok ? 'status' : 'alert'} className={`note ${msg.ok ? 'ok' : 'bad'}`} style={{ marginBottom: 14 }}>{msg.t}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
    </form>
  );
}
