import process from 'node:process';
import { createApiServer } from '../apps/api/dist/server.js';
if (!process.send || process.env.STORAGE_MODE !== 'memory')
  throw new Error('Start with node scripts/load-local.mjs');
const server = createApiServer();
server.httpServer.listen(0, '127.0.0.1', () => process.send(server.httpServer.address().port));
process.on('disconnect', () => server.close());
