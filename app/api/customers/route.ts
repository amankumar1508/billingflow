import { NextRequest } from "next/server";
import { connectDb } from "@/lib/db/mongodb";
import { handleApiError, jsonSuccess, parsePagination } from "@/lib/utils/api";
import { createCustomerSchema } from "@/lib/validations/customer";
import { createCustomer, listCustomers } from "@/services/customer.service";

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = req.nextUrl.searchParams;
    const { page, limit } = parsePagination(sp);
    const data = await listCustomers({
      q: sp.get("q") ?? undefined,
      includeArchived: sp.get("includeArchived") === "true",
      page,
      limit,
    });
    return jsonSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const input = createCustomerSchema.parse(body);
    const created = await createCustomer(input);
    return jsonSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
