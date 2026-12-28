import { Router } from "express";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { orderFiles, orderItems, orders, orderStatusHistory, payments, printSettings, products } from "../../db/schema.js";
import { getDb, getPool } from "../db/index.js";
import { getEnv } from "../env.js";
import { invalidateCache } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";
import { getS3Client } from "../storage/s3.js";

const FULFILMENT_STAGES = [
  "Order Placed",
  "Confirmed",
  "In Production",
  "Quality Check",
  "Dispatched",
  "Delivered",
] as const;

const statusUpdateSchema = z.object({
  status: z.enum(FULFILMENT_STAGES),
  note: z.string().trim().max(500).optional(),
});

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

ordersRouter.get("/", async (req, res, next) => {
  try {
    const search = (req.query["search"] as string | undefined)?.trim();
    const status = req.query["status"] as string | undefined;
    const customerId = req.query["customerId"] as string | undefined;
    const from = req.query["from"] as string | undefined;
    const to = req.query["to"] as string | undefined;
    const page = Math.max(1, Number(req.query["page"] ?? 1));
    const pageSizeRaw = Number(req.query["pageSize"] ?? 10);
    const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : 10;
    const sortBy = (req.query["sortBy"] as string | undefined) ?? "createdAt";
    const sortDir = req.query["sortDir"] === "asc" ? "asc" : "desc";

    const db = getDb();
    const conditions = [];
    if (status) conditions.push(eq(orders.status, status));
    if (customerId) conditions.push(eq(orders.customerId, customerId));
    if (from) conditions.push(gte(orders.createdAt, from));
    if (to) conditions.push(lte(orders.createdAt, to));
    if (search) {
      conditions.push(
        or(
          ilike(orders.orderNumber, `%${search}%`),
          ilike(orders.customerName, `%${search}%`),
          ilike(orders.customerEmail, `%${search}%`),
          ilike(orders.customerPhone, `%${search}%`),
        )!,
      );
    }

    const whereClause = conditions.length ? and(...conditions) : undefined;
    const sortCol =
      sortBy === "orderNumber"
        ? orders.orderNumber
        : sortBy === "totalAmount"
          ? orders.totalAmount
          : sortBy === "status"
            ? orders.status
            : orders.createdAt;
    const orderExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const [totalRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(orders)
      .where(whereClause);

    const rows = await db
      .select()
      .from(orders)
      .where(whereClause)
      .orderBy(orderExpr, desc(orders.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    const orderIds = rows.map((o) => String(o.id));
    const itemRows =
      orderIds.length > 0
        ? await db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds))
        : [];
    const itemsByOrder = new Map<string, typeof itemRows>();
    for (const it of itemRows) {
      const key = String(it.orderId);
      const arr = itemsByOrder.get(key) ?? [];
      arr.push(it);
      itemsByOrder.set(key, arr);
    }

    const env = getEnv();
    const s3Base = env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");

    res.json({
      items: rows.map((o) => {
        const lineItems = itemsByOrder.get(String(o.id)) ?? [];
        const first = lineItems[0];
        const qty = lineItems.reduce((sum, it) => sum + Number(it.quantity ?? 0), 0);
        const extra = lineItems.length > 1 ? ` +${lineItems.length - 1} more` : "";
        const cust = (first?.customization ?? {}) as Record<string, unknown>;
        const printIds = Array.isArray(cust.printOptionIds) ? cust.printOptionIds : [];
        return {
          ...o,
          id: String(o.id),
          customerId: String(o.customerId),
          productName: first ? `${first.productName}${extra}` : "Order",
          productCode: first?.productCode ?? "—",
          productImage: first?.productImageKey
            ? `${s3Base}/${env.S3_BUCKET_PRODUCT_IMAGES}/${first.productImageKey}`
            : undefined,
          quantity: qty,
          customization: {
            printTypeName:
              typeof cust.printTypeName === "string"
                ? cust.printTypeName
                : printIds.length > 0 && !printIds.includes("none")
                  ? printIds.join(", ")
                  : "Standard / None",
          },
          subtotal: Number(o.subtotal),
          bulkDiscountRate: Number(o.bulkDiscountRate),
          bulkDiscountAmount: Number(o.bulkDiscountAmount),
          couponDiscountAmount: Number(o.couponDiscountAmount),
          printCostTotal: Number(o.printCostTotal),
          taxableAmount: Number(o.taxableAmount),
          gstRate: Number(o.gstRate),
          gstAmount: Number(o.gstAmount),
          totalAmount: Number(o.totalAmount),
        };
      }),
      total: totalRow?.total ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const db = getDb();

    const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!order) throw new HttpError(404, "NOT_FOUND", "Order not found");

    const [items, history, [payment], files] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, id)),
      db.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, id)).orderBy(asc(orderStatusHistory.at)),
      db.select().from(payments).where(eq(payments.orderId, id)).limit(1),
      db.select().from(orderFiles).where(eq(orderFiles.orderId, id)),
    ]);

    res.json({
      item: {
        ...order,
        id: String(order.id),
        customerId: String(order.customerId),
        subtotal: Number(order.subtotal),
        bulkDiscountRate: Number(order.bulkDiscountRate),
        bulkDiscountAmount: Number(order.bulkDiscountAmount),
        couponDiscountAmount: Number(order.couponDiscountAmount),
        printCostTotal: Number(order.printCostTotal),
        taxableAmount: Number(order.taxableAmount),
        gstRate: Number(order.gstRate),
        gstAmount: Number(order.gstAmount),
        totalAmount: Number(order.totalAmount),
      },
           items: await (async () => {
        const env = getEnv();
        const s3Base = env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");
        const allPrint = await db.select().from(printSettings);
        const prodIds = items.map((it) => it.productId).filter(Boolean) as never[];
        const prodRows = prodIds.length > 0 ? await db.select().from(products).where(inArray(products.id, prodIds)) : [];
        const prodMap = new Map(prodRows.map((p) => [String(p.id), p]));

        return items.map((it) => {
          const prod = it.productId ? prodMap.get(String(it.productId)) : undefined;
          const cust = (it.customization ?? {}) as Record<string, unknown>;
         const printIds = Array.isArray(cust["printOptionIds"]) ? (cust["printOptionIds"] as string[]) : [];
          const ps = allPrint.find(
            (p) => p.categoryId === (prod?.categoryId ?? it.categoryId) && p.subcategoryId === prod?.subcategoryId,
          );
          const printOptions: { id: string; name: string; pricePerPc: number }[] = [];
          if (ps && Array.isArray(ps.printTypes)) {
            for (const pt of ps.printTypes as { name: string; options?: { id: string; name: string; size?: string; pricePerPc: number }[] }[]) {
              for (const opt of pt.options ?? []) {
                if (printIds.includes(opt.id)) {
                  printOptions.push({
                    id: opt.id,
                    name: opt.size ? `${pt.name} - ${opt.name} (${opt.size})` : `${pt.name} - ${opt.name}`,
                    pricePerPc: Number(opt.pricePerPc ?? 0),
                  });
                }
              }
            }
          }
          return {
            ...it,
            id: String(it.id),
            orderId: String(it.orderId),
            productId: it.productId ? String(it.productId) : null,
            unitPrice: Number(it.unitPrice),
            printUnitPrice: Number(it.printUnitPrice),
            image: it.productImageKey ? `${s3Base}/${env.S3_BUCKET_PRODUCT_IMAGES}/${it.productImageKey}` : undefined,
            subcategoryId: prod?.subcategoryId ?? null,
            mrp: prod?.mrp ? Number(prod.mrp) : Number(it.unitPrice),
            printOptions,
          };
        });
      })(),
      history: history.map((h) => ({ ...h, id: String(h.id), orderId: String(h.orderId) })),
      payment: payment
        ? {
            ...payment,
            id: String(payment.id),
            orderId: String(payment.orderId),
            customerId: String(payment.customerId),
            amount: Number(payment.amount),
            amountPaid: Number(payment.amountPaid),
          }
        : null,
      files: files.map((f) => ({ ...f, id: String(f.id), orderId: String(f.orderId) })),
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post("/:id/status", async (req, res, next) => {
  const client = await getPool().connect();
  try {
    const id = req.params["id"]!;
    const body = statusUpdateSchema.parse(req.body);

    await client.query("BEGIN");
    const locked = await client.query<{ id: string; status: string }>(
      "SELECT id, status FROM orders WHERE id = $1 FOR UPDATE",
      [id],
    );
    const existing = locked.rows[0];
    if (!existing) {
      await client.query("ROLLBACK");
      throw new HttpError(404, "NOT_FOUND", "Order not found");
    }
    if (existing.status === "Cancelled") {
      await client.query("ROLLBACK");
      throw new HttpError(400, "ORDER_CANCELLED", "Cannot change status of a cancelled order");
    }

    await client.query("UPDATE orders SET status = $1, updated_at = now() WHERE id = $2", [body.status, id]);
    await client.query(
      "INSERT INTO order_status_history (order_id, status, note, updated_by) VALUES ($1, $2, $3, $4)",
      [id, body.status, body.note ?? null, req.authUser!.email],
    );
    await client.query("COMMIT");

    invalidateCache("badges");
    invalidateCache("dashboard");
    invalidateCache("reports");

    res.json({ ok: true, status: body.status });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

ordersRouter.get("/:id/files/:fileId/download", async (req, res, next) => {
  try {
    const orderId = req.params["id"]!;
    const fileId = req.params["fileId"]!;
    const db = getDb();

    const [file] = await db
      .select()
      .from(orderFiles)
      .where(and(eq(orderFiles.id, fileId), eq(orderFiles.orderId, orderId)))
      .limit(1);
    if (!file) throw new HttpError(404, "NOT_FOUND", "Order file not found");

    const env = getEnv();
    const url = await getSignedUrl(
      getS3Client(),
      new GetObjectCommand({
        Bucket: env.S3_BUCKET_ORDER_FILES,
        Key: file.objectKey,
        ResponseContentDisposition: `attachment; filename="${file.name.replace(/"/g, "")}"`,
      }),
      { expiresIn: 300 },
    );

    res.json({ downloadUrl: url });
  } catch (err) {
    next(err);
  }
});
