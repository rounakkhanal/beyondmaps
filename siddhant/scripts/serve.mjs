import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};
export function serve(port = 4173) {
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const filename = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!filename.startsWith(path.resolve(root) + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      const bytes = await readFile(filename);
      res
        .writeHead(200, {
          'Content-Type': types[path.extname(filename)] || 'application/octet-stream',
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end('File unavailable');
    }
  });
  return server.listen(port, '127.0.0.1');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = serve(Number(process.env.PORT || 4173));
  server.once('listening', () =>
    console.log('Kathmandu Valley Atlas: http://localhost:' + server.address().port),
  );
}
