import fs from "fs";
import path from "path";
import Papa from "papaparse";
import type { Promo } from "./types";

const EXTRA_URLS: Record<string, string> = {
  "first base, cavendish":
    "https://www.ubereats.com/za/store/first-base-cavendish/uztOMvpdTrWjxcV16_oW4w",
  "first base, durbanville":
    "https://www.ubereats.com/za/store/first-base-durbanville/x4YNKm0VUrG4ZLOpB9_tJg",
  "first base, foreshore":
    "https://www.ubereats.com/za/store/first-base-foreshore/Z8zGXdJORvKYK_yhnkTxmw",
  "first base, stellenbosch":
    "https://www.ubereats.com/za/store/first-base-stellenbosch/P6EsJv36V9e-xlU8J8ll2Q",
  "col'cacchio go, oliver road":
    "https://www.ubereats.com/za/store/colcacchio-go-oliver-road/d5a9dc9b-2000-5dd6-9582-8aac88a223a4",
  "col'cacchio go salt rock":
    "https://www.ubereats.com/za/store/colcacchio-go-salt-rock/UgLPaA1cS9eOYP2UNxl00w",
};

export const GROUP_NAME = "Col'Cacchio GO (Store Groups export)";

export function norm(s: string): string {
  return (s || "")
    .trim()
    .replace(/[''']/g, "'")
    .replace(/–/g, "-")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function brandFromName(name: string): string {
  const n = name.replace(/[''']/g, "'");
  if (n.startsWith("First Base")) return "First Base";
  if (/cacchio/i.test(n)) return "Col'Cacchio";
  return "Other";
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  if (!longer.length) return 1;
  const editDistance = levenshtein(longer, shorter);
  return (longer.length - editDistance) / longer.length;
}

function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] =
        b[i - 1] === a[j - 1]
          ? matrix[i - 1][j - 1]
          : Math.min(
              matrix[i - 1][j - 1] + 1,
              matrix[i][j - 1] + 1,
              matrix[i - 1][j] + 1,
            );
    }
  }
  return matrix[b.length][a.length];
}

function hasTrailingUuid(url: string): boolean {
  return /\/[A-Za-z0-9_-]{20,}$/.test(url);
}

export function bestUrl(
  nameNorm: string,
  groups: Record<string, string>,
  fallback: Record<string, string>,
): [string, string] {
  if (EXTRA_URLS[nameNorm]) return [EXTRA_URLS[nameNorm], "manual_extra"];
  if (groups[nameNorm]) {
    const url = groups[nameNorm];
    if (url.split("/").length >= 5 && !hasTrailingUuid(url)) {
      if (EXTRA_URLS[nameNorm]) return [EXTRA_URLS[nameNorm], "manual_extra"];
      if (fallback[nameNorm]) return [fallback[nameNorm], "firecrawl_fallback"];
    }
    return [url, "manager_store_groups"];
  }
  if (nameNorm !== "col'cacchio go, oliver road" && fallback[nameNorm]) {
    return [fallback[nameNorm], "firecrawl_fallback"];
  }

  let bestKey: string | null = null;
  let bestScore = 0;
  const combined = { ...groups, ...fallback };
  for (const [key, url] of Object.entries(combined)) {
    const score = similarity(nameNorm, key);
    if (score > bestScore) {
      bestScore = score;
      bestKey = key;
    }
  }
  if (bestKey && bestScore >= 0.88) {
    const src = bestKey in groups ? "manager_store_groups" : "firecrawl_fallback";
    return [combined[bestKey], `${src}_fuzzy`];
  }
  return ["", "missing"];
}

export type MergedStore = {
  store_uuid: string;
  name: string;
  brand: string;
  consumer_url: string;
  url_source: string;
  store_group: string;
  address: string;
  city: string;
  postal_code: string;
  manager_home: string;
  manager_offers: string;
  external_id: string;
};

function parseCsv(text: string): Record<string, string>[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return result.data;
}

export function loadGroupUrls(csvText: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rows = parseCsv(csvText);
  if (!rows.length) return out;

  const urlCol = Object.keys(rows[0]).find((c) => /url/i.test(c));
  if (!urlCol) return out;

  for (const row of rows) {
    const store = (row["Store"] || "").trim();
    const url = (row[urlCol] || "").trim();
    if (store && url) out[norm(store)] = url.split("?")[0];
  }
  return out;
}

export function loadFallbackUrls(csvText: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of parseCsv(csvText)) {
    const n = norm(row["manager_name"] || "");
    const u = (row["consumer_url"] || "").trim();
    if (n && u) out[n] = u;
  }
  return out;
}

export function mergeExports(
  allStoresCsv: string,
  storeGroupsCsv?: string,
  fallbackCsv?: string,
): MergedStore[] {
  const groups = storeGroupsCsv ? loadGroupUrls(storeGroupsCsv) : {};
  const fallback = fallbackCsv ? loadFallbackUrls(fallbackCsv) : {};
  const rows = parseCsv(allStoresCsv);
  const merged: MergedStore[] = [];

  for (const row of rows) {
    const name = (row["Name"] || "").trim();
    const nameNorm = norm(name);
    if (!nameNorm) continue;

    const storeUuid = (row["Store UUID"] || "").trim().replace(/^"|"$/g, "");
    const [consumerUrl, urlSource] = bestUrl(nameNorm, groups, fallback);
    const b = brandFromName(name);
    const inGroup =
      nameNorm in groups || urlSource.startsWith("manager_store_groups");

    merged.push({
      store_uuid: storeUuid,
      name,
      brand: b,
      consumer_url: consumerUrl,
      url_source: urlSource,
      store_group: inGroup && b === "Col'Cacchio" ? GROUP_NAME : "",
      address: (row["Address"] || "").replace(/\n/g, " ").trim(),
      city: (row["City"] || "").trim(),
      postal_code: (row["Postal Code"] || "").trim(),
      manager_home: `https://merchants.ubereats.com/manager/home/${storeUuid}`,
      manager_offers: `https://merchants.ubereats.com/manager/offers?restaurantUUID=${storeUuid}`,
      external_id: (row["External ID"] || "").trim(),
    });
  }

  return merged;
}

export function loadMasterCsvFromDisk(): MergedStore[] {
  const seedPath = path.join(process.cwd(), "data", "stores.seed.csv");
  const text = fs.readFileSync(seedPath, "utf-8");
  const rows = parseCsv(text);
  return rows.map((row) => ({
    store_uuid: row.store_uuid || "",
    name: row.name || "",
    brand: row.brand || "",
    consumer_url: row.consumer_url || "",
    url_source: row.url_source || "",
    store_group: row.store_group || "",
    address: row.address || "",
    city: row.city || "",
    postal_code: row.postal_code || "",
    manager_home: row.manager_home || "",
    manager_offers: row.manager_offers || "",
    external_id: row.external_id || "",
  }));
}
