import { Router } from "express";
import { desc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { coupons, orders } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

const couponSchema = z.object({
  code: z.string().trim().min(1).max(64),
  type: z.enum(["percentage", "fixed"]),
  value: z.number().positive(),
  minOrderAmount: z.number().nonnegative().default(0),
  maxDiscount: z.number().positive().nullable().optional(),
  usageLimit: z.number().int().positive().nullable().optional(),
  validFrom: z.string().min(1),
  validTo: z.string().min(1),
  active: z.boolean().default(true),
});

function computeCouponState(c: typeof coupons.$inferSelect, usageCount: number): string {
  if (!c.active) return "inactive";
  const now = Date.now();
  if (now < new Date(c.validFrom).getTime()) return "scheduled";
  if (now > new Date(c.validTo).getTime()) return "expired";
  if (c.usageLimit !== null && usageCount >= c.usageLimit) return "exhausted";
  return "active";
}

export const couponsRouter = Router();
couponsRouter.use(requireAuth);

couponsRouter.get("/", async (_req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));

    const usages = await db
      .select({
        code: sql<string>`upper(${orders.couponCode})`,
        count: sql<number>`count(*)::int`,
      })
      .from(orders)
      .where(andNotCancelled())
      .groupBy(sql`upper(${orders.couponCode})`);

    const usageMap = new Map<string, number>();
    for (const u of usages) {
      if (u.code) usageMap.set(u.code, u.count);
    }

    const items = rows.map((c) => {
      const usageCount = usageMap.get(c.code.toUpperCase()) ?? 0;
      return {
        id: String(c.id),
        code: c.code,
        type: c.type as "percentage" | "fixed",
        value: Number(c.value),
        minOrderAmount: Number(c.minOrderAmount),
        maxDiscount: c.maxDiscount !== null ? Number(c.maxDiscount) : null,
        usageLimit: c.usageLimit,
        validFrom: c.validFrom,
        validTo: c.validTo,
        active: c.active,
        usageCount,
        state: computeCouponState(c, usageCount),
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      };
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

function andNotCancelled() {
  return sql`${orders.couponCode} is not null and ${ne(orders.status, "Cancelled")}`;
}

couponsRouter.post("/", async (req, res, next) => {
  try {
    const body = couponSchema.parse(req.body);
    const db = getDb();

    const [dup] = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(eq(sql`upper(${coupons.code})`, body.code.toUpperCase()))
      .limit(1);
    if (dup) {
      throw new HttpError(409, "DUPLICATE_CODE", "Coupon code already exists", { field: "code" });
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code: body.code.toUpperCase(),
        type: body.type,
        value: body.value.toFixed(2),
        minOrderAmount: body.minOrderAmount.toFixed(2),
        maxDiscount: body.maxDiscount != null ? body.maxDiscount.toFixed(2) : null,
        usageLimit: body.usageLimit ?? null,
        validFrom: body.validFrom,
        validTo: body.validTo,
        active: body.active,
      })
      .returning();

    res.status(201).json({ item: { ...created!, id: String(created!.id) } });
  } catch (err) {
    next(err);
  }
});

couponsRouter.patch("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const body = couponSchema.partial().parse(req.body);
    const db = getDb();

    if (body.code !== undefined) {
      const [dup] = await db
        .select({ id: coupons.id })
        .from(coupons)
        .where(sql`upper(${coupons.code}) = ${body.code.toUpperCase()} and ${coupons.id} <> ${id}`)
        .limit(1);
      if (dup) {
        throw new HttpError(409, "DUPLICATE_CODE", "Coupon code already exists", { field: "code" });
      }
    }

    const [updated] = await db
      .update(coupons)
      .set({
        ...(body.code !== undefined ? { code: body.code.toUpperCase() } : {}),
        ...(body.type !== undefined ? { type: body.type } : {}),
        ...(body.value !== undefined ? { value: body.value.toFixed(2) } : {}),
        ...(body.minOrderAmount !== undefined ? { minOrderAmount: body.minOrderAmount.toFixed(2) } : {}),
        ...(body.maxDiscount !== undefined
          ? { maxDiscount: body.maxDiscount != null ? body.maxDiscount.toFixed(2) : null }
          : {}),
        ...(body.usageLimit !== undefined ? { usageLimit: body.usageLimit } : {}),
        ...(body.validFrom !== undefined ? { validFrom: body.validFrom } : {}),
        ...(body.validTo !== undefined ? { validTo: body.validTo } : {}),
        ...(body.active !== undefined ? { active: body.active } : {}),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(coupons.id, id))
      .returning();

    if (!updated) throw new HttpError(404, "NOT_FOUND", "Coupon not found");
    res.json({ item: { ...updated, id: String(updated.id) } });
  } catch (err) {
    next(err);
  }
});

couponsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const db = getDb();
    const [deleted] = await db.delete(coupons).where(eq(coupons.id, id)).returning({ id: coupons.id });
    if (!deleted) throw new HttpError(404, "NOT_FOUND", "Coupon not found");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
