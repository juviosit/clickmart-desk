import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LoginForm from '@/components/LoginForm';

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  if (!e && (await getSession())) redirect('/');
  return (
    <div className="login">
      <div className="card">
        <div className="logo"><img src="/ck-mark-96.png" alt="" width={32} height={32} />CM Desk</div>
        <h1 style={{ fontSize: 24, marginBottom: 4 }}>Sign in</h1>
        <p className="m" style={{ margin: '0 0 18px' }}>Use the email and password you were given.</p>
        <LoginForm initialError={e ? 'This account has not been given access to the desk yet.' : undefined} />
      </div>
    </div>
  );
}
