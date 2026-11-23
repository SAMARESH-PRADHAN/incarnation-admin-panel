import type { DiscountTier } from "@/types";

export interface TierIssue {
  tierId: string;
  message: string;
}

/** Validates quantity tiers: sane ranges, non-negative prices and no overlapping active ranges. */
export function validateTiers(tiers: DiscountTier[]): TierIssue[] {
  const issues: TierIssue[] = [];
  for (const t of tiers) {
    if (!Number.isInteger(t.minQty) || t.minQty < 1) issues.push({ tierId: t.id, message: "Minimum quantity must be 1 or more." });
    if (t.maxQty !== null && (!Number.isInteger(t.maxQty) || t.maxQty < t.minQty))
      issues.push({ tierId: t.id, message: "Maximum quantity must be greater than or equal to the minimum." });
    if (!Number.isFinite(t.pricePerPc) || t.pricePerPc < 0) issues.push({ tierId: t.id, message: "Price per piece cannot be negative." });
  }
  const active = tiers.filter((t) => t.active);
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i]!;
      const b = active[j]!;
      const aMax = a.maxQty ?? Number.POSITIVE_INFINITY;
      const bMax = b.maxQty ?? Number.POSITIVE_INFINITY;
      if (a.minQty <= bMax && b.minQty <= aMax) {
        issues.push({ tierId: b.id, message: `Overlaps with ${formatRange(a)} pcs.` });
      }
    }
  }
  return issues;
}

export function formatRange(t: Pick<DiscountTier, "minQty" | "maxQty">): string {
  return t.maxQty === null ? `${t.minQty}+` : `${t.minQty}–${t.maxQty}`;
}
