import type { Coupon, DiscountConfig, DiscountTier, OrderPricing, SelectedPrintOption } from "@/types";

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Active tier whose range contains qty; open-ended tiers (maxQty null) match anything ≥ minQty. */
export function findTier(tiers: DiscountTier[], qty: number): DiscountTier | undefined {
  return tiers
    .filter((t) => t.active)
    .find((t) => qty >= t.minQty && (t.maxQty === null || qty <= t.maxQty));
}

export function couponDiscountFor(coupon: Coupon, subtotal: number): number {
  const raw = coupon.discountType === "percentage" ? (subtotal * coupon.discountValue) / 100 : coupon.discountValue;
  const capped = coupon.maxDiscount !== null && coupon.maxDiscount > 0 ? Math.min(raw, coupon.maxDiscount) : raw;
  return round2(Math.max(0, Math.min(capped, subtotal)));
}

export interface PricingInput {
  unitPrice: number;
  quantity: number;
  discount?: DiscountConfig | undefined;
  printOptions: SelectedPrintOption[];
  coupon?: Coupon | undefined;
  gstRate: number;
}

/**
 * Base price + print charges − quantity discount − coupon discount + GST = total.
 * GST is applied on the amount after all discounts.
 */
export function calculateOrderPricing(input: PricingInput): OrderPricing {
  const { unitPrice, quantity, discount, printOptions, coupon, gstRate } = input;
  const tier = discount?.active ? findTier(discount.tiers, quantity) : undefined;
  const tierUnitPrice = tier ? Math.min(tier.pricePerPc, unitPrice) : unitPrice;
  const baseAmount = round2(unitPrice * quantity);
  const quantityDiscount = round2((unitPrice - tierUnitPrice) * quantity);
  const printCharges = round2(printOptions.reduce((s, o) => s + o.pricePerPc, 0) * quantity);
  const subtotal = baseAmount + printCharges - quantityDiscount;
  const couponDiscount = coupon ? couponDiscountFor(coupon, subtotal) : 0;
  const taxableAmount = round2(subtotal - couponDiscount);
  const gst = round2((taxableAmount * gstRate) / 100);
  return {
    unitPrice,
    tierUnitPrice,
    baseAmount,
    printCharges,
    quantityDiscount,
    couponCode: coupon?.code,
    couponDiscount,
    taxableAmount,
    gstRate,
    gst,
    total: round2(taxableAmount + gst),
  };
}

export function discountPercent(original: number, final: number): number {
  if (original <= 0 || final >= original) return 0;
  return Math.round(((original - final) / original) * 100);
}
