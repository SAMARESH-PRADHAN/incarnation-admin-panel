import { Router } from "express";
import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { customers, orders, payments, products } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

const EXPORT_CAP = 10_000;

export const exportsRouter = Router();
exportsRouter.use(requireAuth);

exportsRouter.get("/:entity", async (req, res, next) => {
  try {
    const entity = req.params["entity"];
    const status = req.query["status"] as string | undefined;
    const from = req.query["from"] as string | undefined;
    const to = req.query["to"] as string | undefined;
    const db = getDb();

    if (entity === "orders") {
      const conds = [];
      if (status) conds.push(eq(orders.status, status));
      if (from) conds.push(gte(orders.createdAt, from));
      if (to) conds.push(lte(orders.createdAt, to));
      const rows = await db
        .select()
        .from(orders)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(orders.createdAt))
        .limit(EXPORT_CAP);
      res.json({ items: rows.map((r) => ({ ...r, id: String(r.id), customerId: String(r.customerId) })) });
      return;
    }

    if (entity === "customers") {
      const conds = [];
      if (status) conds.push(eq(customers.status, status));
      const rows = await db
        .select()
        .from(customers)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(customers.registeredAt))
        .limit(EXPORT_CAP);
      res.json({ items: rows.map((r) => ({ ...r, id: String(r.id) })) });
      return;
    }

    if (entity === "payments") {
      const conds = [];
      if (status) conds.push(eq(payments.status, status));
      if (from) conds.push(gte(payments.transactionDate, from));
      if (to) conds.push(lte(payments.transactionDate, to));
      const rows = await db
        .select()
        .from(payments)
        .where(conds.length ? and(...conds) : undefined)
        .orderBy(desc(payments.transactionDate))
        .limit(EXPORT_CAP);
      res.json({
        items: rows.map((r) => ({ ...r, id: String(r.id), orderId: String(r.orderId), customerId: String(r.customerId) })),
      });
      return;
    }

    if (entity === "products") {
      const rows = await db
        .select()
        .from(products)
        .where(isNull(products.deletedAt))
        .orderBy(desc(products.createdAt))
        .limit(EXPORT_CAP);
      res.json({ items: rows.map((r) => ({ ...r, id: String(r.id) })) });
      return;
    }

    throw new HttpError(400, "INVALID_EXPORT", "Unsupported export entity");
  } catch (err) {
    next(err);
  }
});
