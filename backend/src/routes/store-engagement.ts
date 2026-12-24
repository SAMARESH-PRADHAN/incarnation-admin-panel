import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/index.js";
import {
  contactMessages,
  customers,
  orderItems,
  orders,
  quoteRequests,
  reviews,
} from "../../db/schema.js";
import { requireCustomerAuth } from "../middleware/customer-auth.js";

export const storeEngagementRouter = Router();

storeEngagementRouter.post("/quotes", async (req, res, next) => {
  try {
    const parsed = z
      .object({
        name: z.string().trim().min(2),
        company: z.string().trim().default(""),
        email: z.string().trim().email(),
        phone: z.string().trim().min(10).max(15),
        category: z.string().trim().default(""),
        quantity: z.number().int().min(1).default(1),
        notes: z.string().trim().default(""),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid quote request" } });
      return;
    }

    const db = getDb();
    const [item] = await db.insert(quoteRequests).values(parsed.data).returning();
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

storeEngagementRouter.post("/contact", async (req, res, next) => {
  try {
    const parsed = z
      .object({
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
        phone: z.string().trim().default(""),
        subject: z.string().trim().default(""),
        message: z.string().trim().min(5),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid contact message" } });
      return;
    }

    const db = getDb();
    const [item] = await db.insert(contactMessages).values(parsed.data).returning();
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

storeEngagementRouter.get("/reviews/:productId", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        userName: customers.name,
      })
      .from(reviews)
      .innerJoin(customers, eq(reviews.customerId, customers.id))
      .where(and(eq(reviews.productId, req.params.productId as never), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.createdAt));

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>;
    let sum = 0;
    for (const r of rows) {
      distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
      sum += r.rating;
    }

    res.json({
      items: rows,
      total: rows.length,
      avgRating: rows.length > 0 ? Number((sum / rows.length).toFixed(1)) : 0,
      distribution,
    });
  } catch (err) {
    next(err);
  }
});

storeEngagementRouter.post("/reviews", requireCustomerAuth, async (req, res, next) => {
  try {
    const parsed = z
      .object({
        productId: z.string(),
        orderId: z.string(),
        rating: z.number().int().min(1).max(5),
        title: z.string().trim().min(2).max(120),
        comment: z.string().trim().min(10).max(2000),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid review payload" } });
      return;
    }

    const db = getDb();
    const customerId = req.customer!.id;
    const { productId, orderId, rating, title, comment } = parsed.data;

    const [delivered] = await db
      .select({ id: orders.id })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .where(
        and(
          eq(orders.id, orderId as never),
          eq(orders.customerId, customerId),
          eq(orders.status, "Delivered"),
          eq(orderItems.productId, productId as never),
        ),
      )
      .limit(1);

    if (!delivered) {
      res.status(403).json({
        error: {
          code: "DELIVERED_ORDER_REQUIRED",
          message: "You can only review products from delivered orders",
        },
      });
      return;
    }

    const [item] = await db
      .insert(reviews)
      .values({
        customerId,
        productId,
        orderId,
        rating,
        title,
        comment,
        status: "pending",
      })
      .returning();

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});
