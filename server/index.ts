import { createServer } from 'node:http';
import path from 'node:path';

import { setSecurityHeaders } from './headers';
import { handleApiRequest } from './middleware';
import { portFromEnv } from './port';
import { sendStatic } from './static';

const port = portFromEnv(process.env);
const root = path.resolve(import.meta.dirname, '../dist');

const server = createServer((request, response) => {
  setSecurityHeaders(response);

  if (request.url?.startsWith('/api')) {
    void handleApiRequest(request, response);
    return;
  }

  void sendStatic(request.url ?? '/', response, root);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Start dashboard listening on http://0.0.0.0:${port}`);
});
