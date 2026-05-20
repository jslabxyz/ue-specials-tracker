export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getDb, upsertStores } from "@/lib/db";
import { mergeExports } from "@/lib/merge-stores";

export async function POST(request: Request) {
  const form = await request.formData();
  const allStoresFile = form.get("allStores");
  const storeGroupsFile = form.get("storeGroups");

  if (!allStoresFile || typeof allStoresFile === "string") {
    return NextResponse.json(
      { error: "allStores CSV file is required" },
      { status: 400 },
    );
  }

  const allStoresCsv = await (allStoresFile as File).text();
  const storeGroupsCsv =
    storeGroupsFile && typeof storeGroupsFile !== "string"
      ? await (storeGroupsFile as File).text()
      : undefined;

  const merged = mergeExports(allStoresCsv, storeGroupsCsv);
  const database = getDb();
  upsertStores(database, merged);

  const missing = merged.filter((s) => !s.consumer_url).length;

  return NextResponse.json({
    imported: merged.length,
    withUrl: merged.length - missing,
    missing,
  });
}
