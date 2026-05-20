export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getStore } from "@/lib/db";

type Params = { params: Promise<{ uuid: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { uuid } = await params;
  const store = getStore(uuid);
  if (!store) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }
  return NextResponse.json({ store });
}
