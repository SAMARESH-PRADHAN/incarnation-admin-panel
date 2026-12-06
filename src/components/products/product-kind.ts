import { ExclusiveProductService, ProductService } from "@/services";
import { categoryName, subcategoryName } from "@/config/categories";
import { formatDate } from "@/lib/format";
import type { BaseProduct, Product, ProductKind } from "@/types";
import type { Row } from "@/lib/export";

export const KIND_META: Record<ProductKind, { singular: string; plural: string; codePrefix: string }> = {
  standard: { singular: "Product", plural: "Products", codePrefix: "PRD" },
  exclusive: { singular: "Exclusive Product", plural: "Incarnation Exclusive Products", codePrefix: "EXC" },
};

export function serviceFor(kind: ProductKind) {
  return kind === "standard" ? ProductService : ExclusiveProductService;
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
    "Price (₹)": p.price,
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
