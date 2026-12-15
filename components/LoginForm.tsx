'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/browser';

export default function LoginForm({ initialError }: { initialError?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(initialError ?? null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setMsg('Email or password is not right.');
    else { router.refresh(); router.push('/'); }
  }
  return (
    <form onSubmit={submit}>
      <div className="field"><label htmlFor="f-email">Email</label><input id="f-email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@clickmart.lk" /></div>
      <div className="field"><label htmlFor="f-password">Password</label><input id="f-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      {msg && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>{msg}</div>}
      <button className="btn" disabled={busy} style={{ width: '100%', justifyContent: 'center' }}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
