import { requireSession } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { getSettings } from '@/lib/data';
import { deleteSale, saveSale } from '@/app/actions';
import { notFound } from 'next/navigation';
import SaleForm from '@/components/SaleForm';
import ConfirmSubmit from '@/components/ConfirmSubmit';

export const metadata = { title: 'Edit sale' };

export default async function EditSale({ params }: { params: Promise<{ id: string }> }) {
  const { profile } = await requireSession();
  const owner = profile.role === 'owner';
  const { id } = await params;
  const { data: o } = await admin().from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  const settings = await getSettings();
  return (
    <>
      <div className="hero"><div><div className="eyebrow">Edit sale</div><h1>{o.order_ref || 'Order'}</h1><p>Changing a sale recalculates its invoice using today&apos;s fee settings.</p></div>
        <form action={deleteSale}><input type="hidden" name="id" value={o.id} /><ConfirmSubmit message="Delete this sale? This cannot be undone. Its expenses stay in the Expenses list.">Delete sale</ConfirmSubmit></form></div>
      <SaleForm action={saveSale} settings={settings} isOwner={owner} mode="edit"
        init={{ id: o.id, order_date: o.order_date, order_ref: o.order_ref, product_name: o.product_name, product_url: o.product_url, woo_product_id: o.woo_product_id,
          payment_method: o.payment_method, selling_price: Number(o.selling_price), cost: o.cost_known ? Number(o.cost) : 0, delivery_charge: Number(o.delivery_charge),
          customer_name: o.customer_name, customer_phone: o.customer_phone, customer_email: o.customer_email, notes: o.notes }} />
    </>
  );
}
