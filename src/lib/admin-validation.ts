import type { AdminSettings, Coupon, Order, PrintSetting } from "@/types";
import { isValidSubcategory } from "@/config/categories";

export function couponUsage(coupon: Coupon, orders: Order[]) {
  return orders.filter((o) => o.status !== "cancelled" && o.pricing.couponCode?.toUpperCase() === coupon.code.toUpperCase()).length;
}
export function couponState(coupon: Coupon, orders: Order[], now = new Date()): "active" | "inactive" | "scheduled" | "expired" | "exhausted" {
  if (coupon.status === "inactive") return "inactive";
  if (+new Date(coupon.validUntil) < +now) return "expired";
  if (+new Date(coupon.validFrom) > +now) return "scheduled";
  if (couponUsage(coupon, orders) >= coupon.usageLimit) return "exhausted";
  return "active";
}
export function validateCoupon(c: Coupon, others: Coupon[]): string[] {
  const errors: string[] = [];
  if (!/^[A-Z0-9_-]{3,40}$/.test(c.code)) errors.push("Code must contain 3–40 letters, numbers, hyphens or underscores.");
  if (others.some((o) => o.id !== c.id && o.code.toUpperCase() === c.code.toUpperCase())) errors.push("This coupon code already exists.");
  if (!Number.isInteger(c.minQuantity) || c.minQuantity < 1) errors.push("Minimum quantity must be a whole number of at least 1.");
  if (!Number.isFinite(c.minOrderValue) || c.minOrderValue < 0) errors.push("Minimum order value cannot be negative.");
  if (!Number.isFinite(c.discountValue) || c.discountValue <= 0 || (c.discountType === "percentage" && c.discountValue > 100)) errors.push("Discount must be positive; percentage cannot exceed 100%.");
  if (c.maxDiscount !== null && (!Number.isFinite(c.maxDiscount) || c.maxDiscount <= 0)) errors.push("Maximum discount must be positive or blank.");
  if (!Number.isInteger(c.usageLimit) || c.usageLimit < 1) errors.push("Usage limit must be a whole number of at least 1.");
  if (!Number.isFinite(+new Date(c.validFrom)) || !Number.isFinite(+new Date(c.validUntil)) || c.validFrom > c.validUntil) errors.push("Choose valid dates with the end on or after the start.");
  return errors;
}
export function validatePrintSetting(s: PrintSetting): string[] {
  if (!isValidSubcategory(s.categoryId, s.subcategoryId)) return ["Select a valid category and subcategory."];
  const errors: string[] = [];
  for (const t of s.printTypes) {
    if (!t.name.trim()) errors.push("Print type name is required.");
    for (const o of t.options) {
      if (!o.name.trim()) errors.push("Print option name is required.");
      if (!Number.isFinite(o.pricePerPc) || o.pricePerPc < 0) errors.push("Print price cannot be negative.");
    }
  }
  return errors;
}
export function validateSettings(s: AdminSettings): string[] {
  const errors: string[] = [];
  if (!s.storeName.trim() || !s.adminName.trim()) errors.push("Store name and admin name are required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.adminEmail)) errors.push("Enter a valid admin email.");
  if (!Number.isFinite(s.gstRate) || s.gstRate < 0 || s.gstRate > 100) errors.push("GST must be between 0 and 100%.");
  return errors;
}
