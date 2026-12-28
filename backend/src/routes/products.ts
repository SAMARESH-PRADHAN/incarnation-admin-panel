import { Router } from "express";
import { and, asc, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { products } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { invalidateCache } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";
import { getProductImageUrl } from "../storage/s3.js";

const overviewItemSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
});

const productBodySchema = z.object({
  kind: z.enum(["standard", "exclusive"]),
  code: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  categoryId: z.string().trim().min(1).nullable().optional(),
  subcategoryId: z.string().trim().min(1).nullable().optional(),
  description: z.string().default(""),
   mrp: z.number().nonnegative().nullable().optional(),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative().default(0),
  active: z.boolean().default(true),
  overview: z.array(overviewItemSchema).default([]),
  washCare: z.array(z.string()).default([]),
  designGuidelines: z.array(z.string()).default([]),
  imageKeys: z.array(z.string().min(1)).max(4).default([]),
});

function serializeProduct(row: typeof products.$inferSelect) {
  return {
    id: String(row.id),
    kind: row.kind as "standard" | "exclusive",
    code: row.code,
    name: row.name,
    categoryId: row.categoryId,
    subcategoryId: row.subcategoryId,
    description: row.description,
        mrp: row.mrp ? Number(row.mrp) : Number(row.price),
    price: Number(row.price),
    stock: row.stock,
    active: row.active,
    overview: row.overview,
    washCare: row.washCare,
    designGuidelines: row.designGuidelines,
    imageKeys: row.imageKeys,
    images: row.imageKeys.map(getProductImageUrl),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const productsRouter = Router();
productsRouter.use(requireAuth);

productsRouter.get("/options", async (req, res, next) => {
  try {
    const kind = req.query["kind"] as string | undefined;
    const db = getDb();
    const conditions = [isNull(products.deletedAt)];
    if (kind === "standard" || kind === "exclusive") {
      conditions.push(eq(products.kind, kind));
    }
    const rows = await db
      .select({
        id: products.id,
        name: products.name,
        code: products.code,
        kind: products.kind,
      })
      .from(products)
      .where(and(...conditions))
      .orderBy(asc(products.name));
    res.json({ items: rows.map((r) => ({ ...r, id: String(r.id) })) });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/stats", async (req, res, next) => {
  try {
    const kind = req.query["kind"] as string | undefined;
    const db = getDb();
    const conditions = [isNull(products.deletedAt)];
    if (kind === "standard" || kind === "exclusive") {
      conditions.push(eq(products.kind, kind));
    }
    const [row] = await db
      .select({
        total: sql<number>`count(*)::int`,
        active: sql<number>`count(*) filter (where ${products.active} = true)::int`,
        inactive: sql<number>`count(*) filter (where ${products.active} = false)::int`,
        lowStock: sql<number>`count(*) filter (where ${products.stock} <= 25)::int`,
      })
      .from(products)
      .where(and(...conditions));
    res.json(row ?? { total: 0, active: 0, inactive: 0, lowStock: 0 });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/", async (req, res, next) => {
  try {
    const kind = req.query["kind"] as string | undefined;
    const search = (req.query["search"] as string | undefined)?.trim();
    const categoryId = req.query["categoryId"] as string | undefined;
    const subcategoryId = req.query["subcategoryId"] as string | undefined;
    const status = req.query["status"] as string | undefined;
    const page = Math.max(1, Number(req.query["page"] ?? 1));
    const pageSizeRaw = Number(req.query["pageSize"] ?? 10);
    const pageSize = [10, 20, 50].includes(pageSizeRaw) ? pageSizeRaw : 10;
    const sortBy = (req.query["sortBy"] as string | undefined) ?? "createdAt";
    const sortDir = req.query["sortDir"] === "asc" ? "asc" : "desc";

    const db = getDb();
    const baseConditions = [isNull(products.deletedAt)];
    if (kind === "standard" || kind === "exclusive") {
      baseConditions.push(eq(products.kind, kind));
    }
    if (categoryId) baseConditions.push(eq(products.categoryId, categoryId));
    if (subcategoryId) baseConditions.push(eq(products.subcategoryId, subcategoryId));
    if (search) {
      baseConditions.push(or(ilike(products.name, `%${search}%`), ilike(products.code, `%${search}%`))!);
    }

    const filteredConditions = [...baseConditions];
    if (status === "active") filteredConditions.push(eq(products.active, true));
    if (status === "inactive") filteredConditions.push(eq(products.active, false));

    const sortCol =
      sortBy === "name"
        ? products.name
        : sortBy === "code"
          ? products.code
          : sortBy === "price"
            ? products.price
            : sortBy === "stock"
              ? products.stock
              : products.createdAt;
    const orderExpr = sortDir === "asc" ? asc(sortCol) : desc(sortCol);

    const [counts] = await db
      .select({
        activeCount: sql<number>`count(*) filter (where ${products.active} = true)::int`,
        inactiveCount: sql<number>`count(*) filter (where ${products.active} = false)::int`,
      })
      .from(products)
      .where(and(...baseConditions));

    const [totalRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(products)
      .where(and(...filteredConditions));

    const rows = await db
      .select()
      .from(products)
      .where(and(...filteredConditions))
      .orderBy(orderExpr, desc(products.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    res.json({
      items: rows.map(serializeProduct),
      total: totalRow?.total ?? 0,
      activeCount: counts?.activeCount ?? 0,
      inactiveCount: counts?.inactiveCount ?? 0,
      page,
      pageSize,
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const [row] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, req.params["id"]!), isNull(products.deletedAt)))
      .limit(1);
    if (!row) throw new HttpError(404, "NOT_FOUND", "Product not found");
    res.json({ item: serializeProduct(row) });
  } catch (err) {
    next(err);
  }
});

productsRouter.post("/", async (req, res, next) => {
  try {
    const body = productBodySchema.parse(req.body);
    if (body.kind === "standard" && (!body.categoryId || !body.subcategoryId)) {
      throw new HttpError(400, "VALIDATION_ERROR", "Category and subcategory are required for standard products");
    }

    const db = getDb();
    const [dup] = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.kind, body.kind),
          eq(sql`lower(${products.code})`, body.code.toLowerCase()),
          isNull(products.deletedAt),
        ),
      )
      .limit(1);

    if (dup) {
      throw new HttpError(409, "DUPLICATE_CODE", "Product code already exists", { field: "code" });
    }

    const [created] = await db
      .insert(products)
      .values({
        kind: body.kind,
        code: body.code,
        name: body.name,
        categoryId: body.kind === "standard" ? (body.categoryId ?? null) : null,
        subcategoryId: body.kind === "standard" ? (body.subcategoryId ?? null) : null,
        description: body.description,
           mrp: body.mrp != null ? body.mrp.toFixed(2) : null,
        price: body.price.toFixed(2),
        stock: body.stock,
        active: body.active,
        overview: body.overview,
        washCare: body.washCare,
        designGuidelines: body.designGuidelines,
        imageKeys: body.imageKeys,
      })
      .returning();

    invalidateCache("discounts");
    res.status(201).json({ item: serializeProduct(created!) });
  } catch (err) {
    next(err);
  }
});

productsRouter.patch("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const body = productBodySchema.partial().parse(req.body);
    const db = getDb();

    const [existing] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .limit(1);
    if (!existing) throw new HttpError(404, "NOT_FOUND", "Product not found");

    const nextKind = body.kind ?? (existing.kind as "standard" | "exclusive");
    const nextCode = body.code ?? existing.code;

    if (body.code !== undefined || body.kind !== undefined) {
      const [dup] = await db
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.kind, nextKind),
            eq(sql`lower(${products.code})`, nextCode.toLowerCase()),
            isNull(products.deletedAt),
            sql`${products.id} <> ${id}`,
          ),
        )
        .limit(1);
      if (dup) {
        throw new HttpError(409, "DUPLICATE_CODE", "Product code already exists", { field: "code" });
      }
    }

    const [updated] = await db
      .update(products)
      .set({
        ...(body.kind !== undefined ? { kind: body.kind } : {}),
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.categoryId !== undefined ? { categoryId: body.categoryId } : {}),
        ...(body.subcategoryId !== undefined ? { subcategoryId: body.subcategoryId } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
                ...(body.mrp !== undefined ? { mrp: body.mrp != null ? body.mrp.toFixed(2) : null } : {}),
        ...(body.price !== undefined ? { price: body.price.toFixed(2) } : {}),
        ...(body.stock !== undefined ? { stock: body.stock } : {}),
        ...(body.active !== undefined ? { active: body.active } : {}),
        ...(body.overview !== undefined ? { overview: body.overview } : {}),
        ...(body.washCare !== undefined ? { washCare: body.washCare } : {}),
        ...(body.designGuidelines !== undefined ? { designGuidelines: body.designGuidelines } : {}),
        ...(body.imageKeys !== undefined ? { imageKeys: body.imageKeys } : {}),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(products.id, id))
      .returning();

    invalidateCache("discounts");
    res.json({ item: serializeProduct(updated!) });
  } catch (err) {
    next(err);
  }
});

productsRouter.patch("/:id/status", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const { active } = z.object({ active: z.boolean() }).parse(req.body);
    const db = getDb();
    const [updated] = await db
      .update(products)
      .set({ active, updatedAt: new Date().toISOString() })
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();
    if (!updated) throw new HttpError(404, "NOT_FOUND", "Product not found");
    res.json({ item: serializeProduct(updated) });
  } catch (err) {
    next(err);
  }
});

productsRouter.delete("/:id", async (req, res, next) => {
  try {
    const id = req.params["id"]!;
    const db = getDb();
    const [deleted] = await db
      .update(products)
      .set({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning({ id: products.id });
    if (!deleted) throw new HttpError(404, "NOT_FOUND", "Product not found");
    invalidateCache("discounts");
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
