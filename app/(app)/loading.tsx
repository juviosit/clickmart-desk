export default function Loading() {
  return (
    <div className="skel-page" aria-busy>
      <div className="skel" style={{ width: 180, height: 28 }} />
      <div className="grid g2" style={{ marginTop: 18 }}>
        <div className="skel" style={{ height: 96 }} /><div className="skel" style={{ height: 96 }} />
      </div>
      <div className="skel" style={{ height: 240, marginTop: 16 }} />
    </div>
  );
}
