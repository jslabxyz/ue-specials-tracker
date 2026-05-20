export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getStats, listBrands } from "@/lib/db";

export async function GET() {
  return NextResponse.json({ stats: getStats(), brands: listBrands() });
}
