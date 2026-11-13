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
  const latest = [state?.lastSuccessAt, state?.tablet?.lastSuccessAt]
    .filter((at): at is string => !!at && Number.isFinite(Date.parse(at)))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  if (!latest) return null;
  return <div className="sync-status" aria-label="Device sync status" title={new Date(latest).toLocaleString()}>
    {syncTimeLabel(latest, "Synced at")}
  </div>;
}
