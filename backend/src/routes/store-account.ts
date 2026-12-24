import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/index.js";
import { cartItems, customerAddresses, wishlists } from "../../db/schema.js";
import { requireCustomerAuth } from "../middleware/customer-auth.js";

export const storeAccountRouter = Router();
storeAccountRouter.use(requireCustomerAuth);

const addressSchema = z.object({
  label: z.string().trim().min(1).default("Home"),
  name: z.string().trim().min(2),
  phone: z.string().trim().min(10).max(15),
  line1: z.string().trim().min(3),
  line2: z.string().trim().default(""),
  landmark: z.string().trim().default(""),
  city: z.string().trim().min(2),
  state: z.string().trim().min(2),
  pincode: z.string().trim().min(6).max(6),
  isDefault: z.boolean().default(false),
});

storeAccountRouter.get("/addresses", async (req, res, next) => {
  try {
    const db = getDb();
    const items = await db
      .select()
      .from(customerAddresses)
      .where(eq(customerAddresses.customerId, req.customer!.id))
      .orderBy(desc(customerAddresses.isDefault), desc(customerAddresses.createdAt));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.post("/addresses", async (req, res, next) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid address" } });
      return;
    }
    const db = getDb();
    const customerId = req.customer!.id;

    if (parsed.data.isDefault) {
      await db
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(eq(customerAddresses.customerId, customerId));
    }

    const [item] = await db
      .insert(customerAddresses)
      .values({ ...parsed.data, customerId })
      .returning();

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.patch("/cart/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        sizes: z.record(z.string(), z.number().int().min(0)).optional(),
        note: z.string().optional(),
        printOptions: z.array(z.string()).optional(),
      })
      .parse(req.body);

    const db = getDb();
    const [item] = await db
      .update(cartItems)
      .set({ ...body, updatedAt: new Date().toISOString() })
      .where(and(eq(cartItems.id, req.params.id as never), eq(cartItems.customerId, req.customer!.id)))
      .returning();

    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Cart item not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.patch("/addresses/:id", async (req, res, next) => {
  try {
    const parsed = addressSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid address" } });
      return;
    }
    const db = getDb();
    const customerId = req.customer!.id;

    if (parsed.data.isDefault) {
      await db
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(eq(customerAddresses.customerId, customerId));
    }

    const [item] = await db
      .update(customerAddresses)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(and(eq(customerAddresses.id, req.params.id as never), eq(customerAddresses.customerId, customerId)))
      .returning();

    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Address not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.patch("/addresses/:id/default", async (req, res, next) => {
  try {
    const db = getDb();
    const customerId = req.customer!.id;
    const { id } = req.params;

    await db
      .update(customerAddresses)
      .set({ isDefault: false })
      .where(eq(customerAddresses.customerId, customerId));

    const [item] = await db
      .update(customerAddresses)
      .set({ isDefault: true, updatedAt: new Date().toISOString() })
      .where(and(eq(customerAddresses.id, id as never), eq(customerAddresses.customerId, customerId)))
      .returning();

    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Address not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.delete("/addresses/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const deleted = await db
      .delete(customerAddresses)
      .where(
        and(
          eq(customerAddresses.id, req.params.id as never),
          eq(customerAddresses.customerId, req.customer!.id),
        ),
      )
      .returning({ id: customerAddresses.id });

    if (deleted.length === 0) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Address not found" } });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.get("/wishlist", async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db
      .select({ productId: wishlists.productId })
      .from(wishlists)
      .where(eq(wishlists.customerId, req.customer!.id));
    res.json({ ids: rows.map((r) => String(r.productId)) });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.post("/wishlist/merge", async (req, res, next) => {
  try {
    const ids = z.array(z.string()).parse(req.body?.ids ?? []);
    const db = getDb();
    const customerId = req.customer!.id;

    for (const productId of ids) {
      await db
        .insert(wishlists)
        .values({ customerId, productId })
        .onConflictDoNothing();
    }

    const rows = await db
      .select({ productId: wishlists.productId })
      .from(wishlists)
      .where(eq(wishlists.customerId, customerId));
    res.json({ ids: rows.map((r) => String(r.productId)) });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.post("/wishlist/:productId", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .insert(wishlists)
      .values({ customerId: req.customer!.id, productId: req.params.productId })
      .onConflictDoNothing();
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.delete("/wishlist/:productId", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .delete(wishlists)
      .where(
        and(
          eq(wishlists.customerId, req.customer!.id),
          eq(wishlists.productId, req.params.productId),
        ),
      );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.get("/cart", async (req, res, next) => {
  try {
    const db = getDb();
    const items = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.customerId, req.customer!.id))
      .orderBy(desc(cartItems.createdAt));
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.post("/cart", async (req, res, next) => {
  try {
    const body = z
      .object({
        productId: z.string(),
        sizes: z.record(z.string(), z.number().int().min(0)),
        note: z.string().default(""),
        printOptions: z.array(z.string()).default([]),
        artwork: z.any().nullable().optional(),
      })
      .parse(req.body);

    const db = getDb();
    const [item] = await db
      .insert(cartItems)
      .values({
        customerId: req.customer!.id,
        productId: body.productId,
        sizes: body.sizes,
        note: body.note,
        printOptions: body.printOptions,
        artwork: body.artwork ?? null,
      })
      .returning();

    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.patch("/cart/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        sizes: z.record(z.string(), z.number().int().min(0)).optional(),
        note: z.string().optional(),
        printOptions: z.array(z.string()).optional(),
      })
      .parse(req.body);

    const db = getDb();
    const [item] = await db
      .update(cartItems)
      .set({ ...body, updatedAt: new Date().toISOString() })
      .where(and(eq(cartItems.id, req.params.id as never), eq(cartItems.customerId, req.customer!.id)))
      .returning();

    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Cart item not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.patch("/addresses/:id", async (req, res, next) => {
  try {
    const parsed = addressSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid address" } });
      return;
    }
    const db = getDb();
    const customerId = req.customer!.id;

    if (parsed.data.isDefault) {
      await db
        .update(customerAddresses)
        .set({ isDefault: false })
        .where(eq(customerAddresses.customerId, customerId));
    }

    const [item] = await db
      .update(customerAddresses)
      .set({ ...parsed.data, updatedAt: new Date().toISOString() })
      .where(and(eq(customerAddresses.id, req.params.id as never), eq(customerAddresses.customerId, customerId)))
      .returning();

    if (!item) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Address not found" } });
      return;
    }
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.delete("/cart/:id", async (req, res, next) => {
  try {
    const db = getDb();
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, req.params.id as never), eq(cartItems.customerId, req.customer!.id)));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

storeAccountRouter.delete("/cart", async (req, res, next) => {
  try {
    const db = getDb();
    await db.delete(cartItems).where(eq(cartItems.customerId, req.customer!.id));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
