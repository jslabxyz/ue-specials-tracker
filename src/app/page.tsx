"use client";

import { useCallback, useEffect, useState } from "react";
import { ImportPanel } from "@/components/ImportPanel";
import { StatsBar } from "@/components/StatsBar";
import { StoreTable } from "@/components/StoreTable";
import type { StoreWithLatest } from "@/lib/types";

type Stats = {
  total: number;
  withUrl: number;
  brands: number;
  scrapedStores: number;
  lastScrapeAt: string | null;
};

export default function Home() {
  const [stores, setStores] = useState<StoreWithLatest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [brands, setBrands] = useState<string[]>([]);
  const [brand, setBrand] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState<string | "all" | null>(null);
  const [scrapeMsg, setScrapeMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (brand) params.set("brand", brand);
    if (q) params.set("q", q);
    const res = await fetch(`/api/stores?${params}`);
    const json = await res.json();
    setStores(json.stores);
    setStats(json.stats);
    setBrands(json.brands);
    setLoading(false);
  }, [brand, q]);

  useEffect(() => {
    load();
  }, [load]);

  async function scrapeOne(uuid: string) {
    setScraping(uuid);
    setScrapeMsg(null);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeUuid: uuid }),
      });
      const json = await res.json();
      const r = json.results?.[0];
      setScrapeMsg(
        r?.status === "success"
          ? `${r.name}: ${r.promoCount} promos found`
          : `${r?.name}: ${r?.error || "failed"}`,
      );
      await load();
    } finally {
      setScraping(null);
    }
  }

  async function scrapeAll() {
    if (!confirm("Scrape all 47 stores? This may take several minutes.")) return;
    setScraping("all");
    setScrapeMsg("Batch scrape started…");
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const json = await res.json();
      setScrapeMsg(`${json.success}/${json.scraped} stores scraped successfully`);
      await load();
    } finally {
      setScraping(null);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              UE Specials Tracker
            </h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              Col&apos;Cacchio &amp; First Base — menu promos via Firecrawl
            </p>
          </div>
          <button
            type="button"
            onClick={scrapeAll}
            disabled={scraping === "all"}
            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
          >
            {scraping === "all" ? "Scraping all…" : "Scrape all"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        {stats && <StatsBar stats={stats} />}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="search"
            placeholder="Search store or city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="flex-1 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
          />
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
          >
            <option value="">All brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {scrapeMsg && (
          <p className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-400">
            {scrapeMsg}
          </p>
        )}

        <ImportPanel onImported={load} />

        {loading ? (
          <p className="py-12 text-center text-zinc-500">Loading stores…</p>
        ) : (
          <StoreTable
            stores={stores}
            scraping={scraping === "all" ? null : scraping}
            onScrape={scrapeOne}
          />
        )}
      </main>
    </div>
  );
}
