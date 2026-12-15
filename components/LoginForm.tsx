'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/browser';

export default function LoginForm({ initialError }: { initialError?: string }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [msg, setMsg] = useState<string | null>(initialError ?? null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function sendCode(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) setMsg('Could not send a code to that email. Check the address, or ask the owner for access.');
    else setStep('code');
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg('That code did not work. Check it and try again.');
    else { router.refresh(); router.push('/'); }
  }

  return step === 'email' ? (
    <form onSubmit={sendCode}>
      <div className="field"><label>Email</label><input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@clickmart.lk" /></div>
      {msg && <div className="note bad" style={{ marginBottom: 14 }}>{msg}</div>}
      <button className="btn" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>{busy ? 'Sending…' : 'Email me a sign-in code'}</button>
    </form>
  ) : (
    <form onSubmit={verify}>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>We sent a code to <b style={{ color: 'var(--ink)' }}>{email}</b>.</p>
      <div className="field"><label>Code</label><input required autoFocus inputMode="numeric" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} style={{ letterSpacing: '.3em', fontSize: 18 }} /></div>
      {msg && <div className="note bad" style={{ marginBottom: 14 }}>{msg}</div>}
      <button className="btn" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>{busy ? 'Checking…' : 'Sign in'}</button>
      <button type="button" className="btn ghost" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => setStep('email')}>Use a different email</button>
    </form>
  );
}
