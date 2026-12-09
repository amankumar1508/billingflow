import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { UserError } from "@/lib/domain/money";
import { AppError } from "@/lib/errors";

/** Check if a string is a valid 24-character MongoDB ObjectId. */
export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id) && /^[a-f\d]{24}$/i.test(id);
}

/** Validate a MongoDB ObjectId or throw a 400 AppError. */
export function assertObjectId(id: string, label = "ID"): string {
  if (!isValidObjectId(id)) {
    throw new AppError(`Invalid ${label}`, 400, "INVALID_ID");
  }
  return id;
}

/** Parse pagination query params with safe bounds. */
export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(searchParams.get("limit") ?? "20", 10) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/** Build a consistent JSON success response. */
export function jsonSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

/** Convert known domain/validation/Mongo errors into safe JSON HTTP responses without leaking stack traces. */
export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      { ok: false, error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }
  if (error instanceof UserError) {
    return NextResponse.json(
      { ok: false, error: error.message, code: "USER_ERROR" },
      { status: 400 },
    );
  }
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: error.issues[0]?.message ?? "Validation failed",
        code: "VALIDATION_ERROR",
        issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }
  if (typeof error === "object" && error !== null && (error as { code?: number }).code === 11000) {
    return NextResponse.json(
      { ok: false, error: "A record with this unique value already exists", code: "DUPLICATE_KEY" },
      { status: 409 },
    );
  }

  console.error("[API_ERROR]", error);
  return NextResponse.json(
    { ok: false, error: "An unexpected server error occurred", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
