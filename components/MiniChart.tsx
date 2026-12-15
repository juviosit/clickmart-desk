// Small server-rendered bar chart (no chart library).
export default function MiniChart({ data, unit = '' }: { data: { label: string; value: number }[]; unit?: string }) {
  const W = 640, H = 180, pad = 22;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = (W - pad * 2) / Math.max(1, data.length);
  const every = Math.ceil(data.length / 8);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Bar chart">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b73ff" /><stop offset="1" stopColor="#6a17cf" /></linearGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={pad} x2={W - pad} y1={H - f * (H - 10)} y2={H - f * (H - 10)} stroke="#e4e4e7" strokeDasharray="3 4" />)}
      {data.map((d, i) => {
        const h = (d.value / max) * (H - 10);
        return (
          <g key={i}>
            <rect x={pad + i * bw + bw * 0.18} y={H - h} width={Math.max(2, bw * 0.64)} height={Math.max(h, d.value > 0 ? 2 : 0)} rx={3} fill="url(#g)"><title>{`${d.label}: ${Math.round(d.value).toLocaleString()}${unit}`}</title></rect>
            {i % every === 0 && <text x={pad + i * bw + bw / 2} y={H + 16} textAnchor="middle">{d.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}
