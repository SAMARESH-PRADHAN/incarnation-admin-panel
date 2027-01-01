import crypto from "node:crypto";
import { Router } from "express";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/index.js";
import {
  cartItems,
  coupons,
  discountConfigs,
  orderFiles,
  orderItems,
  orders,
  orderStatusHistory,
  payments,
  printSettings,
  products,
   reviews,
  storeSettings,
} from "../../db/schema.js";
import { getEnv } from "../env.js";
import { requireCustomerAuth } from "../middleware/customer-auth.js";
import { getS3Client } from "../storage/s3.js";

export const storeOrdersRouter = Router();
storeOrdersRouter.use(requireCustomerAuth);

const presignArtworkSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
  fileName: z.string().trim().min(1).max(200),
});

storeOrdersRouter.post("/artwork/presign", async (req, res, next) => {
  try {
    const parsed = presignArtworkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Invalid artwork metadata" } });
      return;
    }

    const env = getEnv();
    const extMap: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "application/pdf": "pdf",
    };
    const ext = extMap[parsed.data.contentType] ?? "bin";
    const objectKey = `artwork/${req.customer!.id}/${crypto.randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET_ORDER_FILES,
      Key: objectKey,
      ContentType: parsed.data.contentType,
    });

    const uploadUrl = await getSignedUrl(getS3Client(), command, { expiresIn: 300 });
    res.json({ uploadUrl, objectKey });
  } catch (err) {
    next(err);
  }
});

const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
  shippingAddress: z.record(z.string(), z.unknown()),
  billingAddress: z.record(z.string(), z.unknown()).optional(),
  paymentMethod: z.enum(["UPI", "Bank Transfer", "Card", "Cheque", "Cash"]),
  couponCode: z.string().trim().optional(),
    notes: z.string().trim().max(1000).optional(),
   razorpayPaymentId: z.string().trim().optional(),
  paymentPlan: z.enum(["full", "half"]).default("full"),
  items: z
    .array(
      z.object({
        productId: z.string(),
        sizes: z.record(z.string(), z.number().int().min(0)),
        printOptionIds: z.array(z.string()).default([]),
        note: z.string().default(""),
        artwork: z
          .object({
            name: z.string(),
            mimeType: z.string(),
            objectKey: z.string(),
            sizeBytes: z.number().int().nonnegative(),
          })
          .nullable()
          .optional(),
      }),
    )
    .min(1),
});

interface DiscountTier {
  id?: string;
  minQty: number;
  maxQty?: number | null;
  pricePerPc?: number;
  discountPercent?: number;
  active?: boolean;
}

interface StoredDiscountConfig {
  active: boolean;
  tiers: DiscountTier[];
}

interface PrintOptionItem {
  id: string;
  name: string;
  size?: string;
  pricePerPc: number;
  active: boolean;
}

interface PrintTypeConfig {
  id: string;
  key?: string;
  name: string;
  active?: boolean;
  enabled?: boolean;
  pricePerPiece?: number;
  options?: PrintOptionItem[];
}

interface StorePrintOption {
  id: string;
  group: string;
  label: string;
  unitPrice: number;
}

function flattenPrintOptions(raw: PrintTypeConfig[]): StorePrintOption[] {
  const result: StorePrintOption[] = [];
  for (const pt of raw) {
    if (Array.isArray(pt.options)) {
      if (pt.active === false) continue;
      if (pt.key === "none") {
        result.push({ id: "none", group: "No Print", label: pt.name || "No Print", unitPrice: 0 });
        continue;
      }
      for (const opt of pt.options) {
        if (!opt.active) continue;
        result.push({
          id: opt.id,
          group: pt.name,
          label: opt.size ? `${opt.name} (${opt.size})` : opt.name,
          unitPrice: Number(opt.pricePerPc),
        });
      }
    } else if (pt.enabled) {
      result.push({
        id: pt.id,
        group: pt.name,
        label: pt.name,
        unitPrice: Number(pt.pricePerPiece ?? 0),
      });
    }
  }
  return result;
}

function gstRateFor(unitPrice: number): number {
  return unitPrice <= 1000 ? 5 : 12;
}

storeOrdersRouter.post("/", async (req, res, next) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid order payload", details: parsed.error.flatten() },
      });
      return;
    }

    const db = getDb();
    const customer = req.customer!;
    const { idempotencyKey, shippingAddress, billingAddress, paymentMethod, couponCode, notes, items } =
      parsed.data;

    if (idempotencyKey) {
      const [existing] = await db
        .select()
        .from(orders)
        .where(and(eq(orders.idempotencyKey, idempotencyKey), eq(orders.customerId, customer.id)))
        .limit(1);
      if (existing) {
        res.status(200).json({ item: existing, idempotent: true });
        return;
      }
    }

    const [settingsRow] = await db.select().from(storeSettings).where(eq(storeSettings.id, 1));
    const deliveryFee = settingsRow ? Number(settingsRow.deliveryFee) : 79;
    const freeThreshold = settingsRow ? Number(settingsRow.freeDeliveryThreshold) : 999;

    const [allDiscounts, allPrint] = await Promise.all([
      db.select().from(discountConfigs),
      db.select().from(printSettings),
    ]);

     const discountMap = new Map<string, StoredDiscountConfig>();
    for (const d of allDiscounts) {
      discountMap.set(`${d.categoryId}::${d.subcategoryId}`, {
        active: d.active,
        tiers: (d.tiers as DiscountTier[]) ?? [],
      });
    }
    const printMap = new Map<string, StorePrintOption[]>();
    for (const p of allPrint) {
      printMap.set(
        `${p.categoryId}::${p.subcategoryId}`,
        flattenPrintOptions((p.printTypes as PrintTypeConfig[]) ?? []),
      );
    }

    let subtotal = 0;
    let printCostTotal = 0;
    let totalQty = 0;
    let gstBeforeCoupon = 0;

    const preparedItems: {
      product: typeof products.$inferSelect;
      qty: number;
      unitPrice: number;
      printUnitPrice: number;
      sizes: Record<string, number>;
      note: string;
      printOptionIds: string[];
            artwork?: { name: string; mimeType: string; objectKey: string; sizeBytes: number } | null | undefined;
    }[] = [];

    for (const line of items) {
      const qty = Object.values(line.sizes).reduce((sum, n) => sum + n, 0);
      if (qty <= 0) {
        res.status(400).json({ error: { code: "INVALID_QTY", message: "Item quantity must be > 0" } });
        return;
      }

      const [product] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, line.productId as never), isNull(products.deletedAt), eq(products.active, true)))
        .limit(1);

      if (!product) {
        res.status(404).json({ error: { code: "PRODUCT_NOT_FOUND", message: `Product ${line.productId} not found` } });
        return;
      }
      if (product.stock < qty) {
        res.status(409).json({
          error: { code: "OUT_OF_STOCK", message: `Insufficient stock for ${product.name}` },
        });
        return;
      }

            const basePrice = Number(product.price);
      const pairKey = `${product.categoryId ?? ""}::${product.subcategoryId ?? ""}`;
      const discountConfig = discountMap.get(pairKey);
      let unitPrice = basePrice;
      if (discountConfig?.active) {
        const tiers = [...discountConfig.tiers]
          .filter((t) => t.active !== false)
          .sort((a, b) => b.minQty - a.minQty);
        const matchedTier = tiers.find(
          (t) => qty >= t.minQty && (t.maxQty == null || qty <= t.maxQty),
        );
        if (matchedTier) {
          unitPrice =
            typeof matchedTier.pricePerPc === "number"
              ? Math.min(Number(matchedTier.pricePerPc), basePrice)
              : Math.round(basePrice * (1 - (matchedTier.discountPercent ?? 0) / 100));
        }
      }

      const availablePrint = printMap.get(pairKey) ?? [];
      let printUnitPrice = 0;
      if (product.kind !== "exclusive" && !line.printOptionIds.includes("none")) {
        for (const optId of new Set(line.printOptionIds)) {
          const found = availablePrint.find((pt) => pt.id === optId);
          if (found) printUnitPrice += found.unitPrice;
        }
      }

      const lineSubtotal = unitPrice * qty;
      const linePrint = printUnitPrice * qty;
      subtotal += lineSubtotal;
      printCostTotal += linePrint;
      totalQty += qty;
      gstBeforeCoupon += (lineSubtotal * gstRateFor(unitPrice)) / 100;

      preparedItems.push({
        product,
        qty,
        unitPrice,
        printUnitPrice,
        sizes: line.sizes,
        note: line.note,
        printOptionIds: line.printOptionIds,
        artwork: line.artwork,
      });
    }

    let couponDiscountAmount = 0;
    let appliedCouponCode: string | null = null;

    if (couponCode) {
      const now = new Date().toISOString();
      const [coupon] = await db
        .select()
        .from(coupons)
        .where(
          and(
            sql`upper(${coupons.code}) = ${couponCode.toUpperCase()}`,
            eq(coupons.active, true),
            lte(coupons.validFrom, now),
            gte(coupons.validTo, now),
          ),
        )
        .limit(1);

      if (!coupon) {
        res.status(400).json({ error: { code: "INVALID_COUPON", message: "Coupon is invalid or expired" } });
        return;
      }
      if (subtotal < Number(coupon.minOrderAmount)) {
        res.status(400).json({
          error: { code: "COUPON_MIN_ORDER", message: `Minimum order ₹${coupon.minOrderAmount} required` },
        });
        return;
      }
      if (coupon.minQty && totalQty < coupon.minQty) {
        res.status(400).json({
          error: { code: "COUPON_MIN_QTY", message: `Minimum ${coupon.minQty} items required` },
        });
        return;
      }

      appliedCouponCode = coupon.code;
      if (coupon.type === "fixed") {
        couponDiscountAmount = Math.min(Number(coupon.value), subtotal);
      } else {
        const raw = (subtotal * Number(coupon.value)) / 100;
        const capped = coupon.maxDiscount ? Math.min(raw, Number(coupon.maxDiscount)) : raw;
        couponDiscountAmount = Math.min(Math.round(capped), subtotal);
      }
    }
 const itemsTotal = subtotal + printCostTotal;
      const taxableAmount = Math.max(0, itemsTotal - couponDiscountAmount);
    const gstRatio = subtotal > 0 ? taxableAmount / subtotal : 0;
    const gstAmount = Math.round(taxableAmount * 0.05);
    const shippingFee = totalQty === 0 || taxableAmount >= freeThreshold ? 0 : deliveryFee;
    const totalAmount = taxableAmount + gstAmount;

    const orderNumber = `INC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const [createdOrder] = await db.transaction(async (tx) => {
      const [ord] = await tx
        .insert(orders)
        .values({
          orderNumber,
          idempotencyKey: idempotencyKey ?? null,
          customerId: customer.id,
          customerName: customer.name,
          customerEmail: customer.email,
          customerPhone: customer.phone,
          shippingAddress,
          billingAddress: billingAddress ?? shippingAddress,
          status: "Order Placed",
          couponCode: appliedCouponCode,
          subtotal: subtotal.toFixed(2),
          bulkDiscountRate: "0",
          bulkDiscountAmount: "0",
          couponDiscountAmount: couponDiscountAmount.toFixed(2),
          printCostTotal: printCostTotal.toFixed(2),
          taxableAmount: taxableAmount.toFixed(2),
          gstRate: "5",
          gstAmount: gstAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          notes: notes ?? null,
        })
        .returning();

      for (const item of preparedItems) {
        await tx.insert(orderItems).values({
          orderId: String(ord.id),
          productId: String(item.product.id),
          productName: item.product.name,
          productCode: item.product.code,
          productImageKey: item.product.imageKeys?.[0] ?? null,
          categoryId: item.product.categoryId,
          quantity: item.qty,
          unitPrice: item.unitPrice.toFixed(2),
          printUnitPrice: item.printUnitPrice.toFixed(2),
          sizes: item.sizes,
          customization: { note: item.note, printOptionIds: item.printOptionIds },
        });

        await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.qty}` })
          .where(eq(products.id, item.product.id));

        if (item.artwork?.objectKey) {
          await tx.insert(orderFiles).values({
            orderId: String(ord.id),
            name: item.artwork.name,
            kind: "artwork",
            mimeType: item.artwork.mimeType,
            objectKey: item.artwork.objectKey,
            sizeBytes: item.artwork.sizeBytes,
          });
        }
      }

      await tx.insert(orderStatusHistory).values({
        orderId: String(ord.id),
        status: "Order Placed",
        updatedBy: "Customer",
        note: "Order placed via storefront",
      });

         const isPaid = Boolean(parsed.data.razorpayPaymentId);
   const isHalf = parsed.data.paymentPlan === "half";
   const paidAmt = isPaid ? (isHalf ? Math.round(totalAmount * 0.5) : totalAmount) : 0;
   await tx.insert(payments).values({
     orderId: String(ord.id),
     customerId: customer.id,
     amount: totalAmount.toFixed(2),
     amountPaid: paidAmt.toFixed(2),
     method: paymentMethod,
      status: !isPaid ? "pending" : isHalf ? "partial" : "paid",
     reference: parsed.data.razorpayPaymentId ?? null,
   });

      await tx.delete(cartItems).where(eq(cartItems.customerId, customer.id));

      return [ord];
    });

    res.status(201).json({ item: createdOrder });
  } catch (err) {
    next(err);
  }
});

storeOrdersRouter.get("/", async (req, res, next) => {
  try {
    const db = getDb();
    const list = await db
      .select()
      .from(orders)
      .where(eq(orders.customerId, req.customer!.id))
      .orderBy(desc(orders.createdAt));

    if (list.length === 0) {
      res.json({ items: [] });
      return;
    }

    const orderIds = list.map((o) => o.id as never);
    const [allItems, allReviews, allPayments] = await Promise.all([
   db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
   db.select({ orderId: reviews.orderId, productId: reviews.productId }).from(reviews).where(inArray(reviews.orderId, orderIds)),
   db.select({ orderId: payments.orderId, status: payments.status, amountPaid: payments.amountPaid }).from(payments).where(inArray(payments.orderId, orderIds)),
 ]);
 const payByOrder = new Map(allPayments.map((p) => [String(p.orderId), p]));

//      const allPayments = await db
//    .select({ orderId: payments.orderId, status: payments.status, amountPaid: payments.amountPaid })
//    .from(payments)
//    .where(inArray(payments.orderId, orderIds));
//  const payByOrder = new Map(allPayments.map((p) => [String(p.orderId), p]));

    const reviewedByOrder = new Map<string, string[]>();
    for (const rv of allReviews) {
      if (!rv.orderId || !rv.productId) continue;
      const key = String(rv.orderId);
      const arr = reviewedByOrder.get(key) ?? [];
      arr.push(String(rv.productId));
      reviewedByOrder.set(key, arr);
    }

    const env = getEnv();
    const s3Base = env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");
    const itemsByOrder = new Map<string, typeof allItems>();
    for (const it of allItems) {
      const key = String(it.orderId);
      const arr = itemsByOrder.get(key) ?? [];
      arr.push(it);
      itemsByOrder.set(key, arr);
    }

     const enriched = list.map((o) => ({
      ...o,
         reviewedProductIds: reviewedByOrder.get(String(o.id)) ?? [],
   paymentStatus: payByOrder.get(String(o.id))?.status ?? "pending",
   amountPaid: Number(payByOrder.get(String(o.id))?.amountPaid ?? 0),
      items: (itemsByOrder.get(String(o.id)) ?? []).map((it) => ({
        ...it,
        image: it.productImageKey ? `${s3Base}/${env.S3_BUCKET_PRODUCT_IMAGES}/${it.productImageKey}` : "",
           paymentStatus: payByOrder.get(String(o.id))?.status ?? "pending",
   amountPaid: Number(payByOrder.get(String(o.id))?.amountPaid ?? 0),
      })),
    }));

    res.json({ items: enriched });
  } catch (err) {
    next(err);
  }
});

storeOrdersRouter.get("/:id", async (req, res, next) => {
  try {
    const db = getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, req.params.id as never), eq(orders.customerId, req.customer!.id)))
      .limit(1);

    if (!order) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
      return;
    }

    const [items, history] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, String(order.id))),
      db.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, String(order.id))),
    ]);

    res.json({ item: order, items, history });
  } catch (err) {
    next(err);
  }
});

storeOrdersRouter.post("/:id/cancel", async (req, res, next) => {
  try {
    const db = getDb();
    const [order] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, req.params.id as never), eq(orders.customerId, req.customer!.id)))
      .limit(1);

    if (!order) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
      return;
    }

    const cancellable = ["Order Placed", "Confirmed", "In Production"];
    if (!cancellable.includes(order.status)) {
      res.status(409).json({
        error: { code: "CANNOT_CANCEL", message: `Order in status '${order.status}' cannot be cancelled` },
      });
      return;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(orders)
        .set({ status: "Cancelled", updatedAt: new Date().toISOString() })
        .where(eq(orders.id, order.id));

      await tx.insert(orderStatusHistory).values({
        orderId: String(order.id),
        status: "Cancelled",
        updatedBy: "Customer",
        note: "Cancelled by customer",
      });
    });

    res.json({ ok: true, status: "Cancelled" });
  } catch (err) {
    next(err);
  }
});
storeOrdersRouter.post("/razorpay/order", async (req, res, next) => {
  try {
    const amountInr = Number(req.body?.amount ?? 0);
    if (!Number.isFinite(amountInr) || amountInr <= 0) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Valid amount is required" } });
      return;
    }
    const env = getEnv();
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      res.status(500).json({ error: { code: "CONFIG_ERROR", message: "Razorpay is not configured" } });
      return;
    }

    const amountPaise = Math.round(amountInr * 100);
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt: `rcpt_${Date.now()}` }),
    });
    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      res.status(502).json({ error: { code: "RAZORPAY_ERROR", message: errText } });
      return;
    }
    const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    res.json({ razorpayOrderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency, keyId: env.RAZORPAY_KEY_ID });
  } catch (err) {
    next(err);
  }
});

storeOrdersRouter.post("/razorpay/verify", async (req, res, next) => {
  try {
    const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
    if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Missing Razorpay verification fields" } });
      return;
    }
    const env = getEnv();
    if (!env.RAZORPAY_KEY_SECRET) {
      res.status(500).json({ error: { code: "CONFIG_ERROR", message: "Razorpay secret missing" } });
      return;
    }

    const expected = crypto
      .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expected !== razorpay_signature) {
      res.status(400).json({ error: { code: "INVALID_SIGNATURE", message: "Payment signature verification failed" } });
      return;
    }

    const db = getDb();
    const [ord] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, String(orderId) as never), eq(orders.customerId, req.customer!.id)))
      .limit(1);
    if (!ord) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
      return;
    }

    await db
      .update(payments)
      .set({
        status: "paid",
        amountPaid: ord.totalAmount,
        reference: String(razorpay_payment_id),
        transactionDate: new Date().toISOString(),
      })
      .where(eq(payments.orderId, String(ord.id)));

    res.json({ ok: true, paymentId: String(razorpay_payment_id) });
  } catch (err) {
    next(err);
  }
});

storeOrdersRouter.post("/:id/pay-rest", async (req, res, next) => {
  try {
    const orderId = req.params["id"]!;
    const razorpayPaymentId = String(req.body?.razorpayPaymentId ?? "");
    if (!razorpayPaymentId) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "razorpayPaymentId is required" } });
      return;
    }
    const db = getDb();
    const [ord] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId as never), eq(orders.customerId, req.customer!.id)))
      .limit(1);
    if (!ord) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Order not found" } });
      return;
    }
    await db
      .update(payments)
      .set({
        status: "paid",
        amountPaid: ord.totalAmount,
        reference: razorpayPaymentId,
        transactionDate: new Date().toISOString(),
      })
      .where(eq(payments.orderId, String(ord.id)));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});