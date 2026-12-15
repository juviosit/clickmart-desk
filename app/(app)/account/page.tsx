import { requireSession } from '@/lib/auth';
import PasswordForm from '@/components/PasswordForm';

export const metadata = { title: 'Account' };

export default async function Account() {
  const { profile } = await requireSession();
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Account</div><h1>Your password</h1><p>Signed in as {profile.email}.</p></div></div>
      <div className="card" style={{ maxWidth: 460 }}><PasswordForm /></div>
    </>
  );
}
