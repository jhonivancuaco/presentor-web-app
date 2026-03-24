import mongoose from 'mongoose';
import { ensureBootstrapData } from './bootstrap';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/presentor';

type GlobalMongoose = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __mongoose: GlobalMongoose | undefined;
}

const cached = global.__mongoose || { conn: null, promise: null };
if (!global.__mongoose) {
  global.__mongoose = cached;
}

export async function connectToDatabase() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      dbName: 'presentor',
    });
  }

  cached.conn = await cached.promise;
  await ensureBootstrapData();
  return cached.conn;
}
