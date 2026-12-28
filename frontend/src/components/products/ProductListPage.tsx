import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Copy, Eye, Gem, MoreHorizontal, Package, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { ALL, CategoryFilterFields } from "@/components/common/CategorySelects";
import { DateRangePicker, type PickerRange } from "@/components/common/DateRangePicker";
import { ActiveBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductThumb } from "@/components/common/ProductThumb";
import { TableSkeleton } from "@/components/common/Skeletons";
import { ConfirmDialog } from "@/components/modals/ConfirmDialog";
import { DataTable, type Column, type SortState } from "@/components/tables/DataTable";
import { useProducts, useToggleProductStatus, useDeleteProduct, type ProductItem } from "@/hooks/use-catalog";
import { categoryName, subcategoryName } from "@/config/categories";
import { formatDate, formatINR } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import { endOfDay, startOfDay } from "date-fns";
import { KIND_META, isStandard, productExportRow } from "./product-kind";
import type { BaseProduct, ProductKind } from "@/types";

interface Filters {
  q: string;
  categoryId: string;
  subcategoryId: string;
  status: string;
  min: string;
  max: string;
  dates: PickerRange;
}

const EMPTY: Filters = { q: "", categoryId: ALL, subcategoryId: ALL, status: ALL, min: "", max: "", dates: {} };

export function ProductListPage({ kind }: { kind: ProductKind }) {
  const navigate = useNavigate();
  const meta = KIND_META[kind];
  const withCategory = kind === "standard";
  const [f, setF] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<SortState>({ id: "createdAt", dir: "desc" });
  const [toDelete, setToDelete] = useState<BaseProduct | null>(null);

  const { data, isLoading } = useProducts({
    kind,
    search: f.q.trim() || undefined,
    categoryId: withCategory && f.categoryId !== ALL ? f.categoryId : undefined,
    subcategoryId: withCategory && f.subcategoryId !== ALL ? f.subcategoryId : undefined,
    status: f.status !== ALL ? f.status : undefined,
    page,
    pageSize,
    sortBy: sort?.id,
    sortDir: sort?.dir,
  });

  const toggleStatus = useToggleProductStatus();
  const deleteMutation = useDeleteProduct();
  const loading = isLoading;

  const items: BaseProduct[] = useMemo(
    () =>
      (data?.items ?? []).map((p: ProductItem) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
               originalPrice: (p as { mrp?: number }).mrp ?? p.price,
        price: p.price,
        finalPrice: p.price,
        status: p.active ? "active" : "inactive",
        images: p.images,
        overview: {} as BaseProduct["overview"],
        washCare: p.washCare,
        designGuidelines: p.designGuidelines,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        ...(p.kind === "standard" ? { categoryId: p.categoryId ?? "", subcategoryId: p.subcategoryId ?? "" } : {}),
      })),
    [data],
  );

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const min = f.min ? Number(f.min) : null;
    const max = f.max ? Number(f.max) : null;
    return items.filter((p) => {
      if (q && !p.code.toLowerCase().includes(q) && !p.name.toLowerCase().includes(q)) return false;
      if (withCategory && isStandard(p)) {
        if (f.categoryId !== ALL && p.categoryId !== f.categoryId) return false;
        if (f.subcategoryId !== ALL && p.subcategoryId !== f.subcategoryId) return false;
      }
      if (f.status !== ALL && p.status !== f.status) return false;
      if (min !== null && p.finalPrice < min) return false;
      if (max !== null && p.finalPrice > max) return false;
      if (f.dates.from && new Date(p.createdAt) < startOfDay(f.dates.from)) return false;
      if (f.dates.from && new Date(p.createdAt) > endOfDay(f.dates.to ?? f.dates.from)) return false;
      return true;
    });
  }, [items, f, withCategory]);

  const activeCount =
    (f.categoryId !== ALL ? 1 : 0) + (f.subcategoryId !== ALL ? 1 : 0) + (f.status !== ALL ? 1 : 0) + (f.min || f.max ? 1 : 0) + (f.dates.from ? 1 : 0);
  const reset = () => setF(EMPTY);

  const view = (p: BaseProduct) =>
    kind === "standard" ? navigate({ to: "/admin/products/$id", params: { id: p.id } }) : navigate({ to: "/admin/exclusive-products/$id", params: { id: p.id } });
  const edit = (p: BaseProduct) =>
    kind === "standard" ? navigate({ to: "/admin/products/$id/edit", params: { id: p.id } }) : navigate({ to: "/admin/exclusive-products/$id/edit", params: { id: p.id } });

  const toggle = async (p: BaseProduct) => {
  const nextActive = p.status !== "active";
  await toggleStatus.mutateAsync({ id: p.id, active: nextActive });
  toast.success(`${meta.singular} ${nextActive ? "activated" : "deactivated"} successfully.`, { description: p.name });
};

  const exportExcel = async () => {
    return exportToExcel(`incarnation-${kind === "standard" ? "products" : "exclusive-products"}-${formatDate(new Date()).replace(/ /g, "-")}`, [
      { name: meta.plural, rows: filtered.map(productExportRow) },
    ]);
  };

  const columns: Column<BaseProduct>[] = [
    {
      id: "image",
      header: "Image",
      cell: (p) => <ProductThumb src={p.images[0]} alt={p.name} className="size-11" />,
    },
    { id: "code", header: "Product Code", sortValue: (p) => p.code, cell: (p) => <span className="font-mono text-xs">{p.code}</span> },
    {
      id: "name",
      header: "Product Name",
      sortValue: (p) => p.name,
      cell: (p) => (
        <button type="button" onClick={() => void view(p)} className="max-w-[260px] truncate text-left font-medium hover:underline">
          {p.name}
        </button>
      ),
    },
    ...(withCategory
      ? ([
          { id: "category", header: "Category", sortValue: (p) => (isStandard(p) ? categoryName(p.categoryId) : ""), cell: (p) => (isStandard(p) ? categoryName(p.categoryId) : "—") },
          { id: "subcategory", header: "Subcategory", sortValue: (p) => (isStandard(p) ? subcategoryName(p.categoryId, p.subcategoryId) : ""), cell: (p) => <span className="text-muted-foreground">{isStandard(p) ? subcategoryName(p.categoryId, p.subcategoryId) : "—"}</span> },
        ] satisfies Column<BaseProduct>[])
      : []),
    { id: "original", header: "Original Price", align: "right", sortValue: (p) => p.originalPrice, cell: (p) => <span className="tabular text-muted-foreground line-through decoration-border">{formatINR(p.originalPrice)}</span> },
    { id: "final", header: "Final Price", align: "right", sortValue: (p) => p.finalPrice, cell: (p) => <span className="font-medium tabular">{formatINR(p.finalPrice)}</span> },
    { id: "status", header: "Status", sortValue: (p) => p.status, cell: (p) => <ActiveBadge status={p.status} /> },
    { id: "created", header: "Created Date", sortValue: (p) => p.createdAt, cell: (p) => <span className="whitespace-nowrap text-muted-foreground">{formatDate(p.createdAt)}</span> },
    { id: "actions", header: <span className="sr-only">Actions</span>, align: "right", cell: (p) => <RowActions p={p} /> },
  ];

  function RowActions({ p }: { p: BaseProduct }) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${p.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onSelect={() => void view(p)}><Eye /> View</DropdownMenuItem>
       <DropdownMenuItem onSelect={() => void edit(p)}><Pencil /> Edit</DropdownMenuItem>
       <DropdownMenuItem
         onSelect={() =>
           void navigate({
             to: kind === "standard" ? "/admin/products/new" : "/admin/exclusive-products/new",
             search: { copyId: p.id } as never,
           })
         }
       >
         <Copy /> Copy
       </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => toggle(p)}>
            {p.status === "active" ? <><PowerOff /> Deactivate</> : <><Power /> Activate</>}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setToDelete(p)}><Trash2 /> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const active = items.filter((p) => p.status === "active").length;
  const addButton =
    kind === "standard" ? (
      <Button asChild><Link to="/admin/products/new"><Plus /> Add Product</Link></Button>
    ) : (
      <Button asChild><Link to="/admin/exclusive-products/new"><Plus /> Add Exclusive Product</Link></Button>
    );

  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        eyebrow={kind === "standard" ? "Catalogue · Customizable" : "Catalogue · Ready-made"}
        title={meta.plural}
        description={
          kind === "standard"
            ? "Customizable uniforms and apparel, organised by category and subcategory."
            : "Ready-made signature pieces. These are sold as-is, without categories or customization."
        }
        actions={
          <>
            <ExportButton action={exportExcel} disabled={!filtered.length} label="Download Excel" />
            {addButton}
          </>
        }
      />

      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { label: "All", value: ALL, count: items.length },
          { label: "Active", value: "active", count: active },
          { label: "Inactive", value: "inactive", count: items.length - active },
        ].map((t) => (
          <button
            key={t.value}
            onClick={() => setF({ ...f, status: t.value })}
            className={`rounded-full border px-3 py-1.5 font-medium transition-colors ${f.status === t.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}
            aria-pressed={f.status === t.value}
          >
            {t.label} <span className="ml-1 tabular opacity-70">{t.count}</span>
          </button>
        ))}
      </div>

      <FilterBar
        search={<SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Search by product code or name…" />}
        activeCount={activeCount}
        onReset={reset}
      >
        {withCategory && (
          <CategoryFilterFields categoryId={f.categoryId} subcategoryId={f.subcategoryId} onChange={(c) => setF({ ...f, ...c })} />
        )}
        <FilterField label="Status">
          <SimpleSelect ariaLabel="Status" value={f.status} onChange={(status) => setF({ ...f, status })} options={[{ value: ALL, label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
        </FilterField>
        <FilterField label="Final price (₹)" className="lg:w-56">
          <div className="flex items-center gap-2">
            <Input aria-label="Minimum price" inputMode="numeric" placeholder="Min" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value.replace(/\D/g, "") })} className="h-9 bg-card" />
            <span className="text-muted-foreground">–</span>
            <Input aria-label="Maximum price" inputMode="numeric" placeholder="Max" value={f.max} onChange={(e) => setF({ ...f, max: e.target.value.replace(/\D/g, "") })} className="h-9 bg-card" />
          </div>
        </FilterField>
        <FilterField label="Created date" className="lg:w-64">
          <DateRangePicker value={f.dates} onChange={(dates) => setF({ ...f, dates })} placeholder="Any date" />
        </FilterField>
      </FilterBar>

      {loading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          caption={meta.plural}
          rows={filtered}
          columns={columns}
          getRowId={(p) => p.id}
          initialSort={{ id: "created", dir: "desc" }}
          mobileCard={(p) => (
            <div className="flex gap-3">
              <ProductThumb src={p.images[0]} alt={p.name} className="size-16" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <button type="button" onClick={() => void view(p)} className="text-left text-sm font-medium leading-snug hover:underline">{p.name}</button>
                  <RowActions p={p} />
                </div>
                <p className="font-mono text-[11px] text-muted-foreground">{p.code}{isStandard(p) && ` · ${subcategoryName(p.categoryId, p.subcategoryId)}`}</p>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium tabular">{formatINR(p.finalPrice)} <span className="text-xs text-muted-foreground line-through">{formatINR(p.originalPrice)}</span></span>
                  <ActiveBadge status={p.status} />
                </div>
              </div>
            </div>
          )}
          empty={
            <EmptyState
              icon={kind === "standard" ? Package : Gem}
              title="No products found"
              description={`Try changing your filters or add a new ${meta.singular.toLowerCase()}.`}
              actions={
                <>
                  <Button variant="outline" onClick={reset}>Reset Filters</Button>
                  {addButton}
                </>
              }
            />
          }
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${meta.singular}?`}
        description={<>“{toDelete?.name}” will be permanently removed. This action cannot be undone.</>}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteMutation.mutateAsync(toDelete.id);
          toast.success(`${meta.singular} deleted successfully.`);
        }}
      />
    </div>
  );
}
