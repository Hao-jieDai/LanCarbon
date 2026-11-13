export interface SyncReceipt { message: string; completedAt: string }
export function syncReceipt(value: unknown): SyncReceipt | undefined {
  if (!value || typeof value !== "object") return;
  const item = value as Partial<SyncReceipt>;
  if (typeof item.message !== "string" || typeof item.completedAt !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T/.test(item.completedAt) || !Number.isFinite(Date.parse(item.completedAt))) return;
  return { message: item.message, completedAt: new Date(item.completedAt).toISOString() };
}
export function syncTimeLabel(at?: string, label = "Last synced:") {
  if (!at || !Number.isFinite(Date.parse(at))) return "Not synced yet";
  const d = new Date(at), pad = (n: number) => String(n).padStart(2, "0");
  return `${label} ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
