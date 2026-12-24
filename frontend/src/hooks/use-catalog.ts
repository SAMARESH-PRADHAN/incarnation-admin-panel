import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";

export interface ProductItem {
  id: string;
  kind: "standard" | "exclusive";
  code: string;
  name: string;
  categoryId: string | null;
  subcategoryId: string | null;
  description: string;
  price: number;
  stock: number;
  active: boolean;
  overview: { label: string; value: string }[];
  washCare: string[];
  designGuidelines: string[];
  imageKeys: string[];
  images: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductsListResponse {
  items: ProductItem[];
  total: number;
  activeCount: number;
  inactiveCount: number;
  page: number;
  pageSize: number;
}

export function useProducts(params: {
  kind?: "standard" | "exclusive";
  search?: string;
  categoryId?: string;
  subcategoryId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}) {
  const qs = new URLSearchParams();
  if (params.kind) qs.set("kind", params.kind);
  if (params.search) qs.set("search", params.search);
  if (params.categoryId) qs.set("categoryId", params.categoryId);
  if (params.subcategoryId) qs.set("subcategoryId", params.subcategoryId);
  if (params.status) qs.set("status", params.status);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("pageSize", String(params.pageSize));
  if (params.sortBy) qs.set("sortBy", params.sortBy);
  if (params.sortDir) qs.set("sortDir", params.sortDir);

  return useQuery({
    queryKey: ["products", params],
    queryFn: () => apiFetch<ProductsListResponse>(`/products?${qs.toString()}`),
    staleTime: 30_000,
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => apiFetch<{ item: ProductItem }>(`/products/${id}`),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<ProductItem, "id" | "images" | "createdAt" | "updatedAt">) =>
      apiFetch<{ item: ProductItem }>("/products", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["discounts"] });
    },
  });
}

export function useUpdateProduct(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<Omit<ProductItem, "id" | "images" | "createdAt" | "updatedAt">>) =>
      apiFetch<{ item: ProductItem }>(`/products/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["product", id] });
      void qc.invalidateQueries({ queryKey: ["discounts"] });
    },
  });
}

export function useToggleProductStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch<{ item: ProductItem }>(`/products/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ ok: boolean }>(`/products/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["discounts"] });
    },
  });
}

export async function uploadProductImage(blob: Blob): Promise<{ key: string; publicUrl: string }> {
  const presign = await apiFetch<{ uploadUrl: string; key: string; publicUrl: string }>("/uploads/presign", {
    method: "POST",
    body: JSON.stringify({ contentType: blob.type || "image/jpeg", sizeBytes: blob.size }),
  });

  const putRes = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": blob.type || "image/jpeg",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: blob,
  });

  if (!putRes.ok) {
    throw new Error(`Upload failed (${putRes.status})`);
  }

  return { key: presign.key, publicUrl: presign.publicUrl };
}

export function usePrintSettings() {
  return useQuery({
    queryKey: ["print-settings"],
    queryFn: () =>
      apiFetch<{
        items: {
          id: string;
          categoryId: string;
          subcategoryId: string;
          printTypes: { id: string; name: string; enabled: boolean; pricePerPiece: number }[];
        }[];
      }>("/print-settings"),
    staleTime: 30_000,
  });
}

export function useSavePrintSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      categoryId: string;
      subcategoryId: string;
      printTypes: { id: string; name: string; enabled: boolean; pricePerPiece: number }[];
    }) => apiFetch("/print-settings", { method: "PUT", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["print-settings"] });
    },
  });
}

export function useDiscounts() {
  return useQuery({
    queryKey: ["discounts"],
    queryFn: () =>
      apiFetch<{
        items: {
          id: string;
          categoryId: string;
          subcategoryId: string;
          tiers: { minQty: number; discountPercent: number }[];
          basePrice: number | null;
        }[];
      }>("/discounts"),
    staleTime: 30_000,
  });
}

export function useSaveDiscounts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      categoryId: string;
      subcategoryId: string;
      tiers: { minQty: number; discountPercent: number }[];
    }) => apiFetch("/discounts", { method: "PUT", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["discounts"] });
    },
  });
}

export interface CouponItem {
  id: string;
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderAmount: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  validFrom: string;
  validTo: string;
  active: boolean;
  usageCount: number;
  state: string;
}

export function useCoupons() {
  return useQuery({
    queryKey: ["coupons"],
    queryFn: () => apiFetch<{ items: CouponItem[] }>("/coupons"),
    staleTime: 30_000,
  });
}

export function useCreateCoupon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<CouponItem, "id" | "usageCount" | "state">) =>
      apiFetch("/coupons", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useUpdateCoupon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }: Partial<Omit<CouponItem, "usageCount" | "state">> & { id: string }) =>
      apiFetch(`/coupons/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export function useDeleteCoupon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/coupons/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["coupons"] });
    },
  });
}

export interface StoreSettingsData {
  storeName: string;
  gstRate: number;
  lowStockAlert: number;
  adminName: string;
  adminEmail: string;
}

export function useStoreSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: () => apiFetch<StoreSettingsData>("/settings"),
    staleTime: 30_000,
  });
}

export function useUpdateStoreSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<StoreSettingsData>) =>
      apiFetch("/settings", { method: "PATCH", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      void qc.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });
}
