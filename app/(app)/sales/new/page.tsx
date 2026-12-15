import { requireSession } from '@/lib/auth';
import { getSettings } from '@/lib/data';
import { saveSale } from '@/app/actions';
import { today } from '@/lib/calc';
import SaleForm from '@/components/SaleForm';

export const metadata = { title: 'New sale' };

export default async function NewSale({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { profile } = await requireSession();
  const settings = await getSettings();
  const { e } = await searchParams;
  return (
    <>
      <div className="hero"><div><div className="eyebrow">New sale</div><h1>Log a sale</h1><p>The sale is also created on clickmart.lk so WordPress emails the customer. An invoice is only needed when there is no customer email.</p></div></div>
      {e && <div role="alert" className="note bad" style={{ marginBottom: 14 }}>Could not save that sale. Check the fields and try again.</div>}
      <SaleForm action={saveSale} settings={settings} isOwner={profile.role === 'owner'} mode="new"
        init={{ order_date: today(), product_name: '', payment_method: 'Cash', selling_price: 0, cost: 0, delivery_charge: settings.delivery }} />
    </>
  );
}
