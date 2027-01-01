import { useMemo, useState } from "react";
import { useSalesFilters } from "@/hooks/use-sales-filters";
import { filterOrders } from "@/lib/sales-filters";
import { Link, useNavigate } from "@tanstack/react-router";
import { endOfDay, startOfDay } from "date-fns";
import { Download, Eye, FileDown, MoreHorizontal, RefreshCw, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/common/PageHeader";
import { FilterBar, FilterField } from "@/components/common/FilterBar";
import { SearchInput } from "@/components/common/SearchInput";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { DateRangePicker, type PickerRange } from "@/components/common/DateRangePicker";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductThumb } from "@/components/common/ProductThumb";
import { TableSkeleton } from "@/components/common/Skeletons";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { StatusUpdateDialog } from "./StatusUpdateDialog";
import { useSettings } from "@/hooks/use-store";
import { useOrders, usePayments } from "@/hooks/use-operations";
import { ORDER_STATUSES, ORDER_STATUS_SEQUENCE, ORDER_STATUS_LABEL, PAYMENT_STATUSES, PAYMENT_STATUS_LABEL } from "@/config/order-status";
import { formatDate, formatDateTime, formatINR } from "@/lib/format";
import { exportToExcel } from "@/lib/export";
import { ExportButton } from "@/components/common/ExportButton";
import { downloadInvoice } from "@/lib/invoice";
import type { Order, OrderStatus, Payment } from "@/types";

const ALL = "all";
interface Filters {
  q: string;
  status: string;
  payment: string;
  dates: PickerRange;
}
const EMPTY: Filters = { q: "", status: ALL, payment: ALL, dates: {} };

export function OrdersListPage() {
  const { data: ordersData, isLoading } = useOrders({ pageSize: 50 });
  const { data: paymentsData } = usePayments({ pageSize: 50 });
  const orders = (ordersData?.items ?? []) as Order[];
  const payments = (paymentsData?.items ?? []) as Payment[];
  const settings = useSettings();
  const loading = isLoading;
  const navigate = useNavigate();
  const { filters, setFilters, reset, dates, setDates } = useSalesFilters("/admin/orders");
  const f = { q: filters.q ?? "", status: filters.status ?? ALL, payment: filters.payment ?? ALL, dates };
  const setF = (next: Filters) => { setFilters({ q: next.q, status: next.status, payment: next.payment }); };
  const [editing, setEditing] = useState<{ order: Order; status?: OrderStatus } | null>(null);
  const payById = useMemo(() => new Map(payments.map((p) => [p.id, p])), [payments]);

  const filtered = filterOrders(orders, payments, filters);

  const activeCount = (f.status !== ALL ? 1 : 0) + (f.payment !== ALL ? 1 : 0) + (f.dates.from ? 1 : 0);
  const view = (o: Order) => navigate({ to: "/admin/orders/$id", params: { id: o.id } });

  const exportExcel = async () => {
    return exportToExcel(`incarnation-orders-${formatDate(new Date()).replace(/ /g, "-")}`, [
      {
        name: "Orders",
        rows: filtered.map((o) => {
         const p = payById.get(o.paymentId) ?? payments.find((x) => String(x.orderId) === String(o.id));
          return {
            "Order No.": o.orderNumber,
            Date: new Date(o.createdAt),
            Customer: o.customerName,
            Email: o.customerEmail,
            Phone: o.customerPhone,
            Product: o.productName,
            Code: o.productCode,
            Quantity: o.quantity,
            Print: o.customization?.printTypeName ?? "—",
            "Base (₹)": o.pricing?.baseAmount ?? Number((o as unknown as { subtotal?: number }).subtotal ?? 0),
            "Print (₹)": o.pricing?.printCharges ?? Number((o as unknown as { printCostTotal?: number }).printCostTotal ?? 0),
            "Discounts (₹)": o.pricing
              ? o.pricing.quantityDiscount + o.pricing.couponDiscount
              : Number((o as unknown as { bulkDiscountAmount?: number }).bulkDiscountAmount ?? 0) +
                Number((o as unknown as { couponDiscountAmount?: number }).couponDiscountAmount ?? 0),
            "GST (₹)": o.pricing?.gst ?? Number((o as unknown as { gstAmount?: number }).gstAmount ?? 0),
            "Total (₹)": o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0),
           Status: ORDER_STATUS_LABEL[o.status] ?? o.status,
            Payment: p ? PAYMENT_STATUS_LABEL[p.status] : "—",
            Method: p?.method ?? "—",
          };
        }),
      },
    ]);
  };

  const invoice = async (o: Order) => {
    await downloadInvoice(o, payById.get(o.paymentId), settings.storeName);
    toast.success(`Invoice for ${o.orderNumber} downloaded.`);
  };

  const actions = (o: Order) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${o.orderNumber}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => view(o)}><Eye /> View details</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setEditing({ order: o })}><RefreshCw /> Update status…</DropdownMenuItem>
        <DropdownMenuItem onClick={() => void invoice(o)}><FileDown /> Download invoice</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-[11px] uppercase tracking-wider text-muted-foreground">Quick status</DropdownMenuLabel>
        {ORDER_STATUS_SEQUENCE.filter((s) => s !== o.status).map((s) => (
          <DropdownMenuItem key={s} onClick={() => setEditing({ order: o, status: s })}>{ORDER_STATUS_LABEL[s]}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const columns: Column<Order>[] = [
    {
      id: "order",
      header: "Order",
      sortValue: (o) => o.createdAt,
      cell: (o) => (
        <div>
          <p className="font-medium text-foreground">{o.orderNumber}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(o.createdAt)}</p>
        </div>
      ),
    },
    {
      id: "customer",
      header: "Customer",
      sortValue: (o) => o.customerName,
      cell: (o) => (
        <div>
          <p className="text-foreground">{o.customerName}</p>
          <p className="text-xs text-muted-foreground">{o.customerPhone}</p>
        </div>
      ),
    },
    {
      id: "product",
      header: "Product",
      cell: (o) => (
        <div className="flex items-center gap-3">
          <ProductThumb src={o.productImage} alt={o.productName} className="size-9" />
          <div className="max-w-[220px]">
            <p className="truncate text-foreground">{o.productName ?? "Order"}</p>
            <p className="text-xs text-muted-foreground">{o.customization?.printTypeName ?? "—"}</p>
          </div>
        </div>
      ),
    },
    { id: "qty", header: "Qty", align: "right", sortValue: (o) => o.quantity ?? 0, cell: (o) => <span className="tabular">{o.quantity ?? 0}</span> },
    {
      id: "total",
      header: "Total",
      align: "right",
      sortValue: (o) => o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0),
      cell: (o) => (
        <span className="tabular font-medium">
          {formatINR(o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0))}
        </span>
      ),
    },
    { id: "status", header: "Status", sortValue: (o) => o.status, cell: (o) => <OrderStatusBadge status={o.status} /> },
    {
      id: "payment",
      header: "Payment",
      cell: (o) => {
            const p = payById.get(o.paymentId) ?? payments.find((x) => String(x.orderId) === String(o.id));
        return p ? <PaymentStatusBadge status={p.status} /> : "—";
      },
    },
    { id: "actions", header: <span className="sr-only">Actions</span>, align: "right", cell: actions },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales"
        title="Orders"
        description="Every order with its customization, pricing and fulfilment status."
        actions={
          <ExportButton action={exportExcel} disabled={!filtered.length} />
        }
      />
      <FilterBar
        search={<SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Search order no., customer, phone or product…" label="Search orders" />}
        activeCount={activeCount}
        onReset={reset}
      >
        <FilterField label="Order status">
          <SimpleSelect ariaLabel="Order status" value={f.status} onChange={(status) => setF({ ...f, status })} options={[{ value: ALL, label: "All statuses" }, ...ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] }))]} />
        </FilterField>
        <FilterField label="Payment">
          <SimpleSelect ariaLabel="Payment status" value={f.payment} onChange={(payment) => setF({ ...f, payment })} options={[{ value: ALL, label: "All payments" }, ...PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABEL[s] }))]} />
        </FilterField>
        <FilterField label="Order date" className="lg:w-64">
          <DateRangePicker value={f.dates} onChange={setDates} />
        </FilterField>
      </FilterBar>
      {loading ? (
        <TableSkeleton />
      ) : (
        <DataTable
          caption="Orders"
          rows={filtered}
          columns={columns}
          getRowId={(o) => o.id}
          initialSort={{ id: "order", dir: "desc" }}
          onRowClick={view}
          empty={<EmptyState icon={ShoppingBag} title="No orders found" description="Try a different search or clear the filters." actions={<Button variant="outline" onClick={reset}>Reset Filters</Button>} />}
          mobileCard={(o) => {
                    const p = payById.get(o.paymentId) ?? payments.find((x) => String(x.orderId) === String(o.id));
            return (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <Link to="/admin/orders/$id" params={{ id: o.id }} className="min-w-0">
                  <p className="font-medium text-foreground">{o.orderNumber}</p>
                  <p className="truncate text-xs text-muted-foreground">{o.customerName} · {o.productName}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <OrderStatusBadge status={o.status} />
                    {p && <PaymentStatusBadge status={p.status} />}
                  </div>
                </Link>
                <div className="flex flex-col items-end gap-1">
                  <span className="tabular font-medium">
                    {formatINR(o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0))}
                  </span>
                  {actions(o)}
                </div>
              </div>
            );
          }}
        />
      )}
      <StatusUpdateDialog order={editing?.order ?? null} initialStatus={editing?.status} onOpenChange={(o) => !o && setEditing(null)} />
    </div>
  );
}
