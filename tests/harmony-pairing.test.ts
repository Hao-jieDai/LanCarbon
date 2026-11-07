// @vitest-environment node
import { expect, it } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import tls from "node:tls";
import net from "node:net";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { HarmonySyncHost, localAddresses } from "../electron/harmony-sync-host";
import { DeviceSyncPeer } from "../electron/device-sync-peer";
import { NotesStore } from "../electron/storage";

it.runIf(process.platform === "win32")("keeps the tablet identity on restart, checks certificate and token, and revokes independently", async () => {
  const address = localAddresses()[0], probe = net.createServer();
  probe.listen(0, address); await once(probe, "listening");
  const port = (probe.address() as net.AddressInfo).port;
  await new Promise<void>(resolve => probe.close(() => resolve()));
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lc-tablet-pair-"));
  const store = new NotesStore(path.join(root, "Data"));
  const codec = { encrypt: async (v: string) => Buffer.from(v), decrypt: async (v: Buffer) => v.toString() };
  const hooks = { ...codec, location: () => ({ roots: { data: path.join(root, "Data"), library: path.join(root, "Library"), systemAssets: new Set<string>() }, store }),
    flush: async () => {}, settle: async () => {}, finished: () => {} };
  const open = () => new HarmonySyncHost(root, new DeviceSyncPeer(root, hooks), codec, port);
  let host = open();
  const existing = Buffer.from("existing Windows peer");
  await fs.writeFile(path.join(root, "device-pair.bin"), existing);
  try {
    const invite = await host.offer(address);
    const connect = (ca: string) => tls.connect({ host: address, port, ca, rejectUnauthorized: true });
    const bad = connect(invite.ca); await once(bad, "secureConnect");
    const denied = once(bad, "close"); bad.write(JSON.stringify({token:"0".repeat(64)})+"\n"); await denied;
    expect(host.status().connected).toBe(false);
    for (let attempt=0; attempt<2; attempt++) {
      const client = connect(invite.ca); await once(client, "secureConnect");
      const reply = once(client, "data"); client.write(JSON.stringify({ token: invite.token }) + "\n");
      expect(String((await reply)[0])).toContain('"ready"'); expect(host.status().connected).toBe(true);
      client.destroy(); await wait(60);
      if (!attempt) { host.close(); host = open(); await host.restore(); expect(await host.offer(address)).toEqual(invite); }
    }
    await host.forget(); expect(host.status().enabled).toBe(false);
    expect(await fs.readFile(path.join(root,"device-pair.bin"))).toEqual(existing);
  } finally { host.close(); await fs.rm(root, {recursive:true,force:true}); }
}, 30000);
