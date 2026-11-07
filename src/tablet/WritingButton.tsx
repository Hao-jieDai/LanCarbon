export function WritingButton({ label, move = false, onClick }: { label: string; move?: boolean; onClick(): void }) {
  return <button className="writing-action" aria-label={label} title={label} onClick={onClick}>
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d={move ? "M3 6h6l2 2h9v4M3 6v13h9m3-4h7m-3-3 3 3-3 3" : "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"}/>
    </svg>
  </button>;
}
