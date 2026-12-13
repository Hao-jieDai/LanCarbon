// @vitest-environment node
import { EventEmitter } from "node:events";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import tls from "node:tls";
import { afterEach, expect, it, vi } from "vitest";
import { DeviceSyncPeer } from "../electron/device-sync-peer";
import { AssetStore } from "../electron/assets";
import { NotesStore } from "../electron/storage";
import { emptyData } from "../src/tablet/model";

type Frame = { id: number; action?: string; value?: any; error?: string; progress?: boolean };

// Exercise the real peer and its framed reader. Only the authenticated socket
// and clock are simulated, so a long transfer does not cost minutes of test time.
class Socket extends EventEmitter {
  frames: Frame[] = [];
  destroyed = false;
  setKeepAlive() {}
  setTimeout() {}
  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    setImmediate(() => this.emit("close"));
  }
  write(text: string) { this.frames.push(JSON.parse(text)); }
  receive(frame: Frame) { this.emit("data", Buffer.from(JSON.stringify(frame) + "\n")); }
  async next() {
    for (let i = 0; i < 500 && !this.frames.length; i++) await wait(3);
    if (!this.frames.length) throw Error("No outgoing frame");
    return this.frames.shift()!;
  }
}

const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const finish of cleanup.splice(0)) await finish();
});

async function machine(guest = false) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lc-sync-progress-"));
  const roots = { data: path.join(root, "Data"), library: path.join(root, "Library"), systemAssets: new Set<string>() };
  const store = new NotesStore(roots.data);
  const socket = new Socket();
  const finished = vi.fn();
  const peer = new DeviceSyncPeer(root, {
    location: () => ({ roots, store }),
    flush: async () => {}, settle: async () => { if (guest) vi.advanceTimersByTime(12000); },
    finished, encrypt: async text => Buffer.from(text), decrypt: async bytes => bytes.toString()
  });
  cleanup.push(async () => {
    peer.close();
    await fs.rm(root, { recursive: true, force: true });
  });
  const assets = new AssetStore(roots.data, path.join(roots.library, "assets"));
  const bytes = Buffer.alloc(512 * 1024 + 8, 97);
  const asset = await assets.importBytes("reference.txt", bytes, false);
  const hash = asset.id.split(".")[0];
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  if (guest) {
    vi.spyOn(tls, "connect").mockReturnValue(socket as unknown as tls.TLSSocket);
    await peer.join("LC1:127.0.0.1:45837:" + "b".repeat(64));
    socket.emit("secureConnect");
  } else peer.acceptTablet(socket as unknown as tls.TLSSocket, "b".repeat(64));
  return { peer, socket, hash, finished };
}
const beginReply = () => ({ data: emptyData(), workspace: "test", pptx: true, syncReceipt: true });

it("renews each sync phase only on progress and still waits for its final reply", async () => {
  const { peer, socket, finished } = await machine();
  const result = peer.sync();
  for (const action of ["begin", "stage", "commit", "end"]) {
    const request = await socket.next();
    expect(request.action).toBe(action);
    if (action === "begin") expect(request.value.progress).toBe(true);
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(119000);
      socket.receive({ id: request.id, progress: true });
      await wait(5);
      expect(socket.destroyed).toBe(false);
      expect(socket.frames).toHaveLength(0);
      expect(peer.status().busy).toBe(true);
      expect(finished).not.toHaveBeenCalled();
    }
    socket.receive({ id: request.id, value: action === "begin" ? { ...beginReply(), progress: true } : undefined });
  }
  await result;
  expect(peer.status().busy).toBe(false);
  expect(finished).toHaveBeenCalledWith(true);
});

it("keeps an older guest active beyond three minutes as it successfully requests file blocks", async () => {
  const { peer, socket, hash } = await machine();
  const result = peer.sync();
  socket.receive({ id: (await socket.next()).id, value: beginReply() });
  const stage = await socket.next();
  expect(stage.action).toBe("stage");
  for (const offset of [0, 512 * 1024]) {
    vi.advanceTimersByTime(120000);
    socket.receive({ id: 200, action: "chunk", value: { hash, offset } });
    const reply = await socket.next();
    expect(Buffer.from(reply.value, "base64")).toHaveLength(offset ? 8 : 512 * 1024);
  }
  vi.advanceTimersByTime(120000);
  expect(socket.destroyed).toBe(false);
  socket.receive({ id: stage.id });
  for (const action of ["commit", "end"]) {
    const request = await socket.next();
    expect(request.action).toBe(action);
    socket.receive({ id: request.id });
  }
  await result;
});

it("times out a stalled stage despite malformed progress, stale IDs or invalid chunks", async () => {
  const { peer, socket, finished } = await machine();
  const result = expect(peer.sync()).rejects.toThrow(/3 minutes while checking and transferring files/);
  const begin = await socket.next();
  socket.receive({ id: begin.id, value: beginReply() });
  const stage = await socket.next();
  vi.advanceTimersByTime(179000);
  socket.receive({ id: begin.id, progress: true });
  socket.receive({ id: stage.id, progress: true, value: {} });
  socket.receive({ id: 33, action: "chunk", value: { hash: "wrong", offset: 0 } });
  expect((await socket.next()).error).toMatch(/invalid attachment/i);
  vi.advanceTimersByTime(1000);
  await result;
  expect(socket.destroyed).toBe(true);
  expect(peer.status().busy).toBe(false);
  expect(peer.status().message).toContain("checking and transferring files");
  expect(finished).toHaveBeenCalledWith(false);
});

it.each([true, false])("sends guest progress only when negotiated by the host (%s)", async supported => {
  const { socket, finished } = await machine(true);
  socket.receive({ id: 1, action: "begin", value: supported ? { progress: true } : {} });
  if (supported) expect(await socket.next()).toEqual({ id: 1, progress: true });
  const ready = await socket.next();
  expect(ready.id).toBe(1);
  expect(ready.value.progress).toBe(supported ? true : undefined);
  socket.receive({ id: 2, action: "end", value: "Done" });
  expect(await socket.next()).toEqual({ id: 2 });
  expect(finished).toHaveBeenCalledWith(false);
});
