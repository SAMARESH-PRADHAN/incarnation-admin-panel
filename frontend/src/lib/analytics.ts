import { format, startOfHour, startOfMonth, startOfDay, addHours, addMonths, addDays } from "date-fns";
import { CATEGORIES, EXCLUSIVE_CATEGORY_ID, EXCLUSIVE_CATEGORY_NAME, categoryName, subcategoryName } from "@/config/categories";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, PAYMENT_STATUSES, PAYMENT_STATUS_LABEL } from "@/config/order-status";
import { inRange, previousRange, rangeDays, type DateRange } from "./date-range";
import type { Customer, Order, Payment, PaymentStatus, Review } from "@/types";

export const orderCategoryId = (o: Order) => o.categoryId ?? EXCLUSIVE_CATEGORY_ID;
export const isRevenueOrder = (o: Order) => String(o.status).toLowerCase() !== "cancelled";

export function ordersInRange(orders: Order[], range: DateRange) {
  return orders.filter((o) => inRange(o.createdAt, range));
}

export function delta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export interface Kpi {
  value: number;
  previous: number;
  change: number | null;
}

function kpi(current: number, previous: number): Kpi {
  return { value: current, previous, change: delta(current, previous) };
}

export function paymentMap(payments: Payment[]) {
  return new Map(payments.map((p) => [p.id, p]));
}

type OrderLike = Order & {
  totalAmount?: number;
  bulkDiscountAmount?: number;
  couponDiscountAmount?: number;
  couponCode?: string | null;
};

function orderTotal(o: OrderLike): number {
  return o.pricing?.total ?? Number(o.totalAmount ?? 0);
}

function orderDiscounts(o: OrderLike): number {
  return o.pricing
    ? o.pricing.quantityDiscount + o.pricing.couponDiscount
    : Number(o.bulkDiscountAmount ?? 0) + Number(o.couponDiscountAmount ?? 0);
}

function orderHasCoupon(o: OrderLike): boolean {
  return Boolean(o.pricing?.couponCode ?? o.couponCode);
}

function orderQty(o: OrderLike): number {
  return o.quantity ?? 0;
}

function periodMetrics(orders: Order[], payments: Map<string, Payment>) {
  const revenueOrders = orders.filter(isRevenueOrder);
  const sales = revenueOrders.reduce((s, o) => s + orderTotal(o), 0);
  const customers = new Set(orders.map((o) => o.customerId)).size;
  let pending = 0;
  let completed = 0;
  for (const o of orders) {
    const p = payments.get(o.paymentId) ?? [...payments.values()].find((x) => String(x.orderId) === String(o.id));
    if (!p) continue;
    if (p.status === "pending" || p.status === "partially_paid") pending += p.amount - p.amountPaid;
    if (p.status === "paid") completed += p.amountPaid;
    if (p.status === "partially_paid") completed += p.amountPaid;
  }
  const discounts = revenueOrders.reduce((s, o) => s + orderDiscounts(o), 0);
  const couponUsage = revenueOrders.filter(orderHasCoupon).length;
  return {
    sales,
    orders: orders.length,
    customers,
    pending,
    completed,
    aov: revenueOrders.length ? sales / revenueOrders.length : 0,
    discounts,
    couponUsage,
    units: revenueOrders.reduce((s, o) => s + orderQty(o), 0),
  };
}

export function computeDashboardKpis(orders: Order[], payments: Payment[], range: DateRange) {
  const pm = paymentMap(payments);
  const cur = periodMetrics(ordersInRange(orders, range), pm);
  const prev = periodMetrics(ordersInRange(orders, previousRange(range)), pm);
  return {
    sales: kpi(cur.sales, prev.sales),
    orders: kpi(cur.orders, prev.orders),
    customers: kpi(cur.customers, prev.customers),
    pending: kpi(cur.pending, prev.pending),
    completed: kpi(cur.completed, prev.completed),
    aov: kpi(cur.aov, prev.aov),
    discounts: kpi(cur.discounts, prev.discounts),
    couponUsage: kpi(cur.couponUsage, prev.couponUsage),
    units: kpi(cur.units, prev.units),
  };
}

export interface SeriesPoint {
  key: string;
  label: string;
  revenue: number;
  orders: number;
}

/** Revenue/order buckets: hourly for a single day, daily up to ~2 months, monthly beyond. */
export function salesSeries(orders: Order[], range: DateRange): SeriesPoint[] {
  const days = rangeDays(range);
  const mode = days <= 1 ? "hour" : days <= 62 ? "day" : "month";
  const buckets = new Map<string, SeriesPoint>();
  const keyOf = (d: Date) =>
    mode === "hour" ? format(startOfHour(d), "yyyy-MM-dd HH") : mode === "day" ? format(startOfDay(d), "yyyy-MM-dd") : format(startOfMonth(d), "yyyy-MM");
  const labelOf = (d: Date) => (mode === "hour" ? format(d, "ha") : mode === "day" ? format(d, "dd MMM") : format(d, "MMM yy"));

  const first = range.start.getFullYear() < 2001 ? (orders.length ? new Date(Math.min(...orders.map((o) => +new Date(o.createdAt)))) : range.end) : range.start;
  let cursor = mode === "hour" ? startOfHour(first) : mode === "day" ? startOfDay(first) : startOfMonth(first);
  while (cursor <= range.end) {
    buckets.set(keyOf(cursor), { key: keyOf(cursor), label: labelOf(cursor), revenue: 0, orders: 0 });
    cursor = mode === "hour" ? addHours(cursor, 1) : mode === "day" ? addDays(cursor, 1) : addMonths(cursor, 1);
  }
  for (const o of orders) {
    if (!inRange(o.createdAt, range)) continue;
    const b = buckets.get(keyOf(new Date(o.createdAt)));
    if (!b) continue;
    b.orders += 1;
    if (isRevenueOrder(o)) b.revenue += orderTotal(o);
  }
  return [...buckets.values()];
}

const BACKEND_STATUS_TO_KEY: Record<string, string> = {
  "Order Placed": "placed",
  Confirmed: "confirmed",
  "In Production": "packed",
  "Quality Check": "shipped",
  Dispatched: "out_for_delivery",
  Delivered: "delivered",
  Cancelled: "cancelled",
};

export function statusBreakdown(orders: Order[]) {
  return ORDER_STATUSES.map((s) => ({
    status: s,
    label: ORDER_STATUS_LABEL[s],
    count: orders.filter((o) => (BACKEND_STATUS_TO_KEY[o.status] ?? o.status) === s).length,
  }));
}

export interface GroupRow {
  id: string;
  name: string;
  orders: number;
  units: number;
  revenue: number;
  share: number;
}

function withShare(rows: Omit<GroupRow, "share">[]): GroupRow[] {
  const total = rows.reduce((s, r) => s + r.revenue, 0);
  return rows.map((r) => ({ ...r, share: total ? (r.revenue / total) * 100 : 0 }));
}

export function categorySales(orders: Order[]): GroupRow[] {
  const ids = [...CATEGORIES.map((c) => c.id), EXCLUSIVE_CATEGORY_ID];
  const valid = orders.filter(isRevenueOrder);
  return withShare(
    ids.map((id) => {
      const os = valid.filter((o) => orderCategoryId(o) === id);
      return {
        id,
        name: id === EXCLUSIVE_CATEGORY_ID ? EXCLUSIVE_CATEGORY_NAME : categoryName(id),
        orders: os.length,
        units: os.reduce((s, o) => s + orderQty(o), 0),
        revenue: os.reduce((s, o) => s + orderTotal(o), 0),
      };
    }),
  );
}

export function subcategorySales(orders: Order[]): GroupRow[] {
  const valid = orders.filter((o) => isRevenueOrder(o) && o.categoryId);
  const rows = CATEGORIES.flatMap((c) =>
    c.subcategories.map((s) => {
      const os = valid.filter((o) => o.categoryId === c.id && o.subcategoryId === s.id);
      return {
        id: `${c.id}:${s.id}`,
        name: `${s.name} · ${c.shortName}`,
        orders: os.length,
        units: os.reduce((sum, o) => sum + orderQty(o), 0),
        revenue: os.reduce((sum, o) => sum + orderTotal(o), 0),
      };
    }),
  );
  return withShare(rows).sort((a, b) => b.revenue - a.revenue);
}

export interface ProductPerf {
  productId: string;
  name: string;
  code: string;
  image?: string | undefined;
  category: string;
  orders: number;
  units: number;
  revenue: number;
  avgPrice: number;
}

export function productPerformance(orders: Order[]): ProductPerf[] {
  const map = new Map<string, ProductPerf>();
  for (const o of orders) {
    if (!isRevenueOrder(o)) continue;
    const row =
      map.get(o.productId) ??
      ({
        productId: o.productId,
        name: o.productName,
        code: o.productCode,
        image: o.productImage,
        category: o.categoryId ? `${categoryName(o.categoryId)} · ${subcategoryName(o.categoryId, o.subcategoryId)}` : EXCLUSIVE_CATEGORY_NAME,
        orders: 0,
        units: 0,
        revenue: 0,
        avgPrice: 0,
      } satisfies ProductPerf);
    row.orders += 1;
    row.units += orderQty(o);
    row.revenue += orderTotal(o);
    map.set(o.productId, row);
  }
  return [...map.values()].map((r) => ({ ...r, avgPrice: r.units ? r.revenue / r.units : 0 })).sort((a, b) => b.revenue - a.revenue);
}

export interface CustomerStats {
  orders: number;
  spent: number;
  aov: number;
  firstOrder?: string | undefined;
  lastOrder?: string | undefined;
  topCategory?: string | undefined;
  topProduct?: string | undefined;
}

export function customerStats(customerId: string, orders: Order[]): CustomerStats {
  const os = orders.filter((o) => o.customerId === customerId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const valid = os.filter(isRevenueOrder);
  const spent = valid.reduce((s, o) => s + orderTotal(o), 0);
  const tally = (key: (o: Order) => string) => {
    const m = new Map<string, number>();
    valid.forEach((o) => m.set(key(o), (m.get(key(o)) ?? 0) + orderQty(o)));
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  return {
    orders: os.length,
    spent,
    aov: valid.length ? spent / valid.length : 0,
    firstOrder: os[0]?.createdAt,
    lastOrder: os.at(-1)?.createdAt,
    topCategory: tally((o) => categoryName(orderCategoryId(o))),
    topProduct: tally((o) => o.productName),
  };
}

export function customerStatsMap(customers: Customer[], orders: Order[]) {
  return new Map(customers.map((c) => [c.id, customerStats(c.id, orders)]));
}

export function customerReport(customers: Customer[], orders: Order[], range: DateRange) {
  const inPeriod = ordersInRange(orders, range).filter(isRevenueOrder);
  const buyers = new Set(inPeriod.map((o) => o.customerId));
  let newCount = 0;
  let returning = 0;
  for (const id of buyers) {
    const hadEarlier = orders.some((o) => o.customerId === id && new Date(o.createdAt) < range.start);
    if (hadEarlier) returning += 1;
    else newCount += 1;
  }
  const spent = inPeriod.reduce((s, o) => s + orderTotal(o), 0);
  return {
    newCustomers: newCount,
    returningCustomers: returning,
    activeBuyers: buyers.size,
    totalCustomers: customers.length,
    registeredInPeriod: customers.filter((c) => inRange(c.registeredAt, range)).length,
    avgSpend: buyers.size ? spent / buyers.size : 0,
  };
}

export function paymentSummary(payments: Payment[]) {
  return PAYMENT_STATUSES.map((s: PaymentStatus) => {
    const ps = payments.filter((p) => p.status === s);
    return { status: s, label: PAYMENT_STATUS_LABEL[s], count: ps.length, amount: ps.reduce((sum, p) => sum + p.amount, 0) };
  });
}

export function ratingSummary(reviews: Review[]) {
  const total = reviews.length;
  const avg = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0;
  const dist = [5, 4, 3, 2, 1].map((star) => ({ star, label: `${star}★`, count: reviews.filter((r) => r.rating === star).length }));
  return { total, avg, dist };
}
