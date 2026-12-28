import { Link } from "@tanstack/react-router";
import { Download, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { ActiveBadge, OrderStatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { useSalesFilters } from "@/hooks/use-sales-filters";
import { useCustomers, useOrders } from "@/hooks/use-operations";
import { customerStats } from "@/lib/analytics";
import { formatDate, formatINR, initials } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import type { Customer, Order } from "@/types";

export function CustomersPage() {
  const { data: customersData } = useCustomers({ pageSize: 50 });
  const { data: ordersData } = useOrders({ pageSize: 50 });
  const customers = (customersData?.items ?? []) as Customer[];
  const orders = (ordersData?.items ?? []) as Order[];
  const { filters, setFilters, reset } = useSalesFilters("/admin/customers");
  const q = (filters.q ?? "").trim().toLowerCase();
  const filtered = customers.filter((c) => (!q || [c.name, c.email, c.phone, c.company ?? ""].some((v) => v.toLowerCase().includes(q))) && (!filters.status || filters.status === "all" || c.status === filters.status));
  const stats = new Map(customers.map((c) => [c.id, customerStats(c.id, orders)]));
  const selected = customers.find((c) => c.id === filters.customer);
  const history = selected ? orders.filter((o) => o.customerId === selected.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];
  const selectedStats = selected ? stats.get(selected.id) : undefined;
  const name = (c: Customer) => <Button variant="link" className="h-auto max-w-full p-0 text-left" onClick={() => setFilters({ customer: c.id })}><span className="truncate">{c.name}</span></Button>;
  const exportExcel = async () => {
    return exportToExcel("incarnation-customers", [{ name: "Customers", rows: filtered.map((c) => ({ Name: c.name, Company: c.company ?? "", Email: c.email, Phone: c.phone, City: c.address.city, "Total orders": stats.get(c.id)?.orders ?? 0, "Lifetime value (INR)": stats.get(c.id)?.spent ?? 0, Status: c.status })) }]);
  };
  const columns: Column<Customer>[] = [
    { id: "name", header: "Customer", sortValue: (c) => c.name, cell: (c) => <div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">{initials(c.name)}</span><div>{name(c)}<p className="text-xs text-muted-foreground">{c.company ?? c.id}</p></div></div> },
    { id: "contact", header: "Contact", cell: (c) => <div>{c.email}<p className="text-xs text-muted-foreground">{c.phone}</p></div> },
    { id: "city", header: "Location", sortValue: (c) => c.address.city, cell: (c) => c.address.city },
    { id: "orders", header: "Orders", align: "right", sortValue: (c) => stats.get(c.id)?.orders ?? 0, cell: (c) => stats.get(c.id)?.orders ?? 0 },
    { id: "value", header: "Lifetime value", align: "right", sortValue: (c) => stats.get(c.id)?.spent ?? 0, cell: (c) => <span className="tabular font-medium">{formatINR(stats.get(c.id)?.spent ?? 0)}</span> },
    { id: "registered", header: "Joined", sortValue: (c) => c.registeredAt, cell: (c) => formatDate(c.registeredAt) },
    { id: "status", header: "Status", cell: (c) => <ActiveBadge status={c.status} /> },
  ];
  return <div className="space-y-6">
    <PageHeader eyebrow="Sales" title="Customers" actions={<ExportButton action={exportExcel} disabled={!filtered.length} />} />
    <FilterBar search={<SearchInput label="Search customers" value={filters.q ?? ""} onChange={(q) => setFilters({ q })} placeholder="Search name, email, phone or company…" />} onReset={reset} activeCount={filters.status && filters.status !== "all" ? 1 : 0}>
      <FilterField label="Status"><SimpleSelect ariaLabel="Customer status" value={filters.status ?? "all"} onChange={(status) => setFilters({ status })} options={[{ value: "all", label: "All customers" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} /></FilterField>
    </FilterBar>
    <DataTable rows={filtered} columns={columns} getRowId={(c) => c.id} initialSort={{ id: "value", dir: "desc" }} empty={<EmptyState icon={Users} title="No customers found" />} mobileCard={(c) => <div className="flex items-start justify-between gap-3"><div className="min-w-0">{name(c)}<p className="truncate text-xs text-muted-foreground">{c.email}</p><p className="mt-1 text-xs">{stats.get(c.id)?.orders ?? 0} orders · {c.address.city}</p></div><span className="shrink-0 tabular font-medium">{formatINR(stats.get(c.id)?.spent ?? 0)}</span></div>} />
    <Sheet open={!!filters.customer} onOpenChange={(open) => !open && setFilters({ customer: "" })}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader><SheetTitle className="font-display text-2xl font-normal">{selected?.name ?? "Customer not found"}</SheetTitle><SheetDescription>{selected?.company ?? selected?.id ?? "This customer is not available."}</SheetDescription></SheetHeader>
        {selected && <div className="space-y-6 px-4 pb-6">
          <div className="space-y-1 text-sm"><p className="break-all">{selected.email}</p><p>{selected.phone}</p><p className="text-muted-foreground">{selected.address.line1}{selected.address.line2 ? `, ${selected.address.line2}` : ""}<br />{selected.address.city}, {selected.address.state} {selected.address.pin}</p></div>
          <dl className="grid grid-cols-3 gap-3 border-y py-4"><div><dt className="text-xs text-muted-foreground">Orders</dt><dd className="mt-1 text-lg font-semibold tabular">{selectedStats?.orders ?? 0}</dd></div><div><dt className="text-xs text-muted-foreground">Lifetime value</dt><dd className="mt-1 font-semibold tabular">{formatINR(selectedStats?.spent ?? 0)}</dd></div><div><dt className="text-xs text-muted-foreground">Average order</dt><dd className="mt-1 font-semibold tabular">{formatINR(selectedStats?.aov ?? 0)}</dd></div></dl>
          <section><h2 className="mb-3 text-sm font-semibold">Order history</h2><ul className="divide-y">{history.map((o) => <li key={o.id} className="py-3"><div className="flex justify-between gap-2"><Link to="/admin/orders/$id" params={{ id: o.id }} className="text-sm font-medium hover:underline">{o.orderNumber}</Link><span className="text-sm tabular">{formatINR(o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0))}</span></div><p className="my-1 truncate text-xs text-muted-foreground">{o.productName} · {o.quantity} pcs · {formatDate(o.createdAt)}</p><OrderStatusBadge status={o.status} /></li>)}</ul>{!history.length && <p className="text-sm text-muted-foreground">No orders yet.</p>}</section>
        </div>}
      </SheetContent>
    </Sheet>
  </div>;
}
