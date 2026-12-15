// Small server-rendered bar chart (no chart library). Two layouts share the same data: a wide one for
// desktop and a compact one for phones, so labels stay readable and the chart never grows taller than it needs to.
type D = { label: string; value: number };

function Chart({ data, unit, W, H, pad, font, cls, id, label }: { data: D[]; unit: string; W: number; H: number; pad: number; font: number; cls: string; id: string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - pad * 2) / Math.max(1, data.length);
  const every = Math.ceil(data.length / (W > 800 ? 16 : 8));
  return (
    <svg className={`chart ${cls}`} viewBox={`0 0 ${W} ${H + font + 10}`} role="img" aria-label={label}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2563eb" /><stop offset="1" stopColor="#6a17cf" /></linearGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={pad} x2={W - pad} y1={H - f * (H - 10)} y2={H - f * (H - 10)} stroke="#e4e4e7" strokeDasharray="3 4" />)}
      {data.map((d, i) => {
        const h = (d.value / max) * (H - 10);
        return (
          <g key={i}>
            <rect x={pad + i * bw + bw * 0.18} y={H - h} width={Math.max(2, bw * 0.64)} height={Math.max(h, d.value > 0 ? 2 : 0)} rx={3} fill={`url(#${id})`}><title>{`${d.label}: ${Math.round(d.value).toLocaleString()}${unit}`}</title></rect>
            {i % every === 0 && <text x={pad + i * bw + bw / 2} y={H + font + 2} textAnchor="middle" style={{ fontSize: font }}>{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export default function MiniChart({ data, unit = '', label = 'Bar chart' }: { data: D[]; unit?: string; label?: string }) {
  return (
    <>
      <Chart data={data} unit={unit} W={1100} H={170} pad={24} font={13} cls="wide" id="gw" label={label} />
      <Chart data={data} unit={unit} W={640} H={190} pad={16} font={19} cls="compact" id="gc" label={label} />
    </>
  );
}
