/**
 * Portfolio Service
 * Bottle / cap groupings shared by the portfolio and assessment views.
 */

import { Bottle, CAP_STYLE_NAMES, ClosureDrawing } from '@/types/bottle';
import { SKU_PORTFOLIO, SkuPortfolioRow } from '@/data/presets/skuPortfolio';

export interface CapGroup {
  key: string;
  label: string;
  source: string | null;
  style: string;
  material: string | null;
  diameterMm: number | null;
  heightMm: number | null;
  finishes: string[];
  bottles: string[];
  /** Representative bottle that carries this closure drawing (for 3D preview). */
  sampleBottle: Bottle | null;
  closure: ClosureDrawing | null;
  capColor: string;
}

/** Short cap name: the drawing source up to its first comma, else the cap style. */
export function closureLabel(bottle: Bottle): string {
  if (bottle.closure) return bottle.closure.source.split(',')[0].trim();
  return `${CAP_STYLE_NAMES[bottle.capStyle] ?? bottle.capStyle} (generic)`;
}

/** Nominal capacity from the bottle name when it starts with a number (e.g. "86.5 mL Oval"). */
export function bottleNominalCapacity(bottle: Bottle): number {
  const fromName = parseFloat(bottle.name);
  return Number.isFinite(fromName) ? fromName : bottle.volume;
}

/** Unique caps in a portfolio with the bottles that use them, smallest first. */
export function groupCaps(bottles: Bottle[]): CapGroup[] {
  const groups = new Map<string, CapGroup>();
  [...bottles]
    .sort((a, b) => a.volume - b.volume)
    .forEach((bottle) => {
      const c = bottle.closure;
      const key = c ? c.source : `generic-${bottle.capStyle}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: closureLabel(bottle),
          source: c?.source ?? null,
          style: CAP_STYLE_NAMES[bottle.capStyle] ?? bottle.capStyle,
          material: c?.material ?? null,
          diameterMm: c ? Math.max(c.topDiameter, c.bottomDiameter) : null,
          heightMm: c?.height ?? null,
          finishes: [],
          bottles: [],
          sampleBottle: c ? bottle : null,
          closure: c ?? null,
          capColor: bottle.capColor,
        });
      }
      const g = groups.get(key)!;
      if (!g.finishes.includes(bottle.dimensions.neckFinish)) g.finishes.push(bottle.dimensions.neckFinish);
      g.bottles.push(bottle.name);
      if (!g.sampleBottle && c) {
        g.sampleBottle = bottle;
        g.closure = c;
        g.capColor = bottle.capColor;
      }
    });
  return [...groups.values()];
}

// The sheet rounds some sizes differently from the drawings (237.745 vs 237 mL)
const SIZE_TOLERANCE_ML = 1;

/** Nominal finish size in mm from a neck finish such as "M33-SP400" or "28-400"; null if none. */
export function finishSizeMm(neckFinish: string): number | null {
  const match = neckFinish.match(/\d{2}/);
  return match ? Number(match[0]) : null;
}

/** De-duplication key: GTIN without leading zeros (sheets differ), else the description. */
function skuKey(row: SkuPortfolioRow): string {
  return row.gtin?.replace(/^0+/, '') ?? row.description ?? '';
}

/**
 * SKUs from NA Packaging Category Portfolio that match a portfolio bottle:
 * Bottle Size (mL) must match, and the closure size and bottle resin must
 * agree wherever the sheet lists them.
 */
export function skusForBottle(bottle: Bottle, catalog: SkuPortfolioRow[] = SKU_PORTFOLIO): SkuPortfolioRow[] {
  const capacity = bottleNominalCapacity(bottle);
  const finishMm = finishSizeMm(bottle.dimensions.neckFinish);
  // Some SKUs are listed on more than one sheet
  const seen = new Set<string>();

  return catalog.filter((row) => {
    if (row.status && /obsolete|inactive|cancel/i.test(row.status)) return false;
    if (row.bottleSizeMl == null || Math.abs(row.bottleSizeMl - capacity) > SIZE_TOLERANCE_ML) return false;
    if (row.closureSizeMm != null && finishMm != null && row.closureSizeMm !== finishMm) return false;
    if (row.bottleMaterial && row.bottleMaterial !== bottle.material) return false;
    const key = skuKey(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** SKUs linked to any bottle that uses this cap group. */
export function skusForCapGroup(group: CapGroup, bottles: Bottle[]): SkuPortfolioRow[] {
  const linked = bottles.filter((b) => group.bottles.includes(b.name));
  const seen = new Set<string>();
  const out: SkuPortfolioRow[] = [];
  for (const bottle of linked) {
    for (const sku of skusForBottle(bottle)) {
      const key = skuKey(sku);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(sku);
    }
  }
  return out;
}
