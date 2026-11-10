import { nativeCall } from "./native";
import { TabletSync, type SyncWire } from "./sync";
import type { TabletStorage } from "./storage";
export interface ConnectionState { host: string; connected: boolean; connecting: boolean; error: string }
export const offline: ConnectionState = { host: "", connected: false, connecting: false, error: "" };
type Hooks = ConstructorParameters<typeof TabletSync>[2];

export class TabletConnection {
  private state = { ...offline };
  private client?: TabletSync;
  private closed = false;
  private paused = false;
  private retry?: ReturnType<typeof setTimeout>;
  private timer?: ReturnType<typeof setTimeout>;
  private shutdown: Promise<void> = Promise.resolve();
  private epoch = 0;
  constructor(private storage: TabletStorage, private hooks: Hooks, private changed: (state: ConnectionState) => void) {}
  private update(change: Partial<ConnectionState>) {
    this.state = { ...this.state, ...change }; if (!this.closed) this.changed(this.state);
  }
  async start() {
    const epoch = this.epoch, host = await nativeCall("paired");
    if (this.closed || this.epoch !== epoch) return;
    this.update({ host }); if (host) void this.connect().catch(() => {});
  }
  private retryLater() {
    clearTimeout(this.retry);
    if (!this.closed && this.state.host && !this.paused)
      this.retry = setTimeout(() => void this.connect().catch(() => {}), 5000);
  }
  async connect(invitation?: string) {
    if (this.closed || this.client || this.state.connecting) return;
    const pair = invitation ? JSON.parse(invitation) : undefined;
    if (!pair && !this.state.host) throw Error("Import the pairing invitation from your computer first.");
    this.paused = false; clearTimeout(this.retry);
    const epoch = ++this.epoch;
    this.update({ connecting: true, error: "" });
    await this.shutdown;
    if (epoch !== this.epoch || this.closed) return;
    let sending = Promise.resolve(), ready = false, head = "";
    const wire: SyncWire = {
      send: text => {
        sending = sending.then(async () => {
          // Keep each native invocation below the bridge limit without splitting a Unicode character.
          for (let pos = 0; pos < text.length;) {
            if (epoch !== this.epoch) return;
            let end = Math.min(pos + 128 * 1024, text.length);
            if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
            await nativeCall("send", text.slice(pos, end)); pos = end;
          }
        }).catch(() => { if (epoch === this.epoch) void this.drop("Transfer interrupted. Waiting to reconnect."); });
      },
      close: () => { if (epoch === this.epoch) void this.drop("Disconnected from the computer."); }
    };
    this.client = new TabletSync(wire, this.storage, this.hooks);
    window.lanCarbonNetwork = event => {
      if (epoch !== this.epoch || this.closed) return;
      if (event.kind === "closed") { void this.drop("Disconnected from the computer."); return; }
      if (ready) { wire.onData?.(event.text); return; }
      head += event.text; const end = head.indexOf("\n");
      if (end < 0 && head.length <= 1024) return;
      if (end < 0 || head.slice(0, end) !== '{"bridge":"ready"}') { void this.drop("The computer did not confirm pairing."); return; }
      ready = true; clearTimeout(this.timer); wire.onData?.(head.slice(end + 1)); head = "";
      if (pair) void nativeCall("remember").then(host => {
        if (epoch === this.epoch) this.update({ host, connected: true, connecting: false });
      }).catch(() => { if (epoch === this.epoch) void this.drop("Connected, but pairing could not be saved. Unlock the tablet and try again."); });
      else this.update({ connected: true, connecting: false, error: "" });
    };
    this.timer = setTimeout(() => { if (epoch === this.epoch) void this.drop("Connection timed out. Check the hotspot and the device settings beside Sync on your computer."); }, 15000);
    try { await nativeCall(pair ? "connect" : "reconnect", pair); }
    catch { if (epoch === this.epoch) await this.drop("Could not reach the computer. Check the network on both devices."); }
  }
  private drop(error: string) {
    ++this.epoch; clearTimeout(this.timer); clearTimeout(this.retry);
    const old = this.client; this.client = undefined;
    this.update({ connected: false, connecting: false, error });
    const epoch = this.epoch;
    this.shutdown = Promise.all([this.shutdown, Promise.resolve().then(() => old?.disconnect()), nativeCall("disconnect").catch(() => {})]).then(() => undefined);
    void this.shutdown.then(() => { if (this.epoch === epoch) this.retryLater(); });
    return this.shutdown;
  }
  trigger() {
    if (!this.client || !this.state.connected) throw Error("Wait for the computer to connect.");
    return this.client.trigger();
  }
  async pause() { this.paused = true; await this.drop(""); }
  async forget() { await this.pause(); await nativeCall("forget"); this.update({ host: "", error: "" }); }
  close() { this.closed = true; this.paused = true; void this.drop(""); }
}
