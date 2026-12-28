import { useRef, useState } from "react";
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
import { useOrders, usePayments } from "@/hooks/use-operations";
import { useSalesFilters } from "@/hooks/use-sales-filters";
import { isFulfilmentStatus, nextFulfilmentStatus, ORDER_STATUS_LABEL, ORDER_STATUS_SEQUENCE } from "@/config/order-status";
import { filterOrders } from "@/lib/sales-filters";
import { formatDate, formatINR } from "@/lib/format";
import { StatusUpdateDialog } from "./StatusUpdateDialog";
import type { Order, OrderStatus, Payment } from "@/types";

export function OrderUpdatesPage() {
  const { data: ordersData } = useOrders({ pageSize: 50 });
  const { data: paymentsData } = usePayments({ pageSize: 50 });
   const STATUS_MAP: Record<string, OrderStatus> = {
    "Order Placed": "placed",
    Confirmed: "confirmed",
    "In Production": "packed",
    "Quality Check": "shipped",
    Dispatched: "out_for_delivery",
    Delivered: "delivered",
    Cancelled: "cancelled",
  };
  const orders = ((ordersData?.items ?? []) as Order[]).map((o) => ({
    ...o,
    status: STATUS_MAP[o.status] ?? o.status,
  }));
  const payments = (paymentsData?.items ?? []) as Payment[];
  const { filters, setFilters, reset } = useSalesFilters("/admin/order-updates");
  const filtered = filterOrders(orders, payments, filters).filter((o) => isFulfilmentStatus(o.status));
  const [editing, setEditing] = useState<{ order: Order; status?: OrderStatus } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const [activeColumn, setActiveColumn] = useState<OrderStatus>("placed");
  const jumpToColumn = (status: string) => {
    if (!isFulfilmentStatus(status)) return;
    const board = boardRef.current;
    const column = board?.querySelector<HTMLElement>(`[data-status="${status}"]`);
    if (!board || !column) return;
    setActiveColumn(status);
    board.scrollTo({ left: column.getBoundingClientRect().left - board.getBoundingClientRect().left + board.scrollLeft, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const syncActiveColumn = () => {
    const board = boardRef.current;
    if (!board) return;
    const closest = Array.from(board.querySelectorAll<HTMLElement>("[data-status]")).sort((a, b) => Math.abs(a.getBoundingClientRect().left - board.getBoundingClientRect().left) - Math.abs(b.getBoundingClientRect().left - board.getBoundingClientRect().left))[0];
    const status = closest?.dataset["status"];
    if (status && isFulfilmentStatus(status)) setActiveColumn(status);
  };
  const controls = (o: Order) => {
    const next = nextFulfilmentStatus(o.status);
    return <div className="flex min-w-0 flex-wrap items-center gap-1">
      {next && <Button size="sm" variant="outline" className="min-h-10" title={`Move to ${ORDER_STATUS_LABEL[next]}`} onClick={() => setEditing({ order: o, status: next })}><ArrowRight className="size-3.5 shrink-0" /><span className="text-xs">{ORDER_STATUS_LABEL[next]}</span></Button>}
      <Button size="icon" variant="ghost" className="size-10 shrink-0" aria-label={`Update ${o.orderNumber}`} onClick={() => setEditing({ order: o })}><RefreshCw className="size-3.5" /></Button>
    </div>;
  };
  const columns: Column<Order>[] = [
    { id: "order", header: "Order", sortValue: (o) => o.createdAt, cell: (o) => <Link to="/admin/orders/$id" params={{ id: o.id }} className="font-medium hover:underline">{o.orderNumber}</Link> },
    { id: "customer", header: "Customer", sortValue: (o) => o.customerName, cell: (o) => <div className="max-w-64 whitespace-normal break-words">{o.customerName}<p className="text-xs text-muted-foreground">{o.productName} · {o.quantity} pcs</p></div> },
    { id: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <OrderStatusBadge status={o.status} /> },
    { id: "updated", header: "Updated", sortValue: (o) => o.updatedAt, cell: (o) => formatDate(o.updatedAt) },
    { id: "action", header: "Next step", cell: controls },
  ];
  return <div className="min-w-0 space-y-6 [&_nav[aria-label=Pagination]_button]:min-h-10 [&_nav[aria-label=Pagination]_button]:min-w-10">
    <PageHeader className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 md:items-end [&>div:last-child]:shrink-0 [&_h1]:text-2xl sm:[&_h1]:text-3xl md:[&_h1]:text-4xl" eyebrow="Sales" title="Order Updates" actions={<ToggleGroup className="shrink-0" type="single" value={filters.view === "list" ? "list" : "board"} onValueChange={(view) => view && setFilters({ view })} aria-label="Workflow view"><ToggleGroupItem className="size-10" value="board" aria-label="Board view" title="Board view"><Columns3 className="size-4" /></ToggleGroupItem><ToggleGroupItem className="size-10" value="list" aria-label="List view" title="List view"><List className="size-4" /></ToggleGroupItem></ToggleGroup>} />
    <div className="min-w-0 [&_input]:min-h-10 [&_button]:min-h-10 [&_button]:min-w-10"><FilterBar search={<SearchInput label="Search workflow" value={filters.q ?? ""} onChange={(q) => setFilters({ q })} placeholder="Search orders or customers…" />} onReset={reset} /></div>
    {filters.view === "list" ? <DataTable rows={filtered} columns={columns} getRowId={(o) => o.id} initialSort={{ id: "order", dir: "desc" }} caption="Fulfilment orders" mobileCard={(o) => <div className="min-w-0 space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><Link to="/admin/orders/$id" params={{ id: o.id }} className="min-w-0 break-words text-sm font-semibold hover:underline">{o.orderNumber}</Link><OrderStatusBadge status={o.status} /></div>
      <div className="min-w-0 break-words text-sm">{o.customerName}<p className="mt-1 text-xs text-muted-foreground">{o.productName} · {o.quantity} pcs</p></div>
      <p className="text-xs text-muted-foreground">Updated {formatDate(o.updatedAt)}</p>
      {controls(o)}
    </div>} empty={<EmptyState title="No orders found" />} /> : <div className="min-w-0 space-y-4">
    <ToggleGroup type="single" value={activeColumn} onValueChange={jumpToColumn} aria-label="Fulfilment columns" className="w-full justify-start gap-2 overflow-x-auto pb-2 md:hidden">
      {ORDER_STATUS_SEQUENCE.map((status) => <ToggleGroupItem key={status} value={status} className="min-h-10 shrink-0 gap-2 whitespace-nowrap px-3" aria-label={`Jump to ${ORDER_STATUS_LABEL[status]}`}><span>{ORDER_STATUS_LABEL[status]}</span><span className="tabular rounded bg-muted px-1.5 text-xs text-muted-foreground">{filtered.filter((o) => o.status === status).length}</span></ToggleGroupItem>)}
    </ToggleGroup>
       <div ref={boardRef} onScroll={syncActiveColumn} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Fulfilment board" tabIndex={0}>
      {ORDER_STATUS_SEQUENCE.map((status) => {
        const group = filtered.filter((o) => o.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        return <section key={status} data-status={status} aria-label={ORDER_STATUS_LABEL[status]} className="rounded-xl border bg-muted/20 p-3">
          <header className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b pb-3"><OrderStatusBadge status={status} /><span className="shrink-0 text-xs tabular text-muted-foreground">{group.length}</span></header>
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {group.map((o) => <article key={o.id} className="rounded-lg border bg-card p-3">
              <Link to="/admin/orders/$id" params={{ id: o.id }} className="text-sm font-semibold hover:underline">{o.orderNumber}</Link>
              <p className="mt-1 truncate text-xs text-muted-foreground">{o.customerName}</p>
                            <div className="my-3 grid grid-cols-[auto_minmax(0,1fr)] gap-2"><ProductThumb src={o.productImage} alt={o.productName} /><div className="min-w-0"><p className="truncate text-xs">{o.productName}</p><p className="break-words text-xs text-muted-foreground">{o.quantity} pcs · {formatINR(o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0))}</p></div></div>
              <div className="space-y-1 border-t pt-2">{controls(o)}<p className="text-[10px] text-muted-foreground">{formatDate(o.createdAt)}</p></div>
            </article>)}
            {!group.length && <p className="py-8 text-center text-xs text-muted-foreground">No orders</p>}
          </div>
        </section>;
      })}
    </div></div>}
    <StatusUpdateDialog order={editing?.order ?? null} initialStatus={editing?.status} onOpenChange={(open) => !open && setEditing(null)} />
  </div>;
}
