import { useEffect, useState } from "react";
import type { DeviceSyncStatus } from "../shared/types";

export function DeviceSync({onClose}:{onClose:()=>void}){
  const [status,setStatus]=useState<DeviceSyncStatus>(),[invite,setInvite]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const api=window.notesDesktop.deviceSync!;
  useEffect(()=>{
    let current=true;
    const poll=async()=>{const res=await api.action("status");if(current){if(res.ok)setStatus(res.status);else setError(res.error);}};
    void poll();const timer=setInterval(()=>void poll(),800);return ()=>{current=false;clearInterval(timer);};
  },[api]);
  async function act(action:"host"|"join"|"sync"|"forget"){
    setError("");setBusy(true);
    try{const res=await api.action(action,invite);if(res.ok)setStatus(res.status);else setError(res.error);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <div className="modal-backdrop"><section role="dialog" aria-label="Device sync" className="foundation-card device-sync-panel">
    <h2>Device sync</h2>
    {status?.role==="off" && <>
      <p>On your computer, create an invitation. On the second device, paste it below. Both apps must be open on the same reachable local network.</p>
      <button disabled={busy} onClick={()=>void act("host")}>Create invitation</button>
      <label>Invitation from the computer<input value={invite} onChange={e=>setInvite(e.target.value)} placeholder="LC1:…" autoComplete="off" spellCheck={false}/></label>
      <button disabled={!invite.trim()||busy} onClick={()=>void act("join")}>Pair with computer</button>
    </>}
    {status&&status.role!=="off" && <>
      <p><strong>{status.connected?"Connected":"Waiting for the other device…"}</strong></p>
      {status.role==="host"&&!status.connected && <><p>Copy the invitation for the computer’s Wi-Fi or Ethernet address to your second device. Keep it private.</p>
        {status.invites.map(code=><label key={code}>{code.split(":")[1]}<input aria-label={"Invitation for "+code.split(":")[1]} readOnly value={code} onFocus={e=>e.target.select()}/></label>)}</>}
      <p>Sync personal Notes, Books, Library files, attachments and reading annotations. When both copies of a Note changed, a conflict copy preserves the other text.</p>
      <button disabled={!status.connected||status.busy||busy} onClick={()=>void act("sync")}>Sync now</button>
      <button disabled={status.busy||busy} onClick={()=>void act("forget")}>Forget pairing</button>
    </>}
    {status?.message&&<p role="status">{status.message}</p>}{error&&<p role="alert">{error}</p>}
    <footer><button onClick={onClose}>Close</button></footer>
  </section></div>;
}
