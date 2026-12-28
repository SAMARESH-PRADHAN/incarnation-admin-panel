import { categoryName, subcategoryName } from "@/config/categories";
import type { ProductItem } from "@/hooks/use-catalog";
import type { BaseProduct, Product, ProductKind, ProductOverview } from "@/types";
import type { Row } from "@/lib/export";

export const KIND_META: Record<ProductKind, { singular: string; plural: string; codePrefix: string }> = {
  standard: { singular: "Product", plural: "Products", codePrefix: "PRD" },
  exclusive: { singular: "Exclusive Product", plural: "Incarnation Exclusive Products", codePrefix: "EXC" },
};

export function toBaseProduct(p: ProductItem): BaseProduct {
  const overviewObj: Record<string, string> = {};
  for (const item of p.overview ?? []) {
    overviewObj[item.label] = item.value;
  }
  const base: BaseProduct = {
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
       originalPrice: (p as { mrp?: number }).mrp ?? p.price,
    // price: p.price,
    finalPrice: p.price,
    status: p.active ? "active" : "inactive",
    images: p.images,
    stock: p.stock,
    overview: overviewObj as unknown as ProductOverview,
    washCare: p.washCare,
    designGuidelines: p.designGuidelines,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
  if (p.kind === "standard") {
    return { ...base, categoryId: p.categoryId ?? "", subcategoryId: p.subcategoryId ?? "" } satisfies Product;
  }
  return base;
}

export function isStandard(p: BaseProduct): p is Product {
  return "categoryId" in p;
}

/** Spreadsheet row for product exports. */
export function productExportRow(p: BaseProduct): Row {
  const std = isStandard(p);
  return {
    SKU: p.code,
    "Product Name": p.name,
    Description: p.description,
    ...(std ? { Category: categoryName(p.categoryId), Subcategory: subcategoryName(p.categoryId, p.subcategoryId) } : {}),
    "Stock status": "Not tracked",
    Featured: "Not tracked",
    "Original Price (₹)": p.originalPrice,
    // "Price (₹)": p.price,
    "Final Price (₹)": p.finalPrice,
    Status: p.status === "active" ? "Active" : "Inactive",
    Fabric: p.overview.fabric,
    Fit: p.overview.fit,
    GSM: p.overview.gsm,
    Pattern: p.overview.pattern,
    Closure: p.overview.closure,
    Occasion: p.overview.occasion,
    Origin: p.overview.origin,
    Colors: p.overview.colors,
    "Wash Care": p.washCare.join(" | "),
    "Design Guidelines": p.designGuidelines.join(" | "),
    "Created Date": new Date(p.createdAt),
  };
}
