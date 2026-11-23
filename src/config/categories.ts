/**
 * Single source of truth for the category → subcategory structure.
 * Every form, filter and report reads from here so the relationship stays consistent.
 */
export interface SubcategoryDef {
  id: string;
  name: string;
}

export interface CategoryDef {
  id: string;
  name: string;
  shortName: string;
  subcategories: SubcategoryDef[];
}

export const CATEGORIES: CategoryDef[] = [
  {
    id: "medical",
    name: "Medical Uniform",
    shortName: "Medical",
    subcategories: [
      { id: "scrub-suit", name: "Scrub Suit" },
      { id: "aprons", name: "Aprons" },
    ],
  },
  {
    id: "corporate",
    name: "Corporate Uniform",
    shortName: "Corporate",
    subcategories: [
      { id: "shirt", name: "Shirt" },
      { id: "trouser", name: "Trouser" },
      { id: "blazer", name: "Blazer" },
    ],
  },
  {
    id: "hotel",
    name: "Hotel Uniform",
    shortName: "Hotel",
    subcategories: [
      { id: "aprons", name: "Aprons" },
      { id: "shirt", name: "Shirt" },
      { id: "trouser", name: "Trouser" },
      { id: "blazer", name: "Blazer" },
      { id: "chef-coat", name: "Chef Coat" },
      { id: "wisecoat", name: "Wisecoat" },
    ],
  },
  {
    id: "industrial",
    name: "Industrial Uniform",
    shortName: "Industrial",
    subcategories: [
      { id: "safety-jacket", name: "Safety Jacket" },
      { id: "shirt", name: "Shirt" },
      { id: "trouser", name: "Trouser" },
      { id: "dungree", name: "Dungree" },
    ],
  },
  {
    id: "security",
    name: "Security Guard Uniform",
    shortName: "Security",
    subcategories: [
      { id: "shirt", name: "Shirt" },
      { id: "pant", name: "Pant" },
    ],
  },
  {
    id: "tshirts",
    name: "T-Shirts",
    shortName: "T-Shirts",
    subcategories: [
      { id: "round-neck", name: "Round Neck" },
      { id: "polo-tshirt", name: "Polo T-Shirt" },
    ],
  },
];

/** Pseudo-category used in analytics for ready-made exclusive products. */
export const EXCLUSIVE_CATEGORY_ID = "exclusive";
export const EXCLUSIVE_CATEGORY_NAME = "Exclusive Products";

export function getCategory(categoryId: string | undefined): CategoryDef | undefined {
  return CATEGORIES.find((c) => c.id === categoryId);
}

export function getSubcategories(categoryId: string | undefined): SubcategoryDef[] {
  return getCategory(categoryId)?.subcategories ?? [];
}

export function isValidSubcategory(categoryId: string, subcategoryId: string): boolean {
  return getSubcategories(categoryId).some((s) => s.id === subcategoryId);
}

export function categoryName(categoryId: string | undefined): string {
  if (categoryId === EXCLUSIVE_CATEGORY_ID) return EXCLUSIVE_CATEGORY_NAME;
  return getCategory(categoryId)?.name ?? "—";
}

export function subcategoryName(categoryId: string | undefined, subcategoryId: string | undefined): string {
  return getSubcategories(categoryId).find((s) => s.id === subcategoryId)?.name ?? "—";
}

/** Every category + subcategory combination, e.g. for print settings and discount pickers. */
export function allCategoryPairs(): { categoryId: string; subcategoryId: string; label: string }[] {
  return CATEGORIES.flatMap((c) =>
    c.subcategories.map((s) => ({ categoryId: c.id, subcategoryId: s.id, label: `${c.name} → ${s.name}` })),
  );
}
