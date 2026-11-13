import tls from "node:tls";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { randomBytes, timingSafeEqual, X509Certificate } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { DeviceSyncPeer } from "./device-sync-peer";
import { writeManaged } from "./resource-files";

interface Identity { host: string; token: string; ca: string; pfx: string }
interface Codec { encrypt(value: string): Promise<Buffer>; decrypt(bytes: Buffer): Promise<string> }
const filename = "harmony-pair.bin";
const run = promisify(execFile);
export function localAddresses() {
  return Array.from(new Set(Object.values(os.networkInterfaces()).flat().flatMap(n =>
    n && !n.internal && n.family === "IPv4" && !n.address.startsWith("169.254.") ? [n.address] : [])))
    .sort((a, b) => Number(b === "192.168.137.1") - Number(a === "192.168.137.1"));
}

// Generate the certificate in memory using Windows' own .NET runtime. No certificate-store installation.
async function issue(host: string): Promise<Identity> {
  if (net.isIP(host) !== 4) throw Error("Select a local IPv4 address.");
  const script = `
$ErrorActionPreference = 'Stop'
$rsa = [System.Security.Cryptography.RSACng]::new(3072)
try {
  $req = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=LanCarbon', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $san = [byte[]](@(48,6,135,4) + [System.Net.IPAddress]::Parse('${host}').GetAddressBytes())
  $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509Extension]::new('2.5.29.17',$san,$false))
  $req.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true,$false,0,$true))
  $cert = $req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddDays(-1),[DateTimeOffset]::UtcNow.AddYears(5))
  try { [Console]::Write([Convert]::ToBase64String($cert.RawData) + ' ' + [Convert]::ToBase64String($cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx,''))) } finally { $cert.Dispose() }
} finally { $rsa.Dispose() }`;
  let output: string;
  try {
    const powershell = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    output = (await run(powershell, ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], { windowsHide: true, timeout: 25000 })).stdout;
  } catch { throw Error("Windows could not create the tablet pairing certificate."); }
  const [der, pfx] = output.trim().split(" ");
  const certificate = new X509Certificate(Buffer.from(der, "base64"));
  if (!certificate.checkIP(host) || !pfx) throw Error("Invalid tablet pairing certificate.");
  return { host, token: randomBytes(32).toString("hex"), ca: certificate.toString(), pfx };
}

export class HarmonySyncHost {
  private identity?: Identity;
  private server?: tls.Server;
  private retry?: ReturnType<typeof setTimeout>;
  private sockets = new Set<tls.TLSSocket>();
  private change = false;
  private error = "";
  constructor(private directory: string, private peer: DeviceSyncPeer, private codec: Codec, private port = 45838) {}
  status() {
    const state = this.peer.status();
    return { enabled: !!this.identity, listening: !!this.server?.listening, address: this.identity?.host || "",
      addresses: localAddresses(), connected: state.connected, busy: this.change || state.busy, message: this.error || state.message, lastSuccessAt: state.lastSuccessAt };
  }
  async restore() {
    try {
      const value: Identity = JSON.parse(await this.codec.decrypt(await fs.readFile(path.join(this.directory, filename))));
      if (net.isIP(value.host) !== 4 || !/^[a-f0-9]{64}$/.test(value.token) || !new X509Certificate(value.ca).checkIP(value.host)) throw Error();
      this.identity = value; await this.resume(value);
    } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") this.error = "Could not restore the tablet pairing. Forget it and pair again."; }
  }
  private async resume(value: Identity) {
    if (this.identity !== value) return;
    try { await this.listen(value); }
    catch { if (this.identity === value) {
      this.error = "Waiting for the paired network at " + value.host;
      this.retry = setTimeout(() => void this.resume(value), 5000); this.retry.unref();
    } }
  }
  async offer(host: string) {
    if (this.change) throw Error("Pairing is busy.");
    if (!this.identity) {
      if (!localAddresses().includes(host)) throw Error("Select this computer’s Wi-Fi or hotspot address.");
      this.change = true;
      try {
        const value = await issue(host);
        await this.listen(value);
        try { await writeManaged(this.directory, filename, await this.codec.encrypt(JSON.stringify(value)), true); }
        catch (e) { this.stop(); throw e; }
        this.identity = value;
      } finally { this.change = false; }
    }
    const { host: address, token, ca } = this.identity;
    return { protocol: "LC-H1", host: address, port: this.port, token, ca };
  }
  private async listen(value: Identity) {
    const server = tls.createServer({ pfx: Buffer.from(value.pfx, "base64"), passphrase: "", minVersion: "TLSv1.2", handshakeTimeout: 10000 }, socket => {
      this.sockets.add(socket); socket.once("close", () => this.sockets.delete(socket));
      socket.on("error", () => socket.destroy()); socket.setTimeout(10000, () => socket.destroy());
      let header = Buffer.alloc(0);
      const authenticate = (chunk: Buffer) => {
        if (header.length + chunk.length > 1024) { socket.destroy(); return; }
        header = Buffer.concat([header, chunk]);
        const end = header.indexOf(10); if (end < 0) return;
        try {
          const token = JSON.parse(header.subarray(0, end).toString("utf8")).token;
          if (end !== header.length - 1 || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token) ||
              this.identity !== value || !timingSafeEqual(Buffer.from(token), Buffer.from(value.token))) throw Error();
          socket.removeListener("data", authenticate); socket.setTimeout(0);
          this.peer.acceptTablet(socket, value.token);
          socket.write('{"bridge":"ready"}\n');
        } catch { socket.destroy(); }
      };
      socket.on("data", authenticate);
    });
    server.maxConnections = 12; this.server = server;
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject); server.listen(this.port, value.host, () => { server.removeListener("error", reject); resolve(); });
      });
      this.error = ""; server.on("error", () => { this.error = "The tablet listener is unavailable."; });
    } catch (e) { server.close(); if (this.server === server) this.server = undefined; throw e; }
  }
  sync() { return this.peer.sync(); }
  private stop() {
    clearTimeout(this.retry); this.server?.close(); this.server = undefined;
    for (const socket of this.sockets) socket.destroy();
    this.peer.close();
  }
  close() { this.identity = undefined; this.stop(); }
  async forget() {
    if (this.status().busy) throw Error("Wait for sync to finish.");
    this.change = true;
    try { await fs.rm(path.join(this.directory, filename), { force: true }); this.close(); await this.peer.clearHistory(); this.error = ""; }
    finally { this.change = false; }
  }
}
