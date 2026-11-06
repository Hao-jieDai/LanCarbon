const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
function run(script, args) { const p = spawnSync(process.execPath, [path.join(root, script), ...args], { cwd: root, stdio: 'inherit', windowsHide: true }); if (p.status !== 0) process.exit(p.status || 1); }
run('node_modules/typescript/bin/tsc', ['--noEmit', '-p', 'tsconfig.json']);
run('node_modules/vite/bin/vite.js', ['build', '--config', 'vite.tablet.config.ts']);
const output = path.join(root, 'harmony/entry/src/main/resources/rawfile/web');
// Only the known generated directory is replaced. No user or signing files are touched.
if (fs.existsSync(output)) fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(path.join(root, 'dist-tablet'), output, { recursive: true });
for (const name of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) fs.cpSync(path.join(root, 'node_modules/pdfjs-dist', name), path.join(output, 'pdfjs', name), { recursive: true });
fs.copyFileSync(path.join(root, 'node_modules/pdfjs-dist/LICENSE'), path.join(output, 'pdfjs/LICENSE'));
console.log('Web resources prepared. This is NOT a signed HAP. Run ./scripts/build-harmony.ps1 to prepare the ASCII-path DevEco project and build with local signing.');
