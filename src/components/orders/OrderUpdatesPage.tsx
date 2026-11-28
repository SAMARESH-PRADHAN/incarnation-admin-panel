import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Columns3, List, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { OrderStatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductThumb } from "@/components/common/ProductThumb";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useCollection } from "@/hooks/use-store";
import { useSalesFilters } from "@/hooks/use-sales-filters";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, ORDER_STATUS_SEQUENCE } from "@/config/order-status";
import { OrderService, PaymentService } from "@/services";
import { filterOrders } from "@/lib/sales-filters";
import { formatDate, formatINR } from "@/lib/format";
import { StatusUpdateDialog } from "./StatusUpdateDialog";
import type { Order, OrderStatus } from "@/types";

export function OrderUpdatesPage() {
  const orders = useCollection(OrderService);
  const payments = useCollection(PaymentService);
  const { filters, setFilters, reset } = useSalesFilters("/admin/order-updates");
  const filtered = filterOrders(orders, payments, filters);
  const [editing, setEditing] = useState<{ order: Order; status?: OrderStatus } | null>(null);
  const nextStatus = (o: Order) => o.status === "cancelled" ? undefined : ORDER_STATUS_SEQUENCE[ORDER_STATUS_SEQUENCE.indexOf(o.status) + 1];
  const controls = (o: Order) => {
    const next = nextStatus(o);
    return <div className="flex items-center gap-1">
      {next && <Button size="sm" variant="outline" title={`Move to ${ORDER_STATUS_LABEL[next]}`} onClick={() => setEditing({ order: o, status: next })}><ArrowRight className="size-3.5" /><span className="text-xs">{ORDER_STATUS_LABEL[next]}</span></Button>}
      <Button size="icon" variant="ghost" className="size-8" aria-label={`Update ${o.orderNumber}`} onClick={() => setEditing({ order: o })}><RefreshCw className="size-3.5" /></Button>
    </div>;
  };
  const columns: Column<Order>[] = [
    { id: "order", header: "Order", sortValue: (o) => o.createdAt, cell: (o) => <Link to="/admin/orders/$id" params={{ id: o.id }} className="font-medium hover:underline">{o.orderNumber}</Link> },
    { id: "customer", header: "Customer", sortValue: (o) => o.customerName, cell: (o) => <div>{o.customerName}<p className="text-xs text-muted-foreground">{o.productName} · {o.quantity} pcs</p></div> },
    { id: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <OrderStatusBadge status={o.status} /> },
    { id: "updated", header: "Updated", sortValue: (o) => o.updatedAt, cell: (o) => formatDate(o.updatedAt) },
    { id: "action", header: "Next step", cell: controls },
  ];
  return <div className="space-y-6">
    <PageHeader eyebrow="Sales" title="Order Updates" actions={<ToggleGroup type="single" value={filters.view === "list" ? "list" : "board"} onValueChange={(view) => view && setFilters({ view })} aria-label="Workflow view"><ToggleGroupItem value="board" aria-label="Board view" title="Board view"><Columns3 className="size-4" /></ToggleGroupItem><ToggleGroupItem value="list" aria-label="List view" title="List view"><List className="size-4" /></ToggleGroupItem></ToggleGroup>} />
    <FilterBar search={<SearchInput label="Search workflow" value={filters.q ?? ""} onChange={(q) => setFilters({ q })} placeholder="Search orders or customers…" />} onReset={reset} />
    {filters.view === "list" ? <DataTable rows={filtered} columns={columns} getRowId={(o) => o.id} initialSort={{ id: "order", dir: "desc" }} empty={<EmptyState title="No orders found" />} /> :
    <div className="flex gap-4 overflow-x-auto pb-4" aria-label="Fulfilment board">
      {ORDER_STATUSES.map((status) => {
        const group = filtered.filter((o) => o.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        return <section key={status} className="w-72 shrink-0">
          <header className="mb-3 flex items-center justify-between border-b pb-3"><OrderStatusBadge status={status} /><span className="text-xs tabular text-muted-foreground">{group.length}</span></header>
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {group.map((o) => <article key={o.id} className="rounded-lg border bg-card p-3">
              <Link to="/admin/orders/$id" params={{ id: o.id }} className="text-sm font-semibold hover:underline">{o.orderNumber}</Link>
              <p className="mt-1 truncate text-xs text-muted-foreground">{o.customerName}</p>
              <div className="my-3 flex gap-2"><ProductThumb src={o.productImage} alt={o.productName} /><div className="min-w-0"><p className="truncate text-xs">{o.productName}</p><p className="text-xs text-muted-foreground">{o.quantity} pcs · {formatINR(o.pricing.total)}</p></div></div>
              <div className="flex items-center justify-between border-t pt-2">{controls(o)}<span className="text-[10px] text-muted-foreground">{formatDate(o.createdAt)}</span></div>
            </article>)}
            {!group.length && <p className="py-8 text-center text-xs text-muted-foreground">No orders</p>}
          </div>
        </section>;
      })}
    </div>}
    <StatusUpdateDialog order={editing?.order ?? null} initialStatus={editing?.status} onOpenChange={(open) => !open && setEditing(null)} />
  </div>;
}
