import { Router } from "express";
import { and, desc, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { getDb } from "../db/index.js";
import {
  coupons,
  discountConfigs,
  printSettings,
  products,
  reviews,
  storeSettings,
} from "../../db/schema.js";
import { getEnv } from "../env.js";

export const storeRouter = Router();

const STORE_CATEGORIES = [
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

function publicImageUrl(key: string): string {
  const env = getEnv();
  const base = env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");
  return `${base}/${env.S3_BUCKET_PRODUCT_IMAGES}/${key}`;
}
interface DiscountTier {
  id?: string;
  minQty: number;
  maxQty?: number | null;
  pricePerPc?: number;
  discountPercent?: number;
  active?: boolean;
}

interface StoredDiscountConfig {
  active: boolean;
  tiers: DiscountTier[];
}

interface PrintOptionItem {
  id: string;
  name: string;
  size?: string;
  pricePerPc: number;
  active: boolean;
}

interface PrintTypeConfig {
  id: string;
  key?: string;
  name: string;
  active?: boolean;
  enabled?: boolean;
  pricePerPiece?: number;
  options?: PrintOptionItem[];
}

interface StorePrintOption {
  id: string;
  group: string;
  label: string;
  unitPrice: number;
}

function flattenPrintOptions(raw: PrintTypeConfig[]): StorePrintOption[] {
  const result: StorePrintOption[] = [];
  for (const pt of raw) {
    if (Array.isArray(pt.options)) {
      if (pt.active === false) continue;
      if (pt.key === "none") {
        result.push({ id: "none", group: "No Print", label: pt.name || "No Print", unitPrice: 0 });
        continue;
      }
      for (const opt of pt.options) {
        if (!opt.active) continue;
        result.push({
          id: opt.id,
          group: pt.name,
          label: opt.size ? `${opt.name} (${opt.size})` : opt.name,
          unitPrice: Number(opt.pricePerPc),
        });
      }
    } else if (pt.enabled) {
      result.push({
        id: pt.id,
        group: pt.name,
        label: pt.name,
        unitPrice: Number(pt.pricePerPiece ?? 0),
      });
    }
  }
  return result;
}

function buildBulkPricing(basePrice: number, config?: StoredDiscountConfig) {
  if (!config || !config.active) {
    return [{ minQty: 1, price: basePrice }];
  }
  const sorted = [...config.tiers]
    .filter((t) => t.active !== false)
    .sort((a, b) => a.minQty - b.minQty);
  if (sorted.length === 0) {
    return [{ minQty: 1, price: basePrice }];
  }
  const hasOne = sorted.some((t) => t.minQty <= 1);
  const result = hasOne ? [] : [{ minQty: 1, price: basePrice }];
  for (const t of sorted) {
    const tierPrice =
      typeof t.pricePerPc === "number"
        ? Math.min(Number(t.pricePerPc), basePrice)
        : Math.round(basePrice * (1 - (t.discountPercent ?? 0) / 100));
    result.push({ minQty: t.minQty, price: tierPrice });
  }
  return result;
}

function formatProduct(
  row: typeof products.$inferSelect,
  discountMap: Map<string, StoredDiscountConfig>,
  printMap: Map<string, StorePrintOption[]>,
  ratingMap: Map<string, { avg: number; count: number }>,
) {
  const price = Number(row.price);
  const mrp = row.mrp ? Number(row.mrp) : price;
  const discountPercent = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const pairKey = `${row.categoryId ?? ""}::${row.subcategoryId ?? ""}`;
  const discountConfig = discountMap.get(pairKey);
  const printOptions = printMap.get(pairKey) ?? [];
  const ratingInfo = ratingMap.get(String(row.id)) ?? { avg: 0, count: 0 };

  return {
    id: row.id,
    kind: row.kind,
    code: row.code,
    slug: row.slug ?? row.code.toLowerCase(),
    name: row.name,
    category: row.categoryId ?? "exclusive",
    subCategory: row.subcategoryId ?? "",
    material: row.material,
    price,
    mrp,
    discountPercent,
    rating: Number(ratingInfo.avg.toFixed(1)),
    ratingCount: ratingInfo.count,
    images: (row.imageKeys ?? []).map(publicImageUrl),
    description: row.description,
    sizes: row.sizes ?? ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
    colors: row.colors ?? [],
    overview: row.overview,
    washCare: row.washCare ?? [],
    designGuidelines: row.designGuidelines ?? [],
    bulkPricing: buildBulkPricing(price, discountConfig),
    printOptions,
    isNew: row.isNew,
    isBestSeller: row.isBestSeller,
    isExclusive: row.kind === "exclusive",
    stock: row.stock,
    createdAt: row.createdAt,
  };
}

storeRouter.get("/config", async (_req, res, next) => {
  try {
    const db = getDb();
    const [settingsRow] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1));
    const allPrint = await db.select().from(printSettings);
    const allDiscounts = await db.select().from(discountConfigs);

    res.json({
      categories: STORE_CATEGORIES,
      storeSettings: {
        storeName: settingsRow?.storeName ?? "Incarnation",
        deliveryFee: settingsRow ? Number(settingsRow.deliveryFee) : 79,
        freeDeliveryThreshold: settingsRow ? Number(settingsRow.freeDeliveryThreshold) : 999,
        lowStockAlert: settingsRow?.lowStockAlert ?? 25,
      },
            printSettings: allPrint.map((p) => ({
        categoryId: p.categoryId,
        subcategoryId: p.subcategoryId,
        printTypes: flattenPrintOptions((p.printTypes as PrintTypeConfig[]) ?? []),
      })),
      discountConfigs: allDiscounts.map((d) => ({
        categoryId: d.categoryId,
        subcategoryId: d.subcategoryId,
        active: d.active,
        tiers: (d.tiers as DiscountTier[]) ?? [],
      })),
    });
  } catch (err) {
    next(err);
  }
});

storeRouter.get("/products", async (req, res, next) => {
  try {
    const db = getDb();
    const {
      category,
      sub,
      exclusive,
      search,
      material,
      min,
      max,
      sort = "newest",
      page = "1",
      pageSize = "24",
    } = req.query as Record<string, string | undefined>;

    const conditions = [isNull(products.deletedAt), eq(products.active, true)];

    if (exclusive === "true") {
      conditions.push(eq(products.kind, "exclusive"));
    } else if (category) {
      conditions.push(eq(products.categoryId, category));
    }

    if (sub) {
      conditions.push(eq(products.subcategoryId, sub));
    }
    if (material) {
      conditions.push(eq(products.material, material));
    }
    if (min && !Number.isNaN(Number(min))) {
      conditions.push(gte(products.price, min));
    }
    if (max && !Number.isNaN(Number(max))) {
      conditions.push(lte(products.price, max));
    }
    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      conditions.push(
        sql`(lower(${products.name}) like ${q} or lower(${products.code}) like ${q} or lower(${products.description}) like ${q})`,
      );
    }

    const [allDiscounts, allPrint, reviewAgg, rows] = await Promise.all([
      db.select().from(discountConfigs),
      db.select().from(printSettings),
      db
        .select({
          productId: reviews.productId,
          avg: sql<number>`coalesce(avg(${reviews.rating}), 0)::float`,
          count: sql<number>`count(*)::int`,
        })
        .from(reviews)
        .where(eq(reviews.status, "approved"))
        .groupBy(reviews.productId),
      db
        .select()
        .from(products)
        .where(and(...conditions))
        .orderBy(desc(products.createdAt)),
    ]);

       const discountMap = new Map<string, StoredDiscountConfig>();
    for (const d of allDiscounts) {
      discountMap.set(`${d.categoryId}::${d.subcategoryId}`, {
        active: d.active,
        tiers: (d.tiers as DiscountTier[]) ?? [],
      });
    }

    const printMap = new Map<string, StorePrintOption[]>();
    for (const p of allPrint) {
      printMap.set(
        `${p.categoryId}::${p.subcategoryId}`,
        flattenPrintOptions((p.printTypes as PrintTypeConfig[]) ?? []),
      );
    }

    const ratingMap = new Map<string, { avg: number; count: number }>();
    for (const r of reviewAgg) {
      ratingMap.set(String(r.productId), { avg: Number(r.avg), count: Number(r.count) });
    }

    let items = rows.map((r) => formatProduct(r, discountMap, printMap, ratingMap));

    if (sort === "price-asc") {
      items.sort((a, b) => a.price - b.price);
    } else if (sort === "price-desc") {
      items.sort((a, b) => b.price - a.price);
    } else if (sort === "rating") {
      items.sort((a, b) => b.rating - a.rating);
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const sizeNum = Math.min(100, Math.max(1, Number(pageSize) || 24));
    const total = items.length;
    const paged = items.slice((pageNum - 1) * sizeNum, pageNum * sizeNum);

    res.json({ items: paged, total, page: pageNum, pageSize: sizeNum });
  } catch (err) {
    next(err);
  }
});

storeRouter.get("/products/:slug", async (req, res, next) => {
  try {
    const db = getDb();
    const { slug } = req.params;
    const normalized = slug.toLowerCase();

    const [row] = await db
      .select()
      .from(products)
      .where(
        and(
          isNull(products.deletedAt),
          eq(products.active, true),
          sql`(lower(${products.slug}) = ${normalized} or lower(${products.code}) = ${normalized} or ${products.id}::text = ${slug})`,
        ),
      )
      .limit(1);

    if (!row) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Product not found" } });
      return;
    }

    const [allDiscounts, allPrint, reviewAgg] = await Promise.all([
      db.select().from(discountConfigs),
      db.select().from(printSettings),
      db
        .select({
          productId: reviews.productId,
          avg: sql<number>`coalesce(avg(${reviews.rating}), 0)::float`,
          count: sql<number>`count(*)::int`,
        })
        .from(reviews)
        .where(and(eq(reviews.status, "approved"), eq(reviews.productId, row.id)))
        .groupBy(reviews.productId),
    ]);

       const discountMap = new Map<string, StoredDiscountConfig>();
    for (const d of allDiscounts) {
      discountMap.set(`${d.categoryId}::${d.subcategoryId}`, {
        active: d.active,
        tiers: (d.tiers as DiscountTier[]) ?? [],
      });
    }

    const printMap = new Map<string, StorePrintOption[]>();
    for (const p of allPrint) {
      printMap.set(
        `${p.categoryId}::${p.subcategoryId}`,
        flattenPrintOptions((p.printTypes as PrintTypeConfig[]) ?? []),
      );
    }
    const ratingMap = new Map<string, { avg: number; count: number }>();
    for (const r of reviewAgg) {
      ratingMap.set(String(r.productId), { avg: Number(r.avg), count: Number(r.count) });
    }

    res.json({ item: formatProduct(row, discountMap, printMap, ratingMap) });
  } catch (err) {
    next(err);
  }
});

storeRouter.get("/coupons", async (_req, res, next) => {
  try {
    const db = getDb();
    const now = new Date().toISOString();
    const rows = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.active, true), lte(coupons.validFrom, now), gte(coupons.validTo, now)));

    res.json({
      items: rows.map((c) => ({
        id: c.id,
        code: c.code,
        type: c.type === "fixed" ? "flat" : "percent",
        value: Number(c.value),
        maxDiscount: c.maxDiscount ? Number(c.maxDiscount) : undefined,
        minOrder: Number(c.minOrderAmount),
        minQty: c.minQty ?? undefined,
        firstOrderOnly: c.firstOrderOnly,
        desc: c.description || (c.type === "fixed" ? `Flat ₹${c.value} off` : `${c.value}% off`),
        expiry: c.validTo,
        active: c.active,
      })),
    });
  } catch (err) {
    next(err);
  }
});
