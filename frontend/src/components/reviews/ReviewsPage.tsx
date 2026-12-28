import { useState } from "react";
import { Check, Eye, EyeOff, Star, Trash2, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { RatingStars } from "@/components/common/RatingStars";
import { ReviewStatusBadge } from "@/components/common/StatusBadge";
import { ProductThumb } from "@/components/common/ProductThumb";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { useProducts } from "@/hooks/use-catalog";
import { useCustomers, useDeleteReview, useReviews, useUpdateReviewStatus } from "@/hooks/use-operations";
import { ratingSummary } from "@/lib/analytics";
import { formatDate } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import type { Customer, Review, ReviewStatus } from "@/types";

export function ReviewsPage() {
  const { data: reviewsData } = useReviews({ pageSize: 50 });
  const { data: customersData } = useCustomers({ pageSize: 50 });
  const { data: productsData } = useProducts({ kind: "standard", pageSize: 50 });
  const { data: exclusiveData } = useProducts({ kind: "exclusive", pageSize: 50 });
  const updateReviewStatus = useUpdateReviewStatus();
  const deleteReview = useDeleteReview();
    const reviews = ((reviewsData?.items ?? []) as Review[]).map((r) => ({
    ...r,
    status: ((r.status as string) === "rejected" ? "hidden" : r.status) as ReviewStatus,
  }));
  const customers = (customersData?.items ?? []) as Customer[];
  const products = productsData?.items ?? [];
  const exclusive = exclusiveData?.items ?? [];
  const [q, setQ] = useState(""); const [status, setStatus] = useState("all"); const [rating, setRating] = useState("all"); const [product, setProduct] = useState("all"); const [viewing, setViewing] = useState<string | null>(null); const [deleting, setDeleting] = useState<Review | null>(null);
  const productMap = new Map([...products, ...exclusive].map((p) => [p.id, p])); const customerMap = new Map(customers.map((c) => [c.id, c]));
  const summary = ratingSummary(reviews);
  const filtered = reviews.filter((r) => [r.title, r.comment, customerMap.get(r.customerId)?.name ?? "", productMap.get(r.productId)?.name ?? ""].join(" ").toLowerCase().includes(q.toLowerCase()) && (status === "all" || r.status === status) && (rating === "all" || r.rating === Number(rating)) && (product === "all" || r.productId === product));
  const selected = reviews.find((r) => r.id === viewing);
  const change = async (r: Review, next: ReviewStatus) => {
    try {
      await updateReviewStatus.mutateAsync({ id: r.id, status: next === "hidden" ? "rejected" : next });
      toast.success(`Review ${next}.`);
    } catch (e) {
      toast.error(String(e));
    }
  };
  const actions = (r: Review) => <div className="flex justify-end gap-1"><Button variant="ghost" size="icon" aria-label={`View review ${r.id}`} onClick={() => setViewing(r.id)}><Eye /></Button><Button variant="ghost" size="icon" disabled={r.status === "approved"} aria-label={`Approve review ${r.id}`} onClick={() => change(r, "approved")}><Check /></Button><Button variant="ghost" size="icon" disabled={r.status === "hidden"} aria-label={`Hide review ${r.id}`} onClick={() => change(r, "hidden")}><EyeOff /></Button><Button variant="ghost" size="icon" aria-label={`Delete review ${r.id}`} onClick={() => setDeleting(r)}><Trash2 /></Button></div>;
  const columns: Column<Review>[] = [
    { id: "product", header: "Product", cell: (r) => <div className="flex max-w-64 items-center gap-2"><ProductThumb src={productMap.get(r.productId)?.images[0]} alt={productMap.get(r.productId)?.name ?? "Product"} className="size-10" /><span className="truncate">{productMap.get(r.productId)?.name ?? "Removed product"}</span></div> },
    { id: "customer", header: "Customer", sortValue: (r) => customerMap.get(r.customerId)?.name ?? "", cell: (r) => customerMap.get(r.customerId)?.name ?? "Removed customer" },
    { id: "rating", header: "Rating", sortValue: (r) => r.rating, cell: (r) => <RatingStars rating={r.rating} /> },
    { id: "review", header: "Review", cell: (r) => <div className="max-w-64"><p className="truncate font-medium">{r.title}</p><p className="truncate text-xs text-muted-foreground">{r.comment}</p></div> },
    { id: "date", header: "Date", sortValue: (r) => r.createdAt, cell: (r) => formatDate(r.createdAt) },
    { id: "status", header: "Status", cell: (r) => <ReviewStatusBadge status={r.status} /> }, { id: "actions", header: "Actions", cell: actions },
  ];
  const exportExcel = async () => exportToExcel("incarnation-reviews", [{ name: "Reviews", rows: filtered.map((r) => ({ Product: productMap.get(r.productId)?.name ?? r.productId, Customer: customerMap.get(r.customerId)?.name ?? r.customerId, Rating: r.rating, Title: r.title, Comment: r.comment, Status: r.status, Date: new Date(r.createdAt) })) }]);
  return <div className="space-y-6"><PageHeader eyebrow="Sales" title="Reviews" actions={<ExportButton action={exportExcel} disabled={!filtered.length} />} />
    <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Average rating" value={`${summary.avg.toFixed(1)} / 5`} icon={Star} hint={`${summary.total} reviews`} /><StatCard label="Awaiting approval" value={reviews.filter((r) => r.status === "pending").length} icon={Eye} /><StatCard label="Approved reviews" value={reviews.filter((r) => r.status === "approved").length} icon={Check} /></div>
    <FilterBar search={<SearchInput label="Search reviews" value={q} onChange={setQ} placeholder="Search product, customer or review…" />} activeCount={Number(status !== "all") + Number(rating !== "all") + Number(product !== "all")} onReset={() => { setQ(""); setStatus("all"); setRating("all"); setProduct("all"); }}>
      <FilterField label="Status"><SimpleSelect ariaLabel="Review status" value={status} onChange={setStatus} options={["all", "pending", "approved", "hidden"].map((v) => ({ value: v, label: v === "all" ? "All statuses" : v.charAt(0).toUpperCase() + v.slice(1) }))} /></FilterField>
      <FilterField label="Rating"><SimpleSelect ariaLabel="Review rating" value={rating} onChange={setRating} options={[{ value: "all", label: "All ratings" }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} stars` }))]} /></FilterField>
      <FilterField label="Product"><SimpleSelect ariaLabel="Review product" value={product} onChange={setProduct} options={[{ value: "all", label: "All products" }, ...[...productMap.values()].map((p) => ({ value: p.id, label: p.name }))]} /></FilterField>
    </FilterBar>
    <DataTable rows={filtered} columns={columns} getRowId={(r) => r.id} initialSort={{ id: "date", dir: "desc" }} empty={<EmptyState icon={Star} title="No reviews found" />} mobileCard={(r) => <div className="space-y-2"><div className="flex justify-between gap-2"><RatingStars rating={r.rating} /><ReviewStatusBadge status={r.status} /></div><p className="text-sm font-medium">{r.title}</p><p className="line-clamp-2 text-xs text-muted-foreground">{r.comment}</p><p className="text-xs">{customerMap.get(r.customerId)?.name} · {productMap.get(r.productId)?.name}</p>{actions(r)}</div>} />
    <Dialog open={!!selected} onOpenChange={(o) => !o && setViewing(null)}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{selected?.title}</DialogTitle><DialogDescription>{selected && `${customerMap.get(selected.customerId)?.name ?? "Customer"} · ${formatDate(selected.createdAt)}`}</DialogDescription></DialogHeader>{selected && <><div className="flex items-center justify-between"><RatingStars rating={selected.rating} /><ReviewStatusBadge status={selected.status} /></div><p className="text-sm font-medium">{productMap.get(selected.productId)?.name}</p><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{selected.comment}</p><div className="flex justify-end gap-2 border-t pt-4"><Button variant="outline" disabled={selected.status === "hidden"} onClick={() => change(selected, "hidden")}><EyeOff /> Hide</Button><Button disabled={selected.status === "approved"} onClick={() => change(selected, "approved")}><Check /> Approve</Button></div></>}</DialogContent></Dialog>
    <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete review?" onConfirm={async () => { if (!deleting) return; try { await deleteReview.mutateAsync(deleting.id); toast.success("Review deleted."); } catch (e) { toast.error(String(e)); } }} />
  </div>;
}
