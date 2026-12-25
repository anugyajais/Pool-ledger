import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  // Fail after five seconds instead of the default thirty, so a stopped database is obvious.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
