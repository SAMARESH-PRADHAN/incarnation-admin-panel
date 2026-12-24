import { Router } from "express";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { reviews } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { invalidateCache } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

export const reviewsRouter = Router();
reviewsRouter.use(requireAuth);

reviewsRouter.get("/summary", async (_req, res, next) => {
  try {
    const db = getDb();
    const [row] = await db
      .select({
        total: sql<number>`count(*)::int`,
        pending: sql<number>`count(*) filter (where ${reviews.status} = 'pending')::int`,
        approved: sql<number>`count(*) filter (where ${reviews.status} = 'approved')::int`,
        rejected: sql<number>`count(*) filter (where ${reviews.status} = 'rejected')::int`,
        avgRating: sql<number>`coalesce(round(avg(${reviews.rating})::numeric, 2), 0)::float`,
      })
      .from(reviews);
    res.json(row ?? { total: 0, pending: 0, approved: 0, rejected: 0, avgRating: 0 });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.get("/", async (req, res, next) => {
  try {
    const status = req.query["status"] as string | undefined;
    const rating = req.query["rating"] ? Number(req.query["rating"]) : undefined;
    const page = Math.max(1, Number(req.query["page"] ?? 1));
    const pageSizeRaw = Number(req.query["pageSize"] ?? 10);
    const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : 10;
    const sortDir = req.query["sortDir"] === "asc" ? "asc" : "desc";

    const db = getDb();
    const conditions = [];
    if (status) conditions.push(eq(reviews.status, status));
    if (rating && rating >= 1 && rating <= 5) conditions.push(eq(reviews.rating, rating));

    const whereClause = conditions.length ? and(...conditions) : undefined;
    const orderExpr = sortDir === "asc" ? asc(reviews.createdAt) : desc(reviews.createdAt);

    const [totalRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(reviews)
      .where(whereClause);

    const rows = await db
      .select()
      .from(reviews)
      .where(whereClause)
      .orderBy(orderExpr, desc(reviews.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      items: rows.map((r) => ({
        ...r,
        id: String(r.id),
        customerId: String(r.customerId),
        productId: String(r.productId),
        orderId: String(r.orderId),
      })),
      total: totalRow?.total ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.patch("/:id/status", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const { status } = z.object({ status: z.enum(["pending", "approved", "rejected"]) }).parse(req.body);
    const db = getDb();
    const [updated] = await db
      .update(reviews)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(reviews.id, id))
      .returning();
    if (!updated) throw new HttpError(404, "NOT_FOUND", "Review not found");
    invalidateCache("badges");
    res.json({ item: { ...updated, id: String(updated.id) } });
  } catch (err) {
    next(err);
  }
});

reviewsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const db = getDb();
    const [deleted] = await db.delete(reviews).where(eq(reviews.id, id)).returning({ id: reviews.id });
    if (!deleted) throw new HttpError(404, "NOT_FOUND", "Review not found");
    invalidateCache("badges");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
