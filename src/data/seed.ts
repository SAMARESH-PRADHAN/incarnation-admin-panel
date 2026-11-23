import { addDays, addMinutes, subDays, subMinutes, startOfDay } from "date-fns";
import { allCategoryPairs } from "@/config/categories";
import { DEFAULT_PRINT_TYPES } from "@/config/print-types";
import { ORDER_STATUS_SEQUENCE } from "@/config/order-status";
import { calculateOrderPricing } from "@/lib/pricing";
import { storageService } from "@/lib/storage/storage-service";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { DEFAULT_SETTINGS } from "@/services";
import type {
  Coupon,
  Customer,
  DiscountConfig,
  ExclusiveProduct,
  Order,
  OrderFile,
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  PrintSetting,
  Product,
  ProductOverview,
  Review,
  SelectedPrintOption,
  SizeBreakdown,
  StatusHistoryEntry,
} from "@/types";
import {
  CUSTOMER_SEEDS,
  DEFAULT_DESIGN_GUIDELINES,
  DEFAULT_WASH_CARE,
  EXCLUSIVE_SEEDS,
  PRODUCT_SEEDS,
  REVIEW_TEMPLATES,
} from "./seed-catalog";

export const SEED_VERSION = "2026.11-v1";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EMPTY_OVERVIEW: ProductOverview = { fabric: "", fit: "", gsm: "", pattern: "", closure: "", occasion: "", origin: "India", colors: "" };

export interface SeedBundle {
  products: Product[];
  exclusiveProducts: ExclusiveProduct[];
  customers: Customer[];
  orders: Order[];
  history: StatusHistoryEntry[];
  payments: Payment[];
  reviews: Review[];
  printSettings: PrintSetting[];
  discounts: DiscountConfig[];
  coupons: Coupon[];
}

/** Builds a deterministic, relationship-consistent demo dataset relative to `now`. */
export function buildSeedData(now: Date = new Date()): SeedBundle {
  const rng = mulberry32(20261123);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;
  const between = (min: number, max: number) => Math.floor(min + rng() * (max - min + 1));

  // ---- Catalogue ----
  const products: Product[] = PRODUCT_SEEDS.map((s, i) => {
    const created = subDays(now, 180 - i * 5).toISOString();
    return {
      id: `PRD-${1001 + i}`,
      code: s.code,
      name: s.name,
      description: s.description,
      categoryId: s.categoryId,
      subcategoryId: s.subcategoryId,
      originalPrice: s.originalPrice,
      price: s.price,
      finalPrice: s.finalPrice,
      status: s.inactive ? "inactive" : "active",
      images: s.images,
      overview: { ...EMPTY_OVERVIEW, ...s.overview },
      washCare: DEFAULT_WASH_CARE.slice(0, 4),
      designGuidelines: DEFAULT_DESIGN_GUIDELINES.slice(0, 3),
      createdAt: created,
      updatedAt: addDays(new Date(created), between(0, 20)).toISOString(),
    };
  });

  const exclusiveProducts: ExclusiveProduct[] = EXCLUSIVE_SEEDS.map((s, i) => {
    const created = subDays(now, 150 - i * 9).toISOString();
    return {
      id: `EXC-${2001 + i}`,
      code: s.code,
      name: s.name,
      description: s.description,
      originalPrice: s.originalPrice,
      price: s.price,
      finalPrice: s.finalPrice,
      status: s.inactive ? "inactive" : "active",
      images: s.images,
      overview: { ...EMPTY_OVERVIEW, ...s.overview },
      washCare: ["Machine wash cold, inside out", "Do not bleach", "Dry flat in shade", "Do not iron on print"],
      designGuidelines: ["Ready-made product — no customization required"],
      createdAt: created,
      updatedAt: created,
    };
  });

  // ---- Print settings: every category/subcategory gets the storefront print catalogue ----
  const printSettings: PrintSetting[] = allCategoryPairs().map((pair, i) => ({
    id: `PRS-${100 + i}`,
    categoryId: pair.categoryId,
    subcategoryId: pair.subcategoryId,
    updatedAt: subDays(now, 60).toISOString(),
    printTypes: DEFAULT_PRINT_TYPES.map((pt, j) => ({
      id: `PRT-${100 + i}-${j}`,
      key: pt.key,
      name: pt.name,
      // Sublimation is not offered on blazers / wisecoats in the demo catalogue.
      active: !(pt.key === "sublimation" && ["blazer", "wisecoat", "dungree"].includes(pair.subcategoryId)),
      options: pt.options.map((o, k) => ({
        id: `PRO-${100 + i}-${j}-${k}`,
        name: o.name,
        size: o.size,
        pricePerPc: o.pricePerPc,
        active: true,
      })),
    })),
  }));

  // ---- Quantity discounts ----
  const tierFactors: [number, number | null, number][] = [
    [1, 9, 1],
    [10, 30, 0.908],
    [31, 70, 0.768],
    [71, 100, 0.691],
    [101, null, 0.6],
  ];
  const discountPairs = new Map<string, number>();
  for (const p of products) {
    const k = `${p.categoryId}|${p.subcategoryId}`;
    if (!discountPairs.has(k)) discountPairs.set(k, p.finalPrice);
  }
  const discounts: DiscountConfig[] = [...discountPairs.entries()]
    .filter((_, i) => i % 5 !== 4) // leave a few pairs without tiers
    .map(([k, base], i) => {
      const [categoryId, subcategoryId] = k.split("|") as [string, string];
      const isScrub = subcategoryId === "scrub-suit";
      const scrubPrices = [651, 591, 500, 450, 391];
      return {
        id: `DSC-${100 + i}`,
        categoryId,
        subcategoryId,
        active: true,
        updatedAt: subDays(now, 45).toISOString(),
        tiers: tierFactors.map(([min, max, f], j) => ({
          id: `DST-${100 + i}-${j}`,
          minQty: min,
          maxQty: max,
          pricePerPc: isScrub ? scrubPrices[j]! : Math.round((base * f) / 10) * 10 - (j === 0 ? 0 : 1),
          active: true,
        })),
      };
    });

  // ---- Coupons ----
  const coupons: Coupon[] = [
    { id: "CPN-101", code: "INCARNATION10", description: "10% off on bulk uniform orders", minQuantity: 5, minOrderValue: 2000, discountType: "percentage", discountValue: 10, maxDiscount: 1500, validFrom: subDays(now, 160).toISOString(), validUntil: addDays(now, 60).toISOString(), usageLimit: 500, status: "active", createdAt: subDays(now, 160).toISOString() },
    { id: "CPN-102", code: "BULK500", description: "Flat ₹500 off on 25+ pieces", minQuantity: 25, minOrderValue: 10000, discountType: "fixed", discountValue: 500, maxDiscount: null, validFrom: subDays(now, 150).toISOString(), validUntil: addDays(now, 30).toISOString(), usageLimit: 200, status: "active", createdAt: subDays(now, 150).toISOString() },
    { id: "CPN-103", code: "WELCOME5", description: "First order welcome offer", minQuantity: 1, minOrderValue: 999, discountType: "percentage", discountValue: 5, maxDiscount: 300, validFrom: subDays(now, 170).toISOString(), validUntil: addDays(now, 120).toISOString(), usageLimit: 1000, status: "active", createdAt: subDays(now, 170).toISOString() },
    { id: "CPN-104", code: "HOSPITALITY15", description: "Hotel & restaurant partners", minQuantity: 50, minOrderValue: 25000, discountType: "percentage", discountValue: 15, maxDiscount: 5000, validFrom: subDays(now, 90).toISOString(), validUntil: addDays(now, 45).toISOString(), usageLimit: 50, status: "active", createdAt: subDays(now, 90).toISOString() },
    { id: "CPN-105", code: "CORPORATE750", description: "Corporate onboarding kits", minQuantity: 30, minOrderValue: 15000, discountType: "fixed", discountValue: 750, maxDiscount: null, validFrom: subDays(now, 120).toISOString(), validUntil: addDays(now, 15).toISOString(), usageLimit: 100, status: "active", createdAt: subDays(now, 120).toISOString() },
    { id: "CPN-106", code: "FESTIVE20", description: "Diwali festive campaign", minQuantity: 10, minOrderValue: 5000, discountType: "percentage", discountValue: 20, maxDiscount: 2500, validFrom: subDays(now, 50).toISOString(), validUntil: subDays(now, 20).toISOString(), usageLimit: 150, status: "inactive", createdAt: subDays(now, 52).toISOString() },
  ];

  // ---- Customers ----
  const customers: Customer[] = CUSTOMER_SEEDS.map((c, i) => ({
    id: `CUS-${1001 + i}`,
    name: c.name,
    company: c.company,
    email: c.email,
    phone: c.phone,
    address: { line1: c.line1, city: c.city, state: c.state, pin: c.pin, country: "India" },
    status: i === 15 ? "inactive" : "active",
    registeredAt: now.toISOString(), // corrected below from first order
  }));

  // ---- Orders ----
  type Draft = { createdAt: Date };
  const drafts: Draft[] = [];
  const minutesToday = Math.max(6, Math.floor((now.getTime() - startOfDay(now).getTime()) / 60000) - 1);
  for (let i = 0; i < 5; i++) drafts.push({ createdAt: subMinutes(now, Math.floor(3 + rng() * minutesToday)) });
  for (let i = 0; i < 4; i++) drafts.push({ createdAt: addMinutes(startOfDay(subDays(now, 1)), between(9 * 60, 21 * 60)) });
  for (let i = 0; i < 64; i++) {
    const daysAgo = 2 + Math.floor(Math.pow(rng(), 1.35) * 150);
    drafts.push({ createdAt: addMinutes(startOfDay(subDays(now, daysAgo)), between(9 * 60, 22 * 60)) });
  }
  drafts.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const activeProducts = products.filter((p) => p.status === "active");
  const activeExclusive = exclusiveProducts.filter((p) => p.status === "active");
  const qtyChoices = [5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100, 120, 150];
  const methods: PaymentMethod[] = ["UPI", "UPI", "UPI", "Credit Card", "Debit Card", "Net Banking", "Wallet", "Cash on Delivery"];
  const sizeSet = ["S", "M", "L", "XL", "XXL"];
  const weightedCustomers = customers.flatMap((c, i) => (i < 8 ? [c, c, c] : i < 14 ? [c, c] : [c]));

  const orders: Order[] = [];
  const history: StatusHistoryEntry[] = [];
  const payments: Payment[] = [];

  drafts.forEach((d, idx) => {
    const orderNumber = `INC-${24001 + idx}`;
    const paymentId = `PAY-${90001 + idx}`;
    const customer = pick(weightedCustomers);
    const isExclusive = rng() < 0.2;
    const product = isExclusive ? pick(activeExclusive) : pick(activeProducts);
    const std = isExclusive ? undefined : (product as Product);
    const quantity = isExclusive ? between(1, 4) : pick(qtyChoices);

    let printOptions: SelectedPrintOption[] = [];
    let printTypeKey = "none";
    let printTypeName = "No Print";
    if (std) {
      const setting = printSettings.find((s) => s.categoryId === std.categoryId && s.subcategoryId === std.subcategoryId);
      const roll = rng();
      const key = roll < 0.25 ? "none" : roll < 0.65 ? "dtf" : roll < 0.8 ? "sublimation" : "embroidery";
      const pt = setting?.printTypes.find((t) => t.key === key && t.active) ?? setting?.printTypes.find((t) => t.key === "dtf");
      if (pt && pt.key !== "none") {
        printTypeKey = pt.key;
        printTypeName = pt.name;
        const opts = [...pt.options].sort(() => rng() - 0.5).slice(0, pt.options.length > 1 ? between(1, 2) : 1);
        printOptions = opts.map((o) => ({ name: o.size ? `${o.name} (${o.size})` : o.name, pricePerPc: o.pricePerPc }));
      }
    }

    const discount = std ? discounts.find((x) => x.categoryId === std.categoryId && x.subcategoryId === std.subcategoryId) : undefined;
    const pre = calculateOrderPricing({ unitPrice: product.finalPrice, quantity, discount, printOptions, gstRate: DEFAULT_SETTINGS.gstRate });
    let coupon: Coupon | undefined;
    if (rng() < 0.3) {
      const t = d.createdAt.toISOString();
      const eligible = coupons.filter(
        (c) => c.validFrom <= t && c.validUntil >= t && quantity >= c.minQuantity && pre.taxableAmount >= c.minOrderValue,
      );
      if (eligible.length) coupon = pick(eligible);
    }
    const pricing = calculateOrderPricing({ unitPrice: product.finalPrice, quantity, discount, printOptions, coupon, gstRate: DEFAULT_SETTINGS.gstRate });

    // sizes
    const sizes: SizeBreakdown[] = [];
    if (isExclusive) {
      sizes.push({ size: pick(sizeSet), quantity });
    } else {
      let remaining = quantity;
      const used = sizeSet.slice(0, between(3, 5));
      used.forEach((s, i) => {
        const q = i === used.length - 1 ? remaining : Math.max(1, Math.round((quantity / used.length) * (0.6 + rng() * 0.8)));
        const take = Math.min(remaining, q);
        if (take > 0) sizes.push({ size: s, quantity: take });
        remaining -= take;
      });
      if (remaining > 0 && sizes[0]) sizes[0].quantity += remaining;
    }

    // status progression
    const ageDays = (now.getTime() - d.createdAt.getTime()) / 86400000;
    const cancelled = rng() < 0.07;
    let targetIdx: number;
    if (ageDays < 1) targetIdx = between(0, 1);
    else if (ageDays < 2) targetIdx = between(1, 2);
    else if (ageDays < 4) targetIdx = between(2, 3);
    else if (ageDays < 6) targetIdx = between(3, 5);
    else if (ageDays < 9) targetIdx = between(4, 5);
    else targetIdx = 5;

    const gaps = [0, between(4, 90), between(120, 1200), between(360, 1800), between(720, 2400), between(120, 600)];
    let t = d.createdAt;
    let finalStatus: OrderStatus = "placed";
    const steps = cancelled ? Math.min(targetIdx, between(0, 1)) : targetIdx;
    for (let s = 0; s <= steps; s++) {
      t = addMinutes(t, gaps[s]!);
      if (t > now) break;
      const status = ORDER_STATUS_SEQUENCE[s]!;
      finalStatus = status;
      history.push({ id: `HIS-${orderNumber}-${s}`, orderId: orderNumber, status, at: t.toISOString(), updatedBy: s === 0 ? "Customer" : DEFAULT_SETTINGS.adminName });
    }
    if (cancelled) {
      const ct = addMinutes(t, between(30, 600));
      if (ct <= now) {
        finalStatus = "cancelled";
        history.push({ id: `HIS-${orderNumber}-x`, orderId: orderNumber, status: "cancelled", at: ct.toISOString(), note: "Cancelled on customer request", updatedBy: DEFAULT_SETTINGS.adminName });
      }
    }

    // payment
    const method = pick(methods);
    let pStatus: PaymentStatus;
    if (finalStatus === "cancelled") pStatus = method === "Cash on Delivery" ? "failed" : "refunded";
    else if (finalStatus === "delivered") pStatus = "paid";
    else if (method === "Cash on Delivery") pStatus = "pending";
    else {
      const r = rng();
      pStatus = r < 0.78 ? "paid" : r < 0.88 ? "pending" : r < 0.95 ? "partially_paid" : finalStatus === "placed" ? "failed" : "paid";
    }
    const amountPaid = pStatus === "paid" || pStatus === "refunded" ? pricing.total : pStatus === "partially_paid" ? Math.round(pricing.total * 0.5) : 0;
    const refPrefix = method === "UPI" ? "UPI" : method === "Net Banking" ? "NB" : method === "Wallet" ? "WAL" : method === "Cash on Delivery" ? "COD" : "pay";
    payments.push({
      id: paymentId,
      orderId: orderNumber,
      customerId: customer.id,
      amount: pricing.total,
      amountPaid,
      method,
      status: pStatus,
      transactionDate: addMinutes(d.createdAt, between(1, 4)).toISOString(),
      reference: `${refPrefix}${refPrefix === "pay" ? "_" : "/"}${Math.floor(rng() * 1e12).toString(36).toUpperCase()}${between(100, 999)}`,
    });

    const files: OrderFile[] = [];
    if (printTypeKey !== "none") {
      files.push({ id: `FIL-${orderNumber}-1`, name: `${(customer.company ?? customer.name).replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-logo.svg`, kind: "logo", mimeType: "image/svg+xml", sizeBytes: between(8, 60) * 1024, uploadedAt: d.createdAt.toISOString() });
      if (rng() < 0.55) files.push({ id: `FIL-${orderNumber}-2`, name: `artwork-brief-${orderNumber.toLowerCase()}.pdf`, kind: "pdf", mimeType: "application/pdf", sizeBytes: between(120, 900) * 1024, uploadedAt: d.createdAt.toISOString() });
      if (rng() < 0.3) files.push({ id: `FIL-${orderNumber}-3`, name: `print-artwork-${orderNumber.toLowerCase()}.svg`, kind: "artwork", mimeType: "image/svg+xml", sizeBytes: between(200, 1400) * 1024, uploadedAt: d.createdAt.toISOString() });
    }

    const lastAt = history.filter((h) => h.orderId === orderNumber).at(-1)?.at ?? d.createdAt.toISOString();
    orders.push({
      id: orderNumber,
      orderNumber,
      createdAt: d.createdAt.toISOString(),
      updatedAt: lastAt,
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      billingAddress: customer.address,
      shippingAddress: rng() < 0.2 ? { ...customer.address, line1: `Warehouse Gate 2, ${customer.address.line1}` } : customer.address,
      productKind: isExclusive ? "exclusive" : "standard",
      productId: product.id,
      productName: product.name,
      productCode: product.code,
      productImage: product.images[0],
      categoryId: std?.categoryId,
      subcategoryId: std?.subcategoryId,
      quantity,
      sizes,
      customization: {
        printTypeKey,
        printTypeName,
        printOptions,
        customText: printTypeKey !== "none" && rng() < 0.4 ? (customer.company ?? customer.name).toUpperCase() : undefined,
        notes: printTypeKey !== "none" && rng() < 0.35 ? "Please match logo colours to the Pantone references in the brief." : undefined,
      },
      pricing,
      paymentId,
      status: finalStatus,
      files,
    });
  });

  // customer registration precedes their first order
  for (const c of customers) {
    const first = orders.find((o) => o.customerId === c.id);
    c.registeredAt = first
      ? subDays(new Date(first.createdAt), between(0, 12)).toISOString()
      : subDays(now, between(1, 25)).toISOString();
  }

  // ---- Reviews (only for delivered orders) ----
  const delivered = orders.filter((o) => o.status === "delivered");
  const reviewOrders = [...delivered].sort(() => rng() - 0.5).slice(0, Math.min(34, delivered.length));
  const reviews: Review[] = reviewOrders.map((o, i) => {
    const r = rng();
    const rating = r < 0.48 ? 5 : r < 0.78 ? 4 : r < 0.9 ? 3 : r < 0.96 ? 2 : 1;
    const tpl = pick(REVIEW_TEMPLATES[rating]!);
    const deliveredAt = history.find((h) => h.orderId === o.id && h.status === "delivered")?.at ?? o.updatedAt;
    let at = addDays(new Date(deliveredAt), between(1, 6));
    if (at > now) at = subMinutes(now, between(30, 600));
    const s = rng();
    return {
      id: `REV-${3001 + i}`,
      customerId: o.customerId,
      productKind: o.productKind,
      productId: o.productId,
      orderId: o.id,
      rating,
      title: tpl.title,
      comment: tpl.comment,
      createdAt: at.toISOString(),
      status: s < 0.68 ? "approved" : s < 0.88 ? "pending" : "hidden",
    };
  });

  return { products, exclusiveProducts, customers, orders, history, payments, reviews, printSettings, discounts, coupons };
}

/** Writes demo data into localStorage the first time the admin opens (or when forced). */
export function seedDemoData(options: { force?: boolean } = {}): boolean {
  if (!options.force && storageService.has(STORAGE_KEYS.seedVersion)) return false;
  const data = buildSeedData();
  storageService.write(STORAGE_KEYS.products, data.products);
  storageService.write(STORAGE_KEYS.exclusiveProducts, data.exclusiveProducts);
  storageService.write(STORAGE_KEYS.customers, data.customers);
  storageService.write(STORAGE_KEYS.orders, data.orders);
  storageService.write(STORAGE_KEYS.orderStatusHistory, data.history);
  storageService.write(STORAGE_KEYS.payments, data.payments);
  storageService.write(STORAGE_KEYS.reviews, data.reviews);
  storageService.write(STORAGE_KEYS.printSettings, data.printSettings);
  storageService.write(STORAGE_KEYS.discounts, data.discounts);
  storageService.write(STORAGE_KEYS.coupons, data.coupons);
  storageService.write(STORAGE_KEYS.adminSettings, DEFAULT_SETTINGS);
  storageService.write(STORAGE_KEYS.seedVersion, SEED_VERSION);
  return true;
}
