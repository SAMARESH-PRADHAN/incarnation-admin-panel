import { Link } from "@tanstack/react-router";
import { CreditCard, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { DateRangePicker } from "@/components/common/DateRangePicker";
import { PaymentStatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { useSalesFilters } from "@/hooks/use-sales-filters";
import { useCustomers, useOrders, usePayments } from "@/hooks/use-operations";
import { PAYMENT_METHODS, PAYMENT_STATUSES, PAYMENT_STATUS_LABEL } from "@/config/order-status";
import { matchesSalesDate } from "@/lib/sales-filters";
import { formatDateTime, formatINR } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import type { Customer, Order, Payment } from "@/types";

export function PaymentsPage() {
  const { data: paymentsData } = usePayments({ pageSize: 50 });
  const { data: ordersData } = useOrders({ pageSize: 50 });
  const { data: customersData } = useCustomers({ pageSize: 50 });
  const payments = (paymentsData?.items ?? []) as Payment[];
  const orders = (ordersData?.items ?? []) as Order[];
  const customers = (customersData?.items ?? []) as Customer[];
  const { filters, setFilters, reset, dates, setDates } = useSalesFilters("/admin/payments");
  const orderMap = new Map(orders.map((o) => [o.id, o]));
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const q = (filters.q ?? "").trim().toLowerCase();
  const filtered = payments.filter((p) => (!q || [p.reference, p.id, orderMap.get(p.orderId)?.orderNumber ?? "", customerMap.get(p.customerId)?.name ?? ""].some((v) => v.toLowerCase().includes(q))) && (!filters.status || filters.status === "all" || p.status === filters.status) && (!filters.method || filters.method === "all" || (filters.method === "Razorpay" ? p.reference.startsWith("pay_") : p.method === filters.method)) && matchesSalesDate(p.transactionDate, filters));
  const methodLabel = (p: Payment) => p.method === "Cash on Delivery" ? "COD" : p.method;
  const exportExcel = async () => {
    return exportToExcel("incarnation-payments", [{ name: "Payments", rows: filtered.map((p) => ({ "Transaction ID": p.id, "Gateway reference ID": p.reference ?? "", Gateway: p.reference?.startsWith("pay_") ? "Razorpay" : p.method === "Cash on Delivery" ? "COD" : "Not recorded", Order: orderMap.get(p.orderId)?.orderNumber ?? p.orderId, Customer: customerMap.get(p.customerId)?.name ?? p.customerId, Method: p.method, Status: PAYMENT_STATUS_LABEL[p.status], "Amount (₹)": p.amount, "Paid (₹)": p.amountPaid, Date: new Date(p.transactionDate) })) }]);
  };
  const columns: Column<Payment>[] = [
    { id: "reference", header: "Transaction", sortValue: (p) => p.reference ?? "", cell: (p) => <div><p className="font-mono text-xs">{p.reference ?? "—"}</p><p className="text-xs text-muted-foreground">{p.id}</p></div> },
    { id: "order", header: "Order", cell: (p) => <Link to="/admin/orders/$id" params={{ id: p.orderId }} className="font-medium hover:underline">{orderMap.get(p.orderId)?.orderNumber ?? p.orderId}</Link> },
    { id: "customer", header: "Customer", sortValue: (p) => customerMap.get(p.customerId)?.name ?? "", cell: (p) => customerMap.get(p.customerId)?.name ?? p.customerId },
    { id: "method", header: "Method", sortValue: (p) => p.method, cell: (p) => <div>{methodLabel(p)}{p.reference?.startsWith("pay_") && <p className="text-xs text-muted-foreground">Razorpay reference</p>}</div> },
    { id: "amount", header: "Amount", align: "right", sortValue: (p) => p.amount, cell: (p) => <span className="tabular">{formatINR(p.amount)}</span> },
    { id: "paid", header: "Paid", align: "right", sortValue: (p) => p.amountPaid, cell: (p) => <span className="tabular font-medium">{formatINR(p.amountPaid)}</span> },
    { id: "status", header: "Status", sortValue: (p) => p.status, cell: (p) => <PaymentStatusBadge status={p.status} /> },
    { id: "date", header: "Date", sortValue: (p) => p.transactionDate, cell: (p) => <span className="text-xs">{formatDateTime(p.transactionDate)}</span> },
  ];
  const count = Number(!!filters.status && filters.status !== "all") + Number(!!filters.method && filters.method !== "all") + Number(!!filters.from);
  return <div className="space-y-6">
    <PageHeader eyebrow="Sales" title="Payments" actions={<ExportButton action={exportExcel} disabled={!filtered.length} />} />
    <FilterBar search={<SearchInput label="Search payments" value={filters.q ?? ""} onChange={(q) => setFilters({ q })} placeholder="Search transaction, order or customer…" />} onReset={reset} activeCount={count}>
      <FilterField label="Status"><SimpleSelect ariaLabel="Payment status" value={filters.status ?? "all"} onChange={(status) => setFilters({ status })} options={[{ value: "all", label: "All statuses" }, ...PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABEL[s] }))]} /></FilterField>
      <FilterField label="Method"><SimpleSelect ariaLabel="Payment method" value={filters.method ?? "all"} onChange={(method) => setFilters({ method })} options={[{ value: "all", label: "All methods" }, { value: "Razorpay", label: "Razorpay" }, ...PAYMENT_METHODS.map((m) => ({ value: m, label: m === "Cash on Delivery" ? "COD" : m }))]} /></FilterField>
      <FilterField label="Transaction date" className="lg:w-64"><DateRangePicker value={dates} onChange={setDates} /></FilterField>
    </FilterBar>
    <DataTable rows={filtered} columns={columns} getRowId={(p) => p.id} initialSort={{ id: "date", dir: "desc" }} empty={<EmptyState icon={CreditCard} title="No payments found" />} mobileCard={(p) => <div className="space-y-2"><div className="flex justify-between gap-2"><Link to="/admin/orders/$id" params={{ id: p.orderId }} className="text-sm font-medium hover:underline">{orderMap.get(p.orderId)?.orderNumber ?? p.orderId}</Link><span className="tabular font-medium">{formatINR(p.amount)}</span></div><p className="text-xs text-muted-foreground">{customerMap.get(p.customerId)?.name} · {methodLabel(p)}</p><p className="break-all font-mono text-xs">{p.reference}</p><div className="flex items-center justify-between gap-2"><PaymentStatusBadge status={p.status} /><span className="text-xs text-muted-foreground">{formatDateTime(p.transactionDate)}</span></div></div>} />
  </div>;
}
