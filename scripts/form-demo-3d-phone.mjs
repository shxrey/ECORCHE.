/**
 * Opens the 3D form demos' proof page to phones on the same Wi-Fi:
 *
 *   node scripts/form-demo-3d-phone.mjs [port]
 *
 * It shares that one file and nothing else, until you stop it (Ctrl+C). Make
 * the file first with `npx tsx scripts/form-demo-3d-preview.ts`.
 */
import { createReadStream, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const page = fileURLToPath(new URL('../build/3d-prototype-proof/index.html', import.meta.url));
const port = Number(process.argv[2] ?? 3300);
if (!existsSync(page)) {
  console.error('No proof page yet: run  npx tsx scripts/form-demo-3d-preview.ts');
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
