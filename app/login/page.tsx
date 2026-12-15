import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LoginForm from '@/components/LoginForm';

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  if (!e && (await getSession())) redirect('/');
  return (
    <div className="login">
      <div className="card">
        <div className="brand" style={{ padding: 0, marginBottom: 22 }}>
          <img src="https://clickmart.lk/wp-content/uploads/2024/10/clickmart-blue-logo1.png" alt="ClickMart" />
          <span className="tag">DESK</span>
        </div>
        <div className="eyebrow">Finance desk</div>
        <h1 style={{ fontSize: 28, marginBottom: 18 }}>Sign in</h1>
        <LoginForm initialError={e ? 'This account has not been given access to the desk yet.' : undefined} />
      </div>
    </div>
  );
}
