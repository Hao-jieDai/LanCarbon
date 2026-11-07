export interface NativeReply { id: number; ok: boolean; value?: string; error?: string }
declare global {
  interface Window {
    LanCarbonNative?: { hasWorkspace?(): boolean; setWritingFocus?(session: number): void; invoke(id: number, method: string, payload: string): void };
    lanCarbonReply?: (reply: NativeReply) => void;
    lanCarbonNetwork?: (event: { kind: "data" | "closed"; text: string }) => void;
  }
}
let sequence = 0;
const waiting = new Map<number, { resolve: (v: string) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
window.lanCarbonReply = reply => {
  const task = waiting.get(reply.id); if (!task) return;
  clearTimeout(task.timer); waiting.delete(reply.id);
  if (reply.ok) task.resolve(reply.value ?? ""); else task.reject(Error(reply.error || "Native operation failed"));
};
export function nativeCall(method: string, payload: unknown = {}): Promise<string> {
  if (!window.LanCarbonNative) return Promise.reject(Error("This feature requires the HarmonyOS app."));
  return new Promise((resolve, reject) => {
    const id = ++sequence, timer = setTimeout(() => { waiting.delete(id); reject(Error("Native operation timed out")); }, 90000);
    waiting.set(id, { resolve, reject, timer });
    try { window.LanCarbonNative!.invoke(id, method, JSON.stringify(payload)); } catch (e) { clearTimeout(timer); waiting.delete(id); reject(e); }
  });
}
