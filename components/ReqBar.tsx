'use client';
// Bar above the expenses list for the owner: tick missing-reference rows, then ask for them in one go.
export default function ReqBar({ n, who }: { n: number; who: string }) {
  const boxes = () => Array.from(document.querySelectorAll<HTMLInputElement>('input[name="ids"][form="reqform"]'));
  return (
    <div className="reqbar" role="region" aria-label="Expenses without a reference">
      <div><b>{n} expense{n === 1 ? '' : 's'} without a note or photo.</b> <span className="m">Tick the ones to chase, then ask {who} for references.</span></div>
      <div className="reqbtns">
        <button type="button" className="btn ghost sm" onClick={() => { const b = boxes(); const all = b.every((x) => x.checked); b.forEach((x) => (x.checked = !all)); }}>Select all</button>
        <button form="reqform" className="btn sm" onClick={(e) => { if (!boxes().some((x) => x.checked)) { e.preventDefault(); alert('Tick at least one expense first.'); } }}>Ask {who} for references</button>
      </div>
    </div>
  );
}
