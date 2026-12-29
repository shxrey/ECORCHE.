/**
 * Opens a batch's 3D review page to phones on the same Wi-Fi:
 *
 *   node scripts/form-demo-3d-phone.mjs [batch-0] [port]
 *
 * Without a name it's the newest batch.
 *
 * It shares that one file and nothing else, until you stop it (Ctrl+C). Make
 * the file first with `npx tsx scripts/form-demo-3d-preview.ts`.
 */
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const home = fileURLToPath(new URL('../build/3d-rollout/', import.meta.url));
const asked = process.argv.slice(2);
const port = Number(asked.find((a) => /^\d+$/.test(a)) ?? 3300);
const number = (name) => Number(name.match(/\d+/)?.[0] ?? -1);
const made = existsSync(home) ? readdirSync(home).filter((d) => /^batch-\d+$/.test(d) && existsSync(`${home}${d}/index.html`)) : [];
const batch = asked.find((a) => !/^\d+$/.test(a)) ?? made.sort((a, b) => number(b) - number(a))[0];
const page = `${home}${batch}/index.html`;
if (!made.includes(batch)) {
  console.error(`No review page${batch ? ` for ${batch}` : ''} yet: run  npx tsx scripts/form-demo-3d-preview.ts${batch ? ` ${batch}` : ''}`);
  process.exit(1);
}

const server = createServer((request, response) => {
  if (request.url?.split('?')[0] !== '/') {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  createReadStream(page).pipe(response);
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is taken: try  node scripts/form-demo-3d-phone.mjs ${port + 1}` : e.message);
  process.exit(1);
});
server.listen(port, '0.0.0.0', () => {
  // a home network's own addresses, without the virtual ones Windows adds
  const at = Object.entries(networkInterfaces())
    .filter(([name]) => !/vethernet|wsl|warp|loopback|vpn|virtual/i.test(name))
    .flatMap(([, all]) => all ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal);
  console.log('With the phone on the same Wi-Fi, open:');
  for (const a of at) console.log(`  http://${a.address}:${port}/#fps`);
});
