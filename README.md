# UE Specials Tracker

Next.js dashboard for tracking Uber Eats **menu specials** (% off items) across Col'Cacchio and First Base stores. Scrapes consumer menu pages via [Firecrawl](https://firecrawl.dev) and stores promo history in SQLite.

## Quick start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first run, the app seeds **47 stores** from `data/stores.seed.csv`.

## Environment

| Variable | Required | Description |
|----------|----------|-------------|
| `FIRECRAWL_API_KEY` | For scraping on Vercel / without CLI | Get from [firecrawl.dev](https://firecrawl.dev) |
| `DATABASE_PATH` | No | Default: `./data/ue-tracker.db` |

**Local dev:** If the [Firecrawl CLI](https://docs.firecrawl.dev/cli) is installed and authenticated (`firecrawl login`), scraping works without `FIRECRAWL_API_KEY`.

## Features

- **Store dashboard** — search, filter by brand, links to Uber Eats menu and Manager offers
- **Scrape specials** — per-store or batch; parses `% off` from scraped markdown
- **Import CSVs** — upload Manager `all-stores` + optional `Store Groups` export (same merge logic as the Python script)
- **Store detail** — latest promos and scrape history per location

## Data

- Seed: `data/stores.seed.csv` (master registry, 47 stores)
- Runtime DB: `data/ue-tracker.db` (gitignored)
- Raw scrapes: `data/scrapes/*.md` (gitignored)

## Deploying to Vercel

SQLite does not persist on serverless. For production:

1. Set `FIRECRAWL_API_KEY` in Vercel env vars
2. Migrate to [Turso](https://turso.tech) or Postgres (schema in `src/lib/db.ts`)

## Scripts

```bash
npm run dev      # development
npm run build    # production build
npm run start    # production server
```

## Related

- Manager offers (campaigns): use the `uber-live-offers` skill / `~/uber_offers_snapshot/`
- Merge script source: `~/.firecrawl/scratchpad/merge_ue_exports.py`
