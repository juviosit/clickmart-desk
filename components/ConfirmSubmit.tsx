'use client';
// A submit button that asks "are you sure?" first. Used for deletes.
export default function ConfirmSubmit({ message, className = 'btn danger', children }: { message: string; className?: string; children: React.ReactNode }) {
  return <button className={className} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>{children}</button>;
}
