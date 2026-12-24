import { Router } from "express";
import { and, asc, desc, eq, gte, ilike, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { payments } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { invalidateCache } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

const updatePaymentStatusSchema = z.object({
  status: z.enum(["paid", "pending", "partial", "refunded", "failed"]),
  amountPaid: z.number().nonnegative().optional(),
});

export const paymentsRouter = Router();
paymentsRouter.use(requireAuth);

paymentsRouter.get("/", async (req, res, next) => {
  try {
    const status = req.query["status"] as string | undefined;
    const method = req.query["method"] as string | undefined;
    const search = (req.query["search"] as string | undefined)?.trim();
    const from = req.query["from"] as string | undefined;
    const to = req.query["to"] as string | undefined;
    const page = Math.max(1, Number(req.query["page"] ?? 1));
    const pageSizeRaw = Number(req.query["pageSize"] ?? 10);
    const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : 10;
    const sortBy = (req.query["sortBy"] as string | undefined) ?? "transactionDate";
    const sortDir = req.query["sortDir"] === "asc" ? "asc" : "desc";

    const db = getDb();
    const conditions = [];
    if (status) conditions.push(eq(payments.status, status));
    if (method) conditions.push(eq(payments.method, method));
    if (from) conditions.push(gte(payments.transactionDate, from));
    if (to) conditions.push(lte(payments.transactionDate, to));
    if (search) conditions.push(ilike(payments.reference, `%${search}%`));

    const whereClause = conditions.length ? and(...conditions) : undefined;
    const sortCol =
      sortBy === "amount"
        ? payments.amount
        : sortBy === "status"
          ? payments.status
          : payments.transactionDate;
    const orderExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const [totalRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(payments)
      .where(whereClause);

    const rows = await db
      .select()
      .from(payments)
      .where(whereClause)
      .orderBy(orderExpr, desc(payments.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      items: rows.map((p) => ({
        ...p,
        id: String(p.id),
        orderId: String(p.orderId),
        customerId: String(p.customerId),
        amount: Number(p.amount),
        amountPaid: Number(p.amountPaid),
      })),
      total: totalRow?.total ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.patch("/:id/status", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const body = updatePaymentStatusSchema.parse(req.body);
    const db = getDb();

    const [updated] = await db
      .update(payments)
      .set({
        status: body.status,
        ...(body.amountPaid !== undefined ? { amountPaid: body.amountPaid.toFixed(2) } : {}),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(payments.id, id))
      .returning();

    if (!updated) throw new HttpError(404, "NOT_FOUND", "Payment not found");
    invalidateCache("dashboard");
    invalidateCache("reports");

    res.json({
      item: {
        ...updated,
        id: String(updated.id),
        orderId: String(updated.orderId),
        customerId: String(updated.customerId),
        amount: Number(updated.amount),
        amountPaid: Number(updated.amountPaid),
      },
    });
  } catch (err) {
    next(err);
  }
});
