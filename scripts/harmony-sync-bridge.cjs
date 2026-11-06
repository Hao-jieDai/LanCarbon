/* Validation-only TLS adapter. It never opens a workspace or merges data. */
const tls = require('node:tls');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

async function createBridge({ hostInvitation, address, port = 45838, output, openssl = 'openssl' }) {
  const match = /^LC1:([^:]+):(\d+):([a-f0-9]{64})$/.exec(hostInvitation.trim());
  if (!match || net.isIP(match[1]) !== 4 || +match[2] < 1 || +match[2] > 65535) throw Error('Invalid Windows host invitation');
  const local = new Set(['127.0.0.1', ...Object.values(os.networkInterfaces()).flat().filter(Boolean).map(x => x.address)]);
  if (net.isIP(address) !== 4 || !local.has(address) || !local.has(match[1])) throw Error('Both addresses must belong to this computer');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid port');
  await fs.mkdir(output, { recursive: true });
  const temporary = await fs.mkdtemp(path.join(output, 'tls-'));
  const keyPath = path.join(temporary, 'key.pem'), certPath = path.join(temporary, 'cert.pem');
  let key, cert;
  try {
    const configPath = path.join(temporary, 'openssl.cnf');
    await fs.writeFile(configPath, '[req]\ndistinguished_name=dn\n[dn]\n');
    const result = spawnSync(openssl, ['req', '-config', configPath, '-x509', '-newkey', 'rsa:3072', '-sha256', '-nodes', '-days', '7', '-subj', '/CN=LanCarbon validation', '-addext', `subjectAltName=IP:${address}`, '-addext', 'basicConstraints=critical,CA:TRUE', '-keyout', keyPath, '-out', certPath], { windowsHide: true, encoding: 'utf8' });
    if (result.status !== 0) throw Error('OpenSSL certificate generation failed. Set --openssl to an installed openssl.exe.');
    key = await fs.readFile(keyPath); cert = await fs.readFile(certPath, 'utf8');
  } finally { await fs.rm(temporary, { recursive: true, force: true }); }
  const token = crypto.randomBytes(32).toString('hex'), peers = new Set(); let active;
  const server = tls.createServer({ key, cert, minVersion: 'TLSv1.2' }, socket => {
    if (active) { socket.destroy(); return; }
    peers.add(socket); socket.on('close', () => { peers.delete(socket); if (active === socket) active = undefined; }); socket.on('error', () => socket.destroy());
    socket.setTimeout(10000, () => socket.destroy());
    let header = '';
    const authenticate = bytes => {
      header += bytes.toString('utf8');
      if (header.length > 4096) { socket.destroy(); return; }
      const end = header.indexOf('\n'); if (end < 0) return;
      let supplied;
      try { supplied = JSON.parse(header.slice(0, end)).token; } catch { socket.destroy(); return; }
      if (typeof supplied !== 'string' || supplied.length !== token.length || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(token)) || active) { socket.destroy(); return; }
      active = socket; socket.removeListener('data', authenticate); socket.pause();
      const upstream = tls.connect({ host: match[1], port: +match[2], minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'ECDHE-PSK-CHACHA20-POLY1305:PSK-AES128-CBC-SHA', rejectUnauthorized: false, pskCallback: () => ({ identity: 'LanCarbon-1', psk: Buffer.from(match[3], 'hex') }) });
      peers.add(upstream); upstream.setTimeout(10000, () => upstream.destroy());
      upstream.once('secureConnect', () => {
        socket.setTimeout(0); upstream.setTimeout(0);
        socket.write('{"bridge":"ready"}\n');
        if (header.length > end + 1) upstream.write(header.slice(end + 1));
        socket.pipe(upstream).pipe(socket); socket.resume();
      });
      upstream.on('error', () => socket.destroy()); socket.on('close', () => upstream.destroy());
      upstream.on('close', () => { peers.delete(upstream); socket.destroy(); });
    };
    socket.on('data', authenticate);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, address, resolve); });
  const invitation = { protocol: 'LC-H1', host: address, port: server.address().port, ca: cert, token };
  const invitationPath = path.join(output, 'tablet-invitation.json');
  await fs.writeFile(invitationPath, JSON.stringify(invitation), { mode: 0o600 });
  return { invitation, invitationPath, close: async () => { for (const p of peers) p.destroy(); await new Promise(resolve => server.close(resolve)); await fs.rm(invitationPath, { force: true }); } };
}
module.exports = { createBridge };
if (require.main === module) {
  const args = process.argv.slice(2), value = key => args[args.indexOf(key) + 1];
  (async () => {
    if (!args.includes('--invite-file') || !args.includes('--address')) throw Error('Usage: node scripts/harmony-sync-bridge.cjs --invite-file <private text file> --address <this computer LAN IPv4> [--openssl <openssl.exe>]');
    const bridge = await createBridge({ hostInvitation: await fs.readFile(value('--invite-file'), 'utf8'), address: value('--address'), output: path.resolve(__dirname, '../acceptance/harmony-pairing'), ...(args.includes('--openssl') ? { openssl: value('--openssl') } : {}) });
    console.log('Keep this window open. Copy the private invitation FILE to the tablet: ' + bridge.invitationPath);
    console.log('No workspace files are read by the adapter. Close it after validation.');
    process.on('SIGINT', () => { void bridge.close().then(() => process.exit(0)); });
  })().catch(e => { console.error(e.message); process.exitCode = 1; });
}
