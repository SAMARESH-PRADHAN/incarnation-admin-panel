import { beforeEach, describe, expect, it } from "vitest";
import { buildSeedData, seedDemoData } from "@/data/seed";
import { validateCoupon, couponState, validatePrintSetting, validateSettings } from "@/lib/admin-validation";
import { validateTiers } from "@/lib/discount-validation";
import { calculateOrderPricing, findTier } from "@/lib/pricing";
import { OrderService, OrderStatusHistoryService, CouponService, PrintSettingsService, SettingsService, DEFAULT_SETTINGS } from "@/services";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { storageService } from "@/lib/storage/storage-service";
import { allCategoryPairs } from "@/config/categories";
import { filterOrders } from "@/lib/sales-filters";
import { isFulfilmentStatus, nextFulfilmentStatus, ORDER_STATUS_SEQUENCE } from "@/config/order-status";

const now = new Date("2026-12-01T05:46:00.000Z");
const data = buildSeedData(now);
const coupon = data.coupons[0];
if (!coupon) throw new Error("Coupon fixture missing");

describe("Active fulfilment workflow", () => {
  it("allows exactly the six delivery stages and excludes cancellation", () => {
    expect(ORDER_STATUS_SEQUENCE).toEqual(["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"]);
    expect(isFulfilmentStatus("cancelled")).toBe(false);
  });
  it("advances next-step actions only through active delivery stages", () => {
    expect(ORDER_STATUS_SEQUENCE.map(nextFulfilmentStatus)).toEqual(["confirmed", "packed", "shipped", "out_for_delivery", "delivered", undefined]);
    expect(nextFulfilmentStatus("cancelled")).toBeUndefined();
  });
});

describe("Catalogue pricing", () => {
  it("keeps scrub tiers at INR 651, 591, 500, 450 and 391", () => {
    const discount = data.discounts.find((d) => d.subcategoryId === "scrub-suit");
    expect(discount).toBeDefined();
    expect([1, 10, 31, 71, 101].map((qty) => findTier(discount?.tiers ?? [], qty)?.pricePerPc)).toEqual([651, 591, 500, 450, 391]);
  });
  it("rejects overlapping active quantity tiers", () => {
    expect(validateTiers([{ id: "a", minQty: 1, maxQty: 10, pricePerPc: 651, active: true }, { id: "b", minQty: 10, maxQty: null, pricePerPc: 591, active: true }]).some((e) => e.message.startsWith("Overlaps"))).toBe(true);
  });
  it("adds print charges per piece and taxes the discounted amount", () => {
    const pricing = calculateOrderPricing({ unitPrice: 651, quantity: 10, discount: data.discounts.find((d) => d.subcategoryId === "scrub-suit"), printOptions: [{ name: "Back Name", pricePerPc: 40 }], gstRate: 5 });
    expect(pricing.quantityDiscount).toBe(600); expect(pricing.printCharges).toBe(400); expect(pricing.taxableAmount).toBe(6310); expect(pricing.gst).toBe(315.5); expect(pricing.total).toBe(6625.5);
  });
  it("seeds the defined DTF, sublimation and embroidery prices for every pair", () => {
    expect(data.printSettings.length).toBe(allCategoryPairs().length);
    const setting = data.printSettings[0]; if (!setting) throw new Error("Missing setting");
    expect(setting.printTypes.find((t) => t.key === "dtf")?.options.map((o) => o.pricePerPc)).toEqual([0, 40, 40, 40, 80, 80]);
    expect(setting.printTypes.find((t) => t.key === "sublimation")?.options.map((o) => o.pricePerPc)).toEqual([30, 20, 10]);
    expect(setting.printTypes.find((t) => t.key === "embroidery")?.options.map((o) => o.pricePerPc)).toEqual([20]);
  });
  it("rejects negative print pricing", () => {
    const s = data.printSettings[0]; if (!s) throw new Error("Missing setting");
    const bad = { ...s, printTypes: [{ id: "type", key: "dtf", name: "DTF", active: true, options: [{ id: "op", name: "Logo", pricePerPc: -1, active: true }] }] };
    expect(validatePrintSetting(bad)).toContain("Print price cannot be negative.");
  });
});
describe("Coupon validation", () => {
  it("rejects duplicate codes ignoring letter case", () => { expect(validateCoupon({ ...coupon, id: "new" }, [coupon])).toContain("This coupon code already exists."); });
  it("rejects percentage discounts above 100", () => { expect(validateCoupon({ ...coupon, discountValue: 101 }, [])).toContain("Discount must be positive; percentage cannot exceed 100%."); });
  it("rejects reversed validity dates", () => { expect(validateCoupon({ ...coupon, validFrom: "2026-12-03", validUntil: "2026-12-01" }, [])).toContain("Choose valid dates with the end on or after the start."); });
  it("marks a coupon expired after its end date", () => { expect(couponState({ ...coupon, validUntil: "2026-11-30T23:59:59Z" }, [], now)).toBe("expired"); });
  it("marks future coupons scheduled", () => { expect(couponState({ ...coupon, validFrom: "2026-12-02T00:00:00Z" }, [], now)).toBe("scheduled"); });
});
describe("Saved browser data", () => {
  beforeEach(() => { for (const key of Object.values(STORAGE_KEYS)) storageService.remove(key); seedDemoData({ force: true }); });
  it("appends an order status without changing prior timeline entries", () => {
    const order = OrderService.list()[0]; if (!order) throw new Error("Missing order");
    const previous = OrderStatusHistoryService.forOrder(order.id);
    const entry = OrderService.updateStatus(order.id, "packed", "Ready for dispatch", now);
    expect(OrderService.get(order.id)?.status).toBe("packed"); expect(entry.note).toBe("Ready for dispatch");
    const next = OrderStatusHistoryService.forOrder(order.id);
    expect(next).toHaveLength(previous.length + 1); for (const old of previous) expect(next.find((h) => h.id === old.id)).toEqual(old);
  });
  it("retains saved coupons when ordinary seeding runs again", () => {
    CouponService.create({ ...coupon, id: "new", code: "SAVED10" }); expect(seedDemoData()).toBe(false); expect(CouponService.get("new")?.code).toBe("SAVED10");
    const raw = window.localStorage.getItem(STORAGE_KEYS.coupons); expect(raw).toContain("SAVED10");
  });
  it("does not rewrite historical invoices when print prices or GST change", () => {
    const before = OrderService.list().map((o) => o.pricing); const s = PrintSettingsService.list()[0]; if (!s) throw new Error("Missing print setting");
    PrintSettingsService.update(s.id, { printTypes: [] }); SettingsService.update({ gstRate: 18 });
    expect(OrderService.list().map((o) => o.pricing)).toEqual(before);
  });
  it("reset restores defaults and removes locally created coupons", () => {
    CouponService.create({ ...coupon, id: "new", code: "NEW10" }); SettingsService.update({ storeName: "Changed" }); seedDemoData({ force: true });
    expect(CouponService.get("new")).toBeUndefined(); expect(SettingsService.get()).toEqual(DEFAULT_SETTINGS);
  });
  it("rejects GST outside 0 to 100 percent", () => { expect(validateSettings({ ...DEFAULT_SETTINGS, gstRate: 101 })).toContain("GST must be between 0 and 100%."); });
  it("combines order status and payment filters", () => {
    const filtered = filterOrders(data.orders, data.payments, { status: "delivered", payment: "paid" }); expect(filtered.length).toBeGreaterThan(0);
    for (const o of filtered) { expect(o.status).toBe("delivered"); expect(data.payments.find((p) => p.id === o.paymentId)?.status).toBe("paid"); }
  });
});
