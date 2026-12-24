import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export function useBadges() {
  return useQuery({
    queryKey: ["badges"],
    queryFn: () => apiFetch<{ pendingOrders: number; pendingReviews: number }>("/badges"),
    staleTime: 30_000,
  });
}

export function useGlobalSearch(q: string, enabled: boolean) {
  return useQuery({
    queryKey: ["search", q],
    queryFn: () =>
      apiFetch<{
        orders: { id: string; orderNumber: string; customerName: string; status: string; totalAmount: number }[];
        products: { id: string; kind: "standard" | "exclusive"; code: string; name: string }[];
        customers: { id: string; name: string; email: string; company: string | null }[];
      }>(`/search?q=${encodeURIComponent(q)}`),
    enabled: enabled && q.trim().length >= 2,
    staleTime: 30_000,
  });
}

export function useOrders(params: {
  search?: string;
  status?: string;
  customerId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  if (params.customerId) qs.set("customerId", params.customerId);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.sortDir) qs.set("sortDir", params.sortDir);

  return useQuery({
    queryKey: ["orders", params],
    queryFn: () => apiFetch<{ items: unknown[]; total: number; page: number; pageSize: number }>(`/orders?${qs}`),
    staleTime: 30_000,
  });
}

export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => apiFetch<{ item: unknown; items: unknown[]; history: unknown[]; payment: unknown; files: unknown[] }>(`/orders/${id}`),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}

export function useUpdateOrderStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { status: string; note?: string }) =>
      apiFetch(`/orders/${id}/status`, { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["orders"] });
      void qc.invalidateQueries({ queryKey: ["order", id] });
      void qc.invalidateQueries({ queryKey: ["badges"] });
    },
  });
}

export async function getOrderFileDownloadUrl(orderId: string, fileId: string): Promise<string> {
  const res = await apiFetch<{ downloadUrl: string }>(`/orders/${orderId}/files/${fileId}/download`);
  return res.downloadUrl;
}

export function useCustomers(params: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.sortDir) qs.set("sortDir", params.sortDir);

  return useQuery({
    queryKey: ["customers", params],
    queryFn: () => apiFetch<{ items: unknown[]; total: number; page: number; pageSize: number }>(`/customers?${qs}`),
    staleTime: 30_000,
  });
}

export function useCustomer(id: string | undefined) {
  return useQuery({
    queryKey: ["customer", id],
    queryFn: () => apiFetch<{ item: unknown; orders: unknown[] }>(`/customers/${id}`),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}

export function usePayments(params: {
  status?: string;
  method?: string;
  search?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.method) qs.set("method", params.method);
  if (params.search) qs.set("search", params.search);
  if (params.from) qs.set("from", params.from);
  if (params.to) qs.set("to", params.to);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.sortDir) qs.set("sortDir", params.sortDir);

  return useQuery({
    queryKey: ["payments", params],
    queryFn: () => apiFetch<{ items: unknown[]; total: number; page: number; pageSize: number }>(`/payments?${qs}`),
    staleTime: 30_000,
  });
}

export function useUpdatePaymentStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, amountPaid }: { id: string; status: string; amountPaid?: number }) =>
      apiFetch(`/payments/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, amountPaid }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

export function useReviews(params: { status?: string; rating?: number; page?: number; pageSize?: number }) {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.rating) qs.set("rating", String(params.rating));
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));

  return useQuery({
    queryKey: ["reviews", params],
    queryFn: () => apiFetch<{ items: unknown[]; total: number; page: number; pageSize: number }>(`/reviews?${qs}`),
    staleTime: 30_000,
  });
}

export function useReviewsSummary() {
  return useQuery({
    queryKey: ["reviews", "summary"],
    queryFn: () => apiFetch<{ total: number; pending: number; approved: number; rejected: number; avgRating: number }>("/reviews/summary"),
    staleTime: 30_000,
  });
}

export function useUpdateReviewStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "pending" | "approved" | "rejected" }) =>
      apiFetch(`/reviews/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["reviews"] });
      void qc.invalidateQueries({ queryKey: ["badges"] });
    },
  });
}

export function useDeleteReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/reviews/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["reviews"] });
      void qc.invalidateQueries({ queryKey: ["badges"] });
    },
  });
}
