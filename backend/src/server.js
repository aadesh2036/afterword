import { attachLiveVoice } from './live.js';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { initializeBudget } from './budget.js';
import { ensureIndexes } from './models.js';

const uri = process.env.MONGODB_URI?.trim();
const port = Number(process.env.PORT ?? 3000);
const production = process.env.NODE_ENV === 'production';
if (!uri) throw new Error('Set MONGODB_URI in backend/.env');
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');

try {
  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB || 'afterword',
    serverSelectionTimeoutMS: 10000,
    autoIndex: false,
    ...(production && { tls: true, tlsAllowInvalidCertificates: false, tlsAllowInvalidHostnames: false }),
  });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid') {
    throw new Error('Replica set required');
  }
  await ensureIndexes();
  await initializeBudget();
  const allowLanHttp = !production && process.env.ALLOW_LAN_HTTP === 'true';
  const app = createApp({ production, allowLanHttp });
  const server = app.listen(port, production ? '127.0.0.1' : '0.0.0.0', () => {
    console.log('afterword API listening on port', port);
    if (allowLanHttp) console.log('Trusted LAN development HTTP enabled');
  });
  server.headersTimeout = 15000;
  server.requestTimeout = 60000;
  server.maxRequestsPerSocket = 500;
  const stopVoice = attachLiveVoice(server, { production, allowLanHttp });
  function stop() {
    stopVoice();
    server.close(() => mongoose.disconnect());
  }
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
} catch (error) {
  console.error('Startup failed. Check MongoDB credentials, network, replication and index permissions.', error.name);
  await mongoose.disconnect();
  process.exitCode = 1;
}
