// Runs a local MongoDB without a separate install. The first run downloads MongoDB, so it takes a while.
// Data is kept in server/.data/mongo between runs.
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const PORT = 27017;
const dbPath = fileURLToPath(new URL('../.data/mongo', import.meta.url));

const portIsFree = await new Promise((resolve) => {
  const probe = createServer()
    .once('error', () => resolve(false))
    .once('listening', () => probe.close(() => resolve(true)))
    .listen(PORT, '127.0.0.1');
});

if (!portIsFree) {
  console.log(`Port ${PORT} is already in use. If that is your own MongoDB, you don't need this command: just run "npm run dev".`);
  process.exit(0);
}

mkdirSync(dbPath, { recursive: true });
console.log('Starting MongoDB...');

const mongo = await MongoMemoryServer.create({
  instance: { port: PORT, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' },
});
console.log(`MongoDB is running at mongodb://127.0.0.1:${PORT} (press Ctrl+C to stop)`);

async function stop() {
  await mongo.stop({ doCleanup: false });
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
