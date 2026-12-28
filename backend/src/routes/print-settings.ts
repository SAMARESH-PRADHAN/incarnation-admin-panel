import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { printSettings } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { getCached, invalidateCache, setCached } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";

const printOptionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  size: z.string().optional(),
  pricePerPc: z.number().nonnegative(),
  active: z.boolean(),
});

const printTypeSchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1),
  name: z.string().min(1),
  active: z.boolean(),
  options: z.array(printOptionSchema),
});

const upsertSchema = z.object({
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1),
  printTypes: z.array(printTypeSchema),
});

export const printSettingsRouter = Router();
printSettingsRouter.use(requireAuth);

printSettingsRouter.get("/", async (_req, res, next) => {
  try {
    const cached = getCached<unknown[]>("print-settings:all");
    if (cached) {
      res.json({ items: cached });
      return;
    }
    const db = getDb();
    const rows = await db.select().from(printSettings);
    const items = rows.map((r) => ({ ...r, id: String(r.id) }));
    setCached("print-settings:all", items);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

printSettingsRouter.put("/", async (req, res, next) => {
  try {
    const body = upsertSchema.parse(req.body);
    const db = getDb();
    const now = new Date().toISOString();

    const [existing] = await db
      .select()
      .from(printSettings)
      .where(and(eq(printSettings.categoryId, body.categoryId), eq(printSettings.subcategoryId, body.subcategoryId)))
      .limit(1);

    const [saved] = existing
      ? await db
          .update(printSettings)
          .set({ printTypes: body.printTypes, updatedAt: now })
          .where(eq(printSettings.id, existing.id))
          .returning()
      : await db
          .insert(printSettings)
          .values({
            categoryId: body.categoryId,
            subcategoryId: body.subcategoryId,
            printTypes: body.printTypes,
          })
          .returning();

    invalidateCache("print-settings");
    res.json({ item: { ...saved!, id: String(saved!.id) } });
  } catch (err) {
    next(err);
  }
});
