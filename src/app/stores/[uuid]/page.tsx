"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { StoreDetail } from "@/lib/types";

export default function StoreDetailPage() {
  const { uuid } = useParams<{ uuid: string }>();
  const [store, setStore] = useState<StoreDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/stores/${uuid}`);
    if (res.ok) {
      const json = await res.json();
      setStore(json.store);
    }
    setLoading(false);
  }, [uuid]);

  useEffect(() => {
    load();
  }, [load]);

  async function scrape() {
    setScraping(true);
    setMessage(null);
    try {
      const res = await fetch("/api/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeUuid: uuid }),
      });
      const json = await res.json();
      const r = json.results?.[0];
      setMessage(
        r?.status === "success"
          ? `Found ${r.promoCount} promos`
          : r?.error || "Scrape failed",
      );
      await load();
    } finally {
      setScraping(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-500">
        Loading…
      </div>
    );
  }

  if (!store) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-950">
        <p className="text-zinc-500">Store not found</p>
        <Link href="/" className="text-amber-500 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800">
        <div className="mx-auto max-w-4xl px-4 py-5">
          <Link href="/" className="text-sm text-zinc-500 hover:text-amber-500">
            ← All stores
          </Link>
          <h1 className="mt-2 text-2xl font-semibold">{store.name}</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {store.brand}
            {store.city ? ` · ${store.city}` : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {store.consumer_url && (
              <a
                href={store.consumer_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm hover:border-amber-500"
              >
                Uber Eats menu
              </a>
            )}
            <a
              href={store.manager_offers}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm hover:border-amber-500"
            >
              Manager offers
            </a>
            <button
              type="button"
              onClick={scrape}
              disabled={!store.consumer_url || scraping}
              className="rounded-md bg-amber-500 px-3 py-1.5 text-sm font-medium text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {scraping ? "Scraping…" : "Scrape specials"}
            </button>
          </div>
          {message && <p className="mt-3 text-sm text-zinc-400">{message}</p>}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8">
        <section>
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-zinc-500">
            Latest menu promos
          </h2>
          {store.latest_promos.length ? (
            <ul className="divide-y divide-zinc-800 rounded-lg border border-zinc-800">
              {store.latest_promos.map((p, i) => (
                <li
                  key={`${p.item_name}-${i}`}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <span>{p.item_name}</span>
                  <span className="rounded bg-emerald-950 px-2 py-0.5 text-sm font-medium text-emerald-400">
                    {p.discount_percent}% off
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-zinc-600">No promos scraped yet.</p>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-zinc-500">
            Scrape history
          </h2>
          {store.scrapes.length ? (
            <ul className="space-y-2 text-sm">
              {store.scrapes.map((s) => (
                <li
                  key={s.id}
                  className="flex justify-between rounded-md border border-zinc-800 px-3 py-2"
                >
                  <span>
                    {new Date(s.scraped_at).toLocaleString()} —{" "}
                    <span
                      className={
                        s.status === "success" ? "text-emerald-400" : "text-red-400"
                      }
                    >
                      {s.status}
                    </span>
                    {s.status === "success" && ` (${s.promo_count} promos)`}
                    {s.error_message && ` — ${s.error_message}`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-zinc-600">No scrape runs yet.</p>
          )}
        </section>
      </main>
    </div>
  );
}
