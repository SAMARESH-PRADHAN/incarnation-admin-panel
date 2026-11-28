import { endOfDay, startOfDay } from "date-fns";
import type { Order, Payment } from "@/types";

export interface SalesFilters {
  q?: string;
  status?: string;
  payment?: string;
  from?: string;
  to?: string;
  method?: string;
  customer?: string;
  view?: string;
}
export function validateSalesFilters(raw: Record<string, unknown>): SalesFilters {
  const out: SalesFilters = {};
  for (const key of ["q", "status", "payment", "from", "to", "method", "customer", "view"] as const) {
    const value = raw[key];
    if (typeof value === "string" && value) out[key] = value;
  }
  return out;
}
export function filterDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
export function matchesSalesDate(iso: string, f: SalesFilters): boolean {
  const from = filterDate(f.from ?? "");
  const to = filterDate(f.to ?? f.from ?? "");
  const date = new Date(iso);
  return (!from || date >= startOfDay(from)) && (!to || date <= endOfDay(to));
}
export function filterOrders(orders: Order[], payments: Payment[], f: SalesFilters) {
  const q = (f.q ?? "").trim().toLowerCase();
  const map = new Map(payments.map((p) => [p.id, p]));
  return orders.filter((o) =>
    (!q || [o.orderNumber, o.customerName, o.customerEmail, o.customerPhone, o.productName].some((v) => v.toLowerCase().includes(q))) &&
    (!f.status || f.status === "all" || o.status === f.status) &&
    (!f.payment || f.payment === "all" || map.get(o.paymentId)?.status === f.payment) &&
    matchesSalesDate(o.createdAt, f),
  );
}
