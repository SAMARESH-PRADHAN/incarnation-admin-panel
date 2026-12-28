import { Router } from "express";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { discountConfigs, products } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { getCached, invalidateCache, setCached } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";

const tierSchema = z.object({
  id: z.string().min(1),
  minQty: z.number().int().positive(),
  maxQty: z.number().int().positive().nullable(),
  pricePerPc: z.number().nonnegative(),
  active: z.boolean(),
});

const upsertSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  active: z.boolean().default(true),
  tiers: z.array(tierSchema),
});

export const discountsRouter = Router();
discountsRouter.use(requireAuth);

discountsRouter.get("/", async (_req, res, next) => {
  try {
    const cached = getCached<unknown[]>("discounts:all");
    if (cached) {
      res.json({ items: cached });
      return;
    }

    const db = getDb();
    const configs = await db.select().from(discountConfigs);
    const basePrices = await db
      .select({
        categoryId: products.categoryId,
        subcategoryId: products.subcategoryId,
        basePrice: sql<string>`min(${products.price})`,
      })
      .from(products)
      .where(and(eq(products.kind, "standard"), isNull(products.deletedAt)))
      .groupBy(products.categoryId, products.subcategoryId);

    const priceMap = new Map<string, number>();
    for (const bp of basePrices) {
      if (bp.categoryId && bp.subcategoryId) {
        priceMap.set(`${bp.categoryId}:${bp.subcategoryId}`, Number(bp.basePrice));
      }
    }

    const items = configs.map((c) => ({
      ...c,
      id: String(c.id),
      basePrice: priceMap.get(`${c.categoryId}:${c.subcategoryId}`) ?? null,
    }));

    setCached("discounts:all", items);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

discountsRouter.put("/", async (req, res, next) => {
  try {
    const body = upsertSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();

    const [existing] = await db
      .select()
      .from(discountConfigs)
      .where(
        and(eq(discountConfigs.categoryId, body.categoryId), eq(discountConfigs.subcategoryId, body.subcategoryId)),
      )
      .limit(1);

      const [saved] = existing
      ? await db
          .update(discountConfigs)
          .set({ active: body.active, tiers: body.tiers, updatedAt: now })
          .where(eq(discountConfigs.id, existing.id))
          .returning()
      : await db
          .insert(discountConfigs)
          .values({
            categoryId: body.categoryId,
            subcategoryId: body.subcategoryId,
            active: body.active,
            tiers: body.tiers,
          })
          .returning();

    invalidateCache("discounts");
    res.json({ item: { ...saved!, id: String(saved!.id) } });
  } catch (err) {
    next(err);
  }
});
