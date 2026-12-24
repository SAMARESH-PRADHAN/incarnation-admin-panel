import { Router } from "express";
import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { customers, orders } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

export const customersRouter = Router();
customersRouter.use(requireAuth);

customersRouter.get("/", async (req, res, next) => {
  try {
    const search = (req.query["search"] as string | undefined)?.trim();
    const status = req.query["status"] as string | undefined;
    const page = Math.max(1, Number(req.query["page"] ?? 1));
    const pageSizeRaw = Number(req.query["pageSize"] ?? 10);
    const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : 10;
    const sortBy = (req.query["sortBy"] as string | undefined) ?? "registeredAt";
    const sortDir = req.query["sortDir"] === "asc" ? "asc" : "desc";

    const db = getDb();
    const conditions = [];
    if (status === "active" || status === "inactive") conditions.push(eq(customers.status, status));
    if (search) {
      conditions.push(
        or(
          ilike(customers.name, `%${search}%`),
          ilike(customers.email, `%${search}%`),
          ilike(customers.phone, `%${search}%`),
          ilike(customers.company, `%${search}%`),
        )!,
      );
    }

    const whereClause = conditions.length ? and(...conditions) : undefined;
    const sortCol =
      sortBy === "name"
        ? customers.name
        : sortBy === "totalSpent"
          ? customers.totalSpent
          : sortBy === "ordersCount"
            ? customers.ordersCount
            : customers.registeredAt;
    const orderExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const [totalRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(customers)
      .where(whereClause);

    const rows = await db
      .select()
      .from(customers)
      .where(whereClause)
      .orderBy(orderExpr, desc(customers.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      items: rows.map((c) => ({
        ...c,
        id: String(c.id),
        totalSpent: Number(c.totalSpent),
      })),
      total: totalRow?.total ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    next(err);
  }
});

customersRouter.get("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const db = getDb();
    const [customer] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
    if (!customer) throw new HttpError(404, "NOT_FOUND", "Customer not found");

    const customerOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.customerId, id))
      .orderBy(desc(orders.createdAt))
      .limit(50);

    res.json({
      item: {
        ...customer,
        id: String(customer.id),
        totalSpent: Number(customer.totalSpent),
      },
      orders: customerOrders.map((o) => ({
        ...o,
        id: String(o.id),
        customerId: String(o.customerId),
        totalAmount: Number(o.totalAmount),
      })),
    });
  } catch (err) {
    next(err);
  }
});
