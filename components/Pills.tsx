import Link from 'next/link';

export default function Pills({ base, months, active }: { base: string; months: string[]; active: string }) {
  const label = (m: string) => new Date(m + '-01T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
  return (
    <div className="pills">
      <Link href={`${base}?p=all`} className={active === 'all' ? 'on' : ''}>All time</Link>
      {months.map((m) => <Link key={m} href={`${base}?p=${m}`} className={active === m ? 'on' : ''}>{label(m)}</Link>)}
    </div>
  );
}
export const methodClass = (m: string) => (m || '').toLowerCase().replace(/[^a-z]/g, '').replace('banktransfer', 'bank');
