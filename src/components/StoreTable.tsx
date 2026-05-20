"use client";

import Link from "next/link";
import type { StoreWithLatest } from "@/lib/types";

type Props = {
  stores: StoreWithLatest[];
  scraping: string | null;
  onScrape: (uuid: string) => void;
};

export function StoreTable({ stores, scraping, onScrape }: Props) {
  if (!stores.length) {
    return (
      <p className="py-12 text-center text-zinc-500">No stores match your filters.</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-zinc-800 bg-zinc-900/80 text-xs uppercase tracking-wide text-zinc-500">
          <tr>
            <th className="px-4 py-3">Store</th>
            <th className="px-4 py-3">Brand</th>
            <th className="px-4 py-3">City</th>
            <th className="px-4 py-3">Promos</th>
            <th className="px-4 py-3">Last scraped</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800/80">
          {stores.map((store) => (
            <tr key={store.store_uuid} className="hover:bg-zinc-900/40">
              <td className="px-4 py-3 font-medium text-zinc-100">
                <Link
                  href={`/stores/${store.store_uuid}`}
                  className="hover:text-amber-400"
                >
                  {store.name}
                </Link>
              </td>
              <td className="px-4 py-3 text-zinc-400">{store.brand}</td>
              <td className="px-4 py-3 text-zinc-400">{store.city || "—"}</td>
              <td className="px-4 py-3">
                {store.latest_status === "success" ? (
                  <span className="rounded bg-emerald-950 px-2 py-0.5 text-emerald-400">
                    {store.latest_promo_count ?? 0}
                  </span>
                ) : store.latest_status === "error" ? (
                  <span className="text-red-400">Error</span>
                ) : (
                  <span className="text-zinc-600">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-zinc-500">
                {store.latest_scrape_at
                  ? new Date(store.latest_scrape_at).toLocaleString()
                  : "—"}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {store.consumer_url && (
                    <a
                      href={store.consumer_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-amber-500 hover:underline"
                    >
                      Menu
                    </a>
                  )}
                  <a
                    href={store.manager_offers}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-zinc-400 hover:underline"
                  >
                    Offers
                  </a>
                  <button
                    type="button"
                    disabled={!store.consumer_url || scraping === store.store_uuid}
                    onClick={() => onScrape(store.store_uuid)}
                    className="text-xs text-sky-400 hover:underline disabled:opacity-40"
                  >
                    {scraping === store.store_uuid ? "Scraping…" : "Scrape"}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
