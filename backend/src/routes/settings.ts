import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { adminUsers, storeSettings } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { getCached, invalidateCache, setCached } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";

const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  gstRate: z.number().min(0).max(100).optional(),
  lowStockAlert: z.number().int().nonnegative().optional(),
  adminName: z.string().trim().min(1).max(120).optional(),
  adminEmail: z.string().email().optional(),
});

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get("/", async (req, res, next) => {
  try {
    const cacheKey = `settings:${req.authUser!.id}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const db = getDb();
    const [row] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
    const payload = {
      storeName: row?.storeName ?? "Incarnation",
      gstRate: row ? Number(row.gstRate) : 18,
      lowStockAlert: row?.lowStockAlert ?? 25,
      adminName: req.authUser!.name,
      adminEmail: req.authUser!.email,
    };

    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch("/", async (req, res, next) => {
  try {
    const body = updateSettingsSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();

    if (body.storeName !== undefined || body.gstRate !== undefined || body.lowStockAlert !== undefined) {
      await db
        .insert(storeSettings)
        .values({
          id: 1,
          storeName: body.storeName ?? "Incarnation",
          gstRate: (body.gstRate ?? 18).toFixed(2),
          lowStockAlert: body.lowStockAlert ?? 25,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: storeSettings.id,
          set: {
            ...(body.storeName !== undefined ? { storeName: body.storeName } : {}),
            ...(body.gstRate !== undefined ? { gstRate: body.gstRate.toFixed(2) } : {}),
            ...(body.lowStockAlert !== undefined ? { lowStockAlert: body.lowStockAlert } : {}),
            updatedAt: now,
          },
        });
    }

    if (body.adminName !== undefined || body.adminEmail !== undefined) {
      await db
        .update(adminUsers)
        .set({
          ...(body.adminName !== undefined ? { name: body.adminName } : {}),
          ...(body.adminEmail !== undefined ? { email: body.adminEmail.toLowerCase() } : {}),
          updatedAt: now,
        })
        .where(eq(adminUsers.id, req.authUser!.id));
    }

    invalidateCache("settings:");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
