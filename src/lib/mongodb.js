/**
 * Fixes:
 * - A failed first connection used to stay cached forever (every later request
 *   failed until redeploy). The promise is now cleared on failure.
 * - Faster failure instead of hanging 30s when Atlas is unreachable.
 * - Small pool, good for serverless.
 */
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

let cached = globalThis.mongooseCache;
if (!cached) {
  cached = globalThis.mongooseCache = { conn: null, promise: null };
}

export async function connectDB() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Add it to .env.local.');
  }

  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(MONGODB_URI, {
        bufferCommands: false,
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
      })
      .catch((error) => {
        cached.promise = null; // allow retry on the next request
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}