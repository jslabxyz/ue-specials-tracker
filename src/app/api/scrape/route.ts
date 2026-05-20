export const runtime = "nodejs";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import {
  getDb,
  listStores,
  recordScrapeError,
  recordScrapeSuccess,
} from "@/lib/db";
import { scrapeStoreMenu } from "@/lib/scrape";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    storeUuid?: string;
    all?: boolean;
  };

  getDb();

  const targets = body.all
    ? listStores({ hasUrl: true })
    : body.storeUuid
      ? listStores().filter((s) => s.store_uuid === body.storeUuid)
      : [];

  if (!targets.length) {
    return NextResponse.json(
      { error: "No store found or missing consumer URL" },
      { status: 400 },
    );
  }

  const results: {
    storeUuid: string;
    name: string;
    status: "success" | "error";
    promoCount?: number;
    error?: string;
  }[] = [];

  for (const store of targets) {
    if (!store.consumer_url) {
      recordScrapeError(store.store_uuid, "No consumer URL");
      results.push({
        storeUuid: store.store_uuid,
        name: store.name,
        status: "error",
        error: "No consumer URL",
      });
      continue;
    }

    try {
      const { promos, rawPath } = await scrapeStoreMenu(store.consumer_url);
      recordScrapeSuccess(store.store_uuid, promos, rawPath);
      results.push({
        storeUuid: store.store_uuid,
        name: store.name,
        status: "success",
        promoCount: promos.length,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Scrape failed";
      recordScrapeError(store.store_uuid, message);
      results.push({
        storeUuid: store.store_uuid,
        name: store.name,
        status: "error",
        error: message,
      });
    }
  }

  const ok = results.filter((r) => r.status === "success").length;
  return NextResponse.json({ scraped: results.length, success: ok, results });
}
