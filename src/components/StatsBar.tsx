type Stats = {
  total: number;
  withUrl: number;
  brands: number;
  scrapedStores: number;
  lastScrapeAt: string | null;
};

export function StatsBar({ stats }: { stats: Stats }) {
  const items = [
    { label: "Stores", value: stats.total },
    { label: "With menu URL", value: stats.withUrl },
    { label: "Scraped", value: stats.scrapedStores },
    {
      label: "Last scrape",
      value: stats.lastScrapeAt
        ? new Date(stats.lastScrapeAt).toLocaleString()
        : "—",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-4 py-3"
        >
          <p className="text-xs uppercase tracking-wide text-zinc-500">
            {item.label}
          </p>
          <p className="mt-1 text-lg font-semibold text-zinc-100">
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}
