import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export function useDashboard(from?: string, to?: string) {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  return useQuery({
    queryKey: ["dashboard", from, to],
    queryFn: () =>
      apiFetch<{
        kpis: { revenue: number; orders_count: number; avg_order_value: number; pending_orders: number };
        granularity: "hour" | "day" | "month";
        series: { bucket: string; revenue: number; orders: number }[];
        statusBreakdown: { status: string; count: number }[];
      }>(`/dashboard?${qs}`),
    staleTime: 30_000,
  });
}

export function useReports(from?: string, to?: string) {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  return useQuery({
    queryKey: ["reports", from, to],
    queryFn: () =>
      apiFetch<{
        paymentMethods: { method: string; count: number; total: number }[];
        topProducts: { name: string; quantity: number; revenue: number }[];
      }>(`/reports?${qs}`),
    staleTime: 30_000,
  });
}

export async function fetchExportRows<T>(entity: "orders" | "customers" | "payments" | "products", params?: Record<string, string>) {
  const qs = new URLSearchParams(params);
  const res = await apiFetch<{ items: T[] }>(`/exports/${entity}?${qs}`);
  return res.items;
}
