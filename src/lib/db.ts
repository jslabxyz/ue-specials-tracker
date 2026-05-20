import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import type { MergedStore } from "./merge-stores";
import { loadMasterCsvFromDisk } from "./merge-stores";
import type { Promo, ScrapeRun, Store, StoreDetail, StoreWithLatest } from "./types";

let db: Database.Database | null = null;

function dbPath(): string {
  if (process.env.DATABASE_PATH) return process.env.DATABASE_PATH;
  if (process.env.VERCEL) return path.join("/tmp", "ue-tracker.db");
  return path.join(process.cwd(), "data", "ue-tracker.db");
}

export function getDb(): Database.Database {
  if (db) return db;

  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  db = new Database(file);
  db.pragma("journal_mode = WAL");
  migrate(db);
  seedIfEmpty(db);
  return db;
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS stores (
      store_uuid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      consumer_url TEXT NOT NULL DEFAULT '',
      url_source TEXT NOT NULL DEFAULT '',
      store_group TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      manager_home TEXT NOT NULL DEFAULT '',
      manager_offers TEXT NOT NULL DEFAULT '',
      external_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS scrape_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_uuid TEXT NOT NULL REFERENCES stores(store_uuid),
      scraped_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL CHECK (status IN ('success', 'error')),
      promo_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      raw_path TEXT
    );

    CREATE TABLE IF NOT EXISTS promos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scrape_run_id INTEGER NOT NULL REFERENCES scrape_runs(id) ON DELETE CASCADE,
      item_name TEXT NOT NULL,
      discount_percent INTEGER NOT NULL,
      price_text TEXT,
      section TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_scrape_runs_store ON scrape_runs(store_uuid, scraped_at DESC);
    CREATE INDEX IF NOT EXISTS idx_promos_run ON promos(scrape_run_id);
  `);
}

function seedIfEmpty(database: Database.Database) {
  const count = database.prepare("SELECT COUNT(*) AS c FROM stores").get() as {
    c: number;
  };
  if (count.c > 0) return;

  const stores = loadMasterCsvFromDisk();
  upsertStores(database, stores);
}

export function upsertStores(database: Database.Database, stores: MergedStore[]) {
  const stmt = database.prepare(`
    INSERT INTO stores (
      store_uuid, name, brand, consumer_url, url_source, store_group,
      address, city, postal_code, manager_home, manager_offers, external_id, updated_at
    ) VALUES (
      @store_uuid, @name, @brand, @consumer_url, @url_source, @store_group,
      @address, @city, @postal_code, @manager_home, @manager_offers, @external_id, datetime('now')
    )
    ON CONFLICT(store_uuid) DO UPDATE SET
      name = excluded.name,
      brand = excluded.brand,
      consumer_url = excluded.consumer_url,
      url_source = excluded.url_source,
      store_group = excluded.store_group,
      address = excluded.address,
      city = excluded.city,
      postal_code = excluded.postal_code,
      manager_home = excluded.manager_home,
      manager_offers = excluded.manager_offers,
      external_id = excluded.external_id,
      updated_at = datetime('now')
  `);

  const tx = database.transaction((rows: MergedStore[]) => {
    for (const row of rows) stmt.run(row);
  });
  tx(stores);
}

export function listStores(filters?: {
  brand?: string;
  q?: string;
  hasUrl?: boolean;
}): StoreWithLatest[] {
  const database = getDb();
  const clauses: string[] = [];
  const params: Record<string, string | number> = {};

  if (filters?.brand) {
    clauses.push("s.brand = @brand");
    params.brand = filters.brand;
  }
  if (filters?.q) {
    clauses.push("(s.name LIKE @q OR s.city LIKE @q)");
    params.q = `%${filters.q}%`;
  }
  if (filters?.hasUrl) {
    clauses.push("s.consumer_url != ''");
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

  return database
    .prepare(
      `
    SELECT
      s.*,
      lr.scraped_at AS latest_scrape_at,
      lr.promo_count AS latest_promo_count,
      lr.status AS latest_status
    FROM stores s
    LEFT JOIN (
      SELECT store_uuid, scraped_at, promo_count, status,
        ROW_NUMBER() OVER (PARTITION BY store_uuid ORDER BY scraped_at DESC) AS rn
      FROM scrape_runs
    ) lr ON lr.store_uuid = s.store_uuid AND lr.rn = 1
    ${where}
    ORDER BY s.brand, s.name
  `,
    )
    .all(params) as StoreWithLatest[];
}

export function getStore(uuid: string): StoreDetail | null {
  const database = getDb();
  const store = database
    .prepare("SELECT * FROM stores WHERE store_uuid = ?")
    .get(uuid) as Store | undefined;
  if (!store) return null;

  const scrapes = database
    .prepare(
      "SELECT * FROM scrape_runs WHERE store_uuid = ? ORDER BY scraped_at DESC LIMIT 20",
    )
    .all(uuid) as ScrapeRun[];

  let latestPromos: Promo[] = [];
  const latest = scrapes.find((s) => s.status === "success");
  if (latest) {
    latestPromos = database
      .prepare(
        "SELECT item_name, discount_percent, price_text, section FROM promos WHERE scrape_run_id = ? ORDER BY discount_percent DESC",
      )
      .all(latest.id) as Promo[];
  }

  return { ...store, scrapes, latest_promos: latestPromos };
}

export function getStats() {
  const database = getDb();
  const totals = database
    .prepare(
      `
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN consumer_url != '' THEN 1 ELSE 0 END) AS with_url,
      COUNT(DISTINCT brand) AS brands
    FROM stores
  `,
    )
    .get() as { total: number; with_url: number; brands: number };

  const scraped = database
    .prepare(
      "SELECT COUNT(DISTINCT store_uuid) AS c FROM scrape_runs WHERE status = 'success'",
    )
    .get() as { c: number };

  const lastScrape = database
    .prepare("SELECT MAX(scraped_at) AS t FROM scrape_runs")
    .get() as { t: string | null };

  return {
    total: totals.total,
    withUrl: totals.with_url,
    brands: totals.brands,
    scrapedStores: scraped.c,
    lastScrapeAt: lastScrape.t,
  };
}

export function recordScrapeSuccess(
  storeUuid: string,
  promos: Promo[],
  rawPath: string | null,
): number {
  const database = getDb();
  const insertRun = database.prepare(`
    INSERT INTO scrape_runs (store_uuid, status, promo_count, raw_path)
    VALUES (?, 'success', ?, ?)
  `);
  const insertPromo = database.prepare(`
    INSERT INTO promos (scrape_run_id, item_name, discount_percent, price_text, section)
    VALUES (?, ?, ?, ?, ?)
  `);

  return database.transaction(() => {
    const result = insertRun.run(storeUuid, promos.length, rawPath);
    const runId = Number(result.lastInsertRowid);
    for (const promo of promos) {
      insertPromo.run(
        runId,
        promo.item_name,
        promo.discount_percent,
        promo.price_text,
        promo.section,
      );
    }
    return runId;
  })();
}

export function recordScrapeError(
  storeUuid: string,
  errorMessage: string,
): number {
  const database = getDb();
  const result = database
    .prepare(
      `
    INSERT INTO scrape_runs (store_uuid, status, promo_count, error_message)
    VALUES (?, 'error', 0, ?)
  `,
    )
    .run(storeUuid, errorMessage);
  return Number(result.lastInsertRowid);
}

export function listBrands(): string[] {
  const database = getDb();
  return (
    database
      .prepare("SELECT DISTINCT brand FROM stores ORDER BY brand")
      .all() as { brand: string }[]
  ).map((r) => r.brand);
}
