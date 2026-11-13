import { useEffect, useState } from "react";
import { syncTimeLabel } from "../shared/syncReceipt";
import type { DeviceSyncStatus } from "../shared/types";

export function SyncStatus() {
  const [state, setState] = useState<DeviceSyncStatus>();
  useEffect(() => {
    const api = window.notesDesktop?.deviceSync;
    if (!api) return;
    let live = true, timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try { const result = await api.action("status"); if (live && result.ok) setState(result.status); }
      finally { if (live) timer = setTimeout(() => void refresh().catch(() => {}), 2000); }
    };
    void refresh().catch(() => {});
    return () => { live = false; clearTimeout(timer); };
  }, []);
  const peers = [
    ...(state && (state.role !== "off" || state.lastSuccessAt) ? [{ label: "Computer", ...state }] : []),
    ...(state?.tablet && (state.tablet.enabled || state.tablet.lastSuccessAt) ? [{ label: "Tablet", ...state.tablet }] : [])
  ];
  return <div className="sync-status" aria-label="Device sync status">{peers.length ? peers.map(peer => <div key={peer.label}>
    <span title={peer.lastSuccessAt ? new Date(peer.lastSuccessAt).toLocaleString() : undefined}>{peers.length > 1 ? peer.label + " · " : ""}{syncTimeLabel(peer.lastSuccessAt)}</span>
    <small>{peer.busy ? "Syncing…" : peer.message.startsWith("Sync failed") ? "Sync failed" : peer.connected ? "Connected" : "Disconnected"}</small>
  </div>) : <span>Not synced yet</span>}</div>;
}
