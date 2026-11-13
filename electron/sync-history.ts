import { readFileSync } from "node:fs";
import { writeManaged } from "./resource-files";
import path from "node:path";
/** Device-local receipt, separate from sync content, credentials and transient messages. */
export class SyncHistory {
  private entries: Record<string, string> = {};
  constructor(private directory: string, private filename: string) {
    try {
      const entries = JSON.parse(readFileSync(path.join(directory, filename), "utf8"));
      for (const [key, value] of Object.entries(entries)) if (typeof value === "string" && Number.isFinite(Date.parse(value))) this.entries[key] = value;
    } catch { /* A missing or damaged receipt must not block workspace access. */ }
  }
  get(workspace: string) { return this.entries[workspace]; }
  async set(workspace: string, at: string) {
    const next = { ...this.entries, [workspace]: at };
    await writeManaged(this.directory, this.filename, Buffer.from(JSON.stringify(next)), true);
    this.entries = next;
  }
  async clear() {
    await writeManaged(this.directory, this.filename, Buffer.from("{}"), true); this.entries = {};
  }
}
