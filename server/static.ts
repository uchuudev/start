import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

/** Sends a file of the built page from `root`; every other path gets `index.html`. */
export const sendStatic = async (urlPath: string, response: ServerResponse, root: string): Promise<void> => {
  let decodedPath = '/';
  try {
    decodedPath = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  } catch {
    response.statusCode = 400;
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.end('Bad request.');
    return;
  }

  const requestedPath = decodedPath === '/' ? '/index.html' : decodedPath;
  const candidate = path.normalize(path.join(root, requestedPath));
  const relativePath = path.relative(root, candidate);
  const isInsideRoot = relativePath === '' || (!relativePath.startsWith('..') && !path.isAbsolute(relativePath));
  const safePath = isInsideRoot ? candidate : path.join(root, 'index.html');

  const filePath = await stat(safePath)
    .then((details) => (details.isFile() ? safePath : path.join(root, 'index.html')))
    .catch(() => path.join(root, 'index.html'));
  const extension = path.extname(filePath);

  response.statusCode = 200;
  response.setHeader('Content-Type', contentTypes[extension] ?? 'application/octet-stream');
  if (filePath !== path.join(root, 'index.html')) {
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }

  if (response.destroyed) {
    return; // The browser left while the file was looked up.
  }
  const file = createReadStream(filePath);
  // `pipe` leaves the file open when the browser disconnects before the end.
  response.on('close', () => file.destroy());
  file
    .on('error', (error) => {
      // Without a listener this would end the whole process.
      console.error(error);
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.statusCode = 500;
      response.removeHeader('Cache-Control');
      response.setHeader('Content-Type', 'text/plain; charset=utf-8');
      response.end('The page could not be read. Has it been built?');
    })
    .pipe(response);
};
