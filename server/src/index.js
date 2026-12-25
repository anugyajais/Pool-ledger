import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';

try {
  await connectDatabase(env.MONGODB_URI);
} catch (err) {
  console.error(`Could not connect to MongoDB: ${err.message}`);
  console.error('Is it running? Start it with "npm run db" in another terminal.');
  process.exit(1);
}

const server = createApp().listen(env.PORT, (err) => {
  if (err) {
    console.error(`Could not start the API: ${err.message}`);
    process.exit(1);
  }
  console.log(`API ready at http://localhost:${env.PORT}/api/health`);
});

function shutdown() {
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
