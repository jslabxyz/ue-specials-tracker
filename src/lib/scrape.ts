import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { promisify } from "util";
import Firecrawl from "@mendable/firecrawl-js";
import { parseSpecialsFromMarkdown } from "./parse-specials";
import type { Promo } from "./types";

const execFileAsync = promisify(execFile);

export type ScrapeResult = {
  markdown: string;
  promos: Promo[];
  rawPath: string | null;
};

export async function scrapeStoreMenu(consumerUrl: string): Promise<ScrapeResult> {
  const markdown = await fetchMarkdown(consumerUrl);
  const promos = parseSpecialsFromMarkdown(markdown);
  const rawPath = saveRawScrape(consumerUrl, markdown);
  return { markdown, promos, rawPath };
}

async function fetchMarkdown(url: string): Promise<string> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (apiKey) {
    const client = new Firecrawl({ apiKey });
    const result = await client.scrape(url, { formats: ["markdown"] });
    const markdown = result.markdown;
    if (!markdown) throw new Error("Firecrawl returned no markdown");
    return markdown;
  }

  try {
    const { stdout } = await execFileAsync(
      "firecrawl",
      ["scrape", url, "--format", "markdown"],
      { maxBuffer: 10 * 1024 * 1024, timeout: 120_000 },
    );
    if (stdout.trim()) return stdout;
  } catch {
    // fall through
  }

  throw new Error(
    "Set FIRECRAWL_API_KEY or install the authenticated firecrawl CLI",
  );
}

function saveRawScrape(url: string, markdown: string): string | null {
  if (process.env.VERCEL) return null;

  const dir = path.join(process.cwd(), "data", "scrapes");
  fs.mkdirSync(dir, { recursive: true });
  const slug = url.split("/store/")[1]?.split("/")[0] || "unknown";
  const filename = `${slug}-${Date.now()}.md`;
  const fullPath = path.join(dir, filename);
  fs.writeFileSync(fullPath, markdown, "utf-8");
  return fullPath;
}
