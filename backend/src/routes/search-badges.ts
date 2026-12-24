import { Router } from "express";
import { and, ilike, isNull, or, sql } from "drizzle-orm";
import { customers, orders, products, reviews } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { getCached, setCached } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";

export const searchRouter = Router();
searchRouter.use(requireAuth);

searchRouter.get("/", async (req, res, next) => {
  try {
    const q = ((req.query["q"] as string | undefined) ?? "").trim();
    if (q.length < 2) {
      res.json({ orders: [], products: [], customers: [] });
      return;
    }

    const db = getDb();
    const pattern = `%${q}%`;

    const [orderRows, productRows, customerRows] = await Promise.all([
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          customerName: orders.customerName,
          status: orders.status,
          totalAmount: orders.totalAmount,
        })
        .from(orders)
        .where(
          or(
            ilike(orders.orderNumber, pattern),
            ilike(orders.customerName, pattern),
            ilike(orders.customerEmail, pattern),
          )!,
        )
        .limit(10),
      db
        .select({
          id: products.id,
          kind: products.kind,
          code: products.code,
          name: products.name,
        })
        .from(products)
        .where(and(isNull(products.deletedAt), or(ilike(products.name, pattern), ilike(products.code, pattern))!))
        .limit(10),
      db
        .select({
          id: customers.id,
          name: customers.name,
          email: customers.email,
          company: customers.company,
        })
        .from(customers)
        .where(
          or(
            ilike(customers.name, pattern),
            ilike(customers.email, pattern),
            ilike(customers.company, pattern),
          )!,
        )
        .limit(10),
    ]);

    res.json({
      orders: orderRows.map((o) => ({ ...o, id: String(o.id), totalAmount: Number(o.totalAmount) })),
      products: productRows.map((p) => ({ ...p, id: String(p.id) })),
      customers: customerRows.map((c) => ({ ...c, id: String(c.id) })),
    });
  } catch (err) {
    next(err);
  }
});

export const badgesRouter = Router();
badgesRouter.use(requireAuth);

badgesRouter.get("/", async (_req, res, next) => {
  try {
    const cached = getCached<{ pendingOrders: number; pendingReviews: number }>("badges:all");
    if (cached) {
      res.json(cached);
      return;
    }

    const db = getDb();
    const [[ord], [rev]] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .where(or(sql`${orders.status} = 'Order Placed'`, sql`${orders.status} = 'Confirmed'`)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(reviews)
        .where(sql`${reviews.status} = 'pending'`),
    ]);

    const payload = {
      pendingOrders: ord?.count ?? 0,
      pendingReviews: rev?.count ?? 0,
    };
    setCached("badges:all", payload);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});
