import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/index.js";
import { contactMessages, quoteRequests } from "../../db/schema.js";
import { requireAuth } from "../middleware/auth.js";

export const adminEngagementRouter = Router();
adminEngagementRouter.use(requireAuth);

adminEngagementRouter.get("/quotes", async (_req, res, next) => {
  try {
    const db = getDb();
    const items = await db.select().from(quoteRequests).orderBy(desc(quoteRequests.createdAt));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminEngagementRouter.patch("/quotes/:id/status", async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(["new", "contacted", "quoted", "closed"]) }).parse(req.body);
    const db = getDb();
    const [item] = await db
      .update(quoteRequests)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(quoteRequests.id, req.params.id as never))
      .returning();
    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Quote not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

adminEngagementRouter.get("/messages", async (_req, res, next) => {
  try {
    const db = getDb();
    const items = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminEngagementRouter.patch("/messages/:id/status", async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(["new", "read", "replied", "closed"]) }).parse(req.body);
    const db = getDb();
    const [item] = await db
      .update(contactMessages)
      .set({ status, updatedAt: new Date().toISOString() })
      .where(eq(contactMessages.id, req.params.id as never))
      .returning();
    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Message not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});
