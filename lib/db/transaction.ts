import mongoose, { type ClientSession } from "mongoose";

/**
 * Execute `work` inside a MongoDB transaction when running against a replica set / Atlas,
 * and gracefully fall back to running without a session on standalone MongoDB instances
 * (where multi-document transactions are unsupported).
 */
export async function withOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const code = (error as { code?: number }).code;
    // Code 20 = IllegalOperation (Transaction numbers are only allowed on a replica set member or mongos)
    if (code === 20 || message.includes("Transaction numbers are only allowed")) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
