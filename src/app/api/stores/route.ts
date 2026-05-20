export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getStats, listBrands, listStores } from "@/lib/db";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const brand = searchParams.get("brand") || undefined;
  const q = searchParams.get("q") || undefined;
  const hasUrl = searchParams.get("hasUrl") === "1";

  const stores = listStores({ brand, q, hasUrl: hasUrl || undefined });
  const stats = getStats();
  const brands = listBrands();

  return NextResponse.json({ stores, stats, brands });
}
