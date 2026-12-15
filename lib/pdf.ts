import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { fmt } from './calc';

const INK = rgb(0.06, 0.063, 0.133), BRAND = rgb(0.098, 0.078, 0.478), MUTED = rgb(0.42, 0.435, 0.54), LINE = rgb(0.89, 0.9, 0.94), PANEL = rgb(0.957, 0.961, 0.98);
const clean = (s: unknown) => String(s ?? '').replace(/[^\x20-\x7E]/g, '?');

export async function buildPayoutPdf(snap: any): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo: any = null;
  try {
    const r = await fetch('https://clickmart.lk/wp-content/uploads/2024/10/clickmart-blue-logo1.png');
    if (r.ok) logo = await pdf.embedPng(new Uint8Array(await r.arrayBuffer()));
  } catch {}
  const W = 595, H = 842, M = 48;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const text = (t: string, x: number, size = 10, f: PDFFont = font, color = INK) => page.drawText(clean(t), { x, y, size, font: f, color });
  const right = (t: string, xr: number, size = 10, f: PDFFont = font, color = INK) => {
    const s = clean(t); page.drawText(s, { x: xr - f.widthOfTextAtSize(s, size), y, size, font: f, color });
  };
  const ensure = (need: number) => { if (y - need < M) { page = pdf.addPage([W, H]); y = H - M; } };
  const rule = () => { page.drawLine({ start: { x: M, y: y + 4 }, end: { x: W - M, y: y + 4 }, thickness: 0.5, color: LINE }); };

  if (logo) { const h = 22; page.drawImage(logo, { x: M, y: y - h + 6, width: (logo.width / logo.height) * h, height: h }); }
  else text('CLICKMART', M, 16, bold, BRAND);
  right('PAYOUT STATEMENT', W - M, 11, bold, BRAND);
  y -= 34;
  text(`Prepared for ${snap.partnerName}`, M, 16, bold); y -= 18;
  text(`Period: ${snap.from} to ${snap.to}`, M, 10, font, MUTED); y -= 14;
  text(`Generated: ${new Date().toISOString().slice(0, 10)}`, M, 10, font, MUTED); y -= 26;

  const t = snap.totals;
  const sumRows: [string, string, boolean?][] = [
    [`Orders in period`, String(t.orderCount)],
    ['Revenue (selling price minus supplier cost)', fmt(t.revenue)],
    ['Less: expenses', `- ${fmt(t.expensesTotal)}`],
    ...(t.capital != null ? ([['Net after expenses', fmt(t.pool)], [`Less: company capital (${snap.capitalPct}%)`, `- ${fmt(t.capital)}`], ['Amount to split', fmt(t.distributable)]] as [string, string][]) : ([['Amount to split', fmt(t.pool)]] as [string, string][])),
    [`${snap.partnerName}'s share (${snap.sharePct}%)`, fmt(t.partnerShare)],
    [`Plus: reimbursement of expenses paid by ${snap.partnerName}`, fmt(t.partnerPaid)],
  ];
  const boxH = sumRows.length * 20 + 56;
  page.drawRectangle({ x: M, y: y - boxH + 14, width: W - 2 * M, height: boxH, color: PANEL });
  y -= 6;
  for (const [a, b] of sumRows) { text(a, M + 14, 10); right(b, W - M - 14, 10); y -= 20; }
  y -= 4;
  page.drawLine({ start: { x: M + 14, y: y + 14 }, end: { x: W - M - 14, y: y + 14 }, thickness: 0.7, color: LINE });
  text('TOTAL PAYABLE (LKR)', M + 14, 11, bold, BRAND); right(fmt(t.partnerTotal), W - M - 14, 16, bold, BRAND);
  y -= 46;

  const table = (title: string, head: string[], widths: number[], rows: string[][], rightCols: number[]) => {
    ensure(60); text(title, M, 12, bold); y -= 18;
    const draw = (cells: string[], f: PDFFont, color = INK) => {
      let x = M;
      cells.forEach((c, i) => {
        const w = widths[i]; let s = clean(c);
        while (s.length > 3 && f.widthOfTextAtSize(s, 9) > w - 8) s = s.slice(0, -2);
        if (rightCols.includes(i)) right(s, x + w - 4, 9, f, color); else text(s, x, 9, f, color);
        x += w;
      });
    };
    draw(head, bold, MUTED); y -= 6; rule(); y -= 10;
    for (const r of rows) { ensure(20); draw(r, font); y -= 6; rule(); y -= 10; }
    y -= 14;
  };

  const ex: any[] = snap.expenses || [];
  if (ex.length) {
    const label: Record<string, string> = { company: 'Company', owner: 'Owner', partner: snap.partnerName };
    table('Expenses', ['Date', 'Description', 'Paid by', 'Total'], [70, 250, 90, 85],
      ex.map((e) => [e.date, e.description + (e.quantity > 1 ? ` (${fmt(e.amount)} x ${e.quantity})` : ''), label[e.paid_by] || e.paid_by, fmt(e.total)]), [3]);
  }
  if (snap.lines && (snap.orders || []).length) {
    table('Orders', ['Date', 'Ref', 'Product', 'Revenue'], [64, 56, 285, 90],
      snap.orders.map((o: any) => [o.date, o.ref || '', o.product, fmt(o.revenue)]), [3]);
  }
  ensure(40);
  text('Revenue = selling price minus supplier cost. Payment-gateway charges and the delivery and packing fee', M, 8, font, MUTED); y -= 11;
  text('collected from customers are passed through and are not counted as revenue.', M, 8, font, MUTED);
  return pdf.save();
}
