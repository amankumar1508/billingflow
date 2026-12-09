import mongoose from "mongoose";

const cache = globalThis as { db?: Promise<typeof mongoose> };

export function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set. Add it to .env.local");
  cache.db ??= mongoose.connect(uri).catch((error) => {
    cache.db = undefined;
    throw error;
  });
  return cache.db;
}
