import "../activity-mark.css";

type Activity = "translation" | "chat" | "build" | "sync" | "done" | "failed";

/** Decorative only. The surrounding control supplies the actual status and accessible name. */
export function ActivityMark({ kind, size = 16, className = "" }: { kind: Activity; size?: number; className?: string }) {
  const width = kind === "build" || kind === "translation" ? 42 : 24;
  return <svg aria-hidden="true" focusable="false" className={`activity-mark activity-${kind} ${className}`.trim()}
    width={size * width / 24} height={size} viewBox={`0 0 ${width} 24`}
    stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {kind === "translation" && <>
      <path d="M2 12H40" opacity=".22" strokeWidth="3"/>
      <path className="activity-sweep" d="M2 12H40" pathLength="100" strokeWidth="3" strokeDasharray="32 140"/>
    </>}
    {kind === "sync" && <g className="activity-orbit">
      <path d="M3 12a9 9 0 0 1 14-7.5M21 12a9 9 0 0 1-14 7.5" strokeWidth="2.3"/>
      <circle cx="17" cy="4.5" r="2.4" stroke="none" fill="currentColor"/>
      <circle cx="7" cy="19.5" r="2.4" stroke="none" fill="currentColor"/>
    </g>}
    {(kind === "chat" || kind === "build") && <>
      {kind === "build" && <path d="M4 12H38" opacity=".32"/>}
      <g className="activity-pulse" fill="currentColor" stroke="none">
        {(kind === "build" ? [4, 21, 38] : [3, 12, 21]).map(cx =>
          <circle key={cx} cx={cx} cy="12" r={kind === "build" ? 3.25 : 2.6}/>)}
      </g>
    </>}
    {(kind === "done" || kind === "failed") && <>
      <circle cx="12" cy="12" r="9.5" opacity=".65"/>
      {kind === "done" ? <path className="activity-tick" d="m7.5 12 3 3.2 6-6.6" pathLength="1" strokeWidth="2.4"/>
        : <path d="M12 7v6m0 3v.25"/>}
    </>}
  </svg>;
}
