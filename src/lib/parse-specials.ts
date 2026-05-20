import type { Promo } from "./types";

/** Parse menu promos from Firecrawl markdown of an Uber Eats store page. */
export function parseSpecialsFromMarkdown(markdown: string): Promo[] {
  const promos: Promo[] = [];
  const seen = new Set<string>();

  const blockRegex = /-\s*\[([^\]\\]+)[\s\S]*?(\d+)%\s*off/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(markdown)) !== null) {
    const itemName = match[1].replace(/\\+$/, "").trim();
    const discount = parseInt(match[2], 10);
    const block = match[0];
    const priceMatch = block.match(/R\s*[\d,.]+\s+R\s*[\d,.]+/);
    addPromo(promos, seen, itemName, discount, priceMatch?.[0] ?? null, null);
  }

  const inlineRegex = /(\d+)%\s*off\]\(/gi;
  while ((match = inlineRegex.exec(markdown)) !== null) {
    const discount = parseInt(match[1], 10);
    const before = markdown.slice(Math.max(0, match.index - 120), match.index);
    const nameMatch = before.match(/\[([^\]]+)\]\([^)]*\)\s*$/);
    const itemName = nameMatch?.[1]?.trim() || "Menu item";
    addPromo(promos, seen, itemName, discount, null, null);
  }

  const lines = markdown.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const lineMatch = lines[i].match(/^[\s\\]*(\d+)%\s*off\\?$/i);
    if (!lineMatch) continue;

    const discount = parseInt(lineMatch[1], 10);
    let itemName = "Menu item";
    for (let j = i - 1; j >= Math.max(0, i - 8); j--) {
      const nameFromBlock = lines[j].match(/^[\s-]*\[([^\]\\]+)/);
      if (nameFromBlock) {
        itemName = nameFromBlock[1].trim();
        break;
      }
    }

    const context = lines.slice(Math.max(0, i - 4), i + 1).join("\n");
    const priceMatch = context.match(/R\s*[\d,.]+\s+R\s*[\d,.]+/);
    addPromo(
      promos,
      seen,
      itemName,
      discount,
      priceMatch?.[0] ?? null,
      null,
    );
  }

  return promos.sort((a, b) => b.discount_percent - a.discount_percent);
}

function addPromo(
  promos: Promo[],
  seen: Set<string>,
  itemName: string,
  discount: number,
  priceText: string | null,
  section: string | null,
) {
  const key = `${itemName.toLowerCase()}|${discount}`;
  if (seen.has(key)) return;
  seen.add(key);
  promos.push({
    item_name: itemName,
    discount_percent: discount,
    price_text: priceText,
    section,
  });
}

export function summarizePromos(promos: Promo[]): {
  count: number;
  maxDiscount: number | null;
  topItems: string[];
} {
  if (!promos.length) {
    return { count: 0, maxDiscount: null, topItems: [] };
  }
  const maxDiscount = Math.max(...promos.map((p) => p.discount_percent));
  const topItems = promos.slice(0, 3).map((p) => p.item_name);
  return { count: promos.length, maxDiscount, topItems };
}
