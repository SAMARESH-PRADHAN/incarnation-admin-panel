import { isValidSubcategory } from "@/config/categories";
import { MAX_IMAGES } from "./constants";

export interface ProductFormValues {
  code: string;
  name: string;
  description: string;
  categoryId: string;
  subcategoryId: string;
  originalPrice: string;
  price: string;
  finalPrice: string;
  status: "active" | "inactive";
  images: string[];
}

export type ProductErrors = Partial<Record<keyof ProductFormValues, string>>;

function num(v: string): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Inline validation for product and exclusive product forms. */
export function validateProduct(values: ProductFormValues, opts: { withCategory: boolean; existingCodes: string[] }): ProductErrors {
  const e: ProductErrors = {};
  if (!values.code.trim()) e.code = "Product Code is required.";
  else if (opts.existingCodes.some((c) => c.toLowerCase() === values.code.trim().toLowerCase())) e.code = "This product code is already in use.";
  if (!values.name.trim()) e.name = "Product Name is required.";
  if (opts.withCategory) {
    if (!values.categoryId) e.categoryId = "Category is required.";
    if (!values.subcategoryId) e.subcategoryId = "Subcategory is required.";
    else if (values.categoryId && !isValidSubcategory(values.categoryId, values.subcategoryId)) e.subcategoryId = "Subcategory does not belong to the selected category.";
  }
  const op = num(values.originalPrice);
  const p = num(values.price);
  const fp = num(values.finalPrice);
  if (op === null || op <= 0) e.originalPrice = "Enter a valid original price greater than 0.";
  if (p === null || p < 0) e.price = "Price must be a valid amount.";
  else if (op !== null && p > op) e.price = "Price cannot be higher than the original price.";
  if (fp === null) e.finalPrice = "Final price must be a valid amount.";
  else if (fp < 0) e.finalPrice = "Final price cannot be negative.";
  else if (p !== null && fp > p) e.finalPrice = "Final price cannot be higher than the price.";
  if (values.images.length > MAX_IMAGES) e.images = `Product image maximum is ${MAX_IMAGES}.`;
  return e;
}
