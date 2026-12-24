import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BadgePercent,
  Boxes,
  CircleCheck,
  CircleOff,
  Clock,
  Gem,
  IndianRupee,
  Package,
  Plus,
  Printer,
  Receipt,
  ShoppingBag,
  Ticket,
  Users,
  Wallet,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionCard } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { PeriodTabs } from "@/components/common/PeriodSelect";
import { DateRangePicker, type PickerRange } from "@/components/common/DateRangePicker";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/common/StatusBadge";
import { ProductThumb } from "@/components/common/ProductThumb";
import { ChartSkeleton, StatGridSkeleton } from "@/components/common/Skeletons";
import { SalesOverviewChart, DonutChart, HorizontalBarChart } from "@/components/charts/Charts";
import { useSettings } from "@/hooks/use-store";
import { useProducts } from "@/hooks/use-catalog";
import { useCustomers, useOrders, usePayments } from "@/hooks/use-operations";
import { resolvePeriod, PERIOD_LABEL, type PeriodPreset } from "@/lib/date-range";
import type { Customer, Order, Payment } from "@/types";
import {
  categorySales,
  computeDashboardKpis,
  customerStatsMap,
  ordersInRange,
  paymentMap,
  productPerformance,
  salesSeries,
  statusBreakdown,
} from "@/lib/analytics";
import { formatDate, formatINR, formatINRCompact, formatNumber, initials } from "@/lib/format";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => pageHead("Dashboard", "Daily, weekly and monthly sales, orders and customer insights for Incarnation."),
  component: DashboardPage,
});

const PRESETS: PeriodPreset[] = ["today", "yesterday", "this_week", "last_week", "this_month", "last_month", "custom"];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function DashboardPage() {
  const settings = useSettings();
  const navigate = useNavigate();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const [custom, setCustom] = useState<PickerRange>({});
  const { data: ordersData, isLoading: ordersLoading } = useOrders({ pageSize: 50 });
  const { data: paymentsData } = usePayments({ pageSize: 50 });
  const { data: customersData } = useCustomers({ pageSize: 50 });
  const { data: productsData } = useProducts({ kind: "standard", pageSize: 50 });
  const { data: exclusiveData } = useProducts({ kind: "exclusive", pageSize: 50 });
  const loading = ordersLoading;
  const orders = (ordersData?.items ?? []) as Order[];
  const payments = (paymentsData?.items ?? []) as Payment[];
  const customers = (customersData?.items ?? []) as Customer[];
  const products = productsData?.items ?? [];
  const exclusive = exclusiveData?.items ?? [];

  const range = useMemo(() => resolvePeriod(preset, custom), [preset, custom]);
  const data = useMemo(() => {
    const inPeriod = ordersInRange(orders, range);
    return {
      kpis: computeDashboardKpis(orders, payments, range),
      series: salesSeries(orders, range),
      status: statusBreakdown(inPeriod),
      categories: categorySales(inPeriod),
      top: productPerformance(inPeriod).slice(0, 6),
      count: inPeriod.length,
    };
  }, [orders, payments, range]);

  const pm = useMemo(() => paymentMap(payments), [payments]);
  const recentOrders = useMemo(() => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 7), [orders]);
  const statsMap = useMemo(() => customerStatsMap(customers, orders), [customers, orders]);
  const recentCustomers = useMemo(
    () => [...customers].sort((a, b) => (statsMap.get(b.id)?.lastOrder ?? "").localeCompare(statsMap.get(a.id)?.lastOrder ?? "")).slice(0, 6),
    [customers, statsMap],
  );

  const all = [...products, ...exclusive];
  const activeCount = all.filter((p) => p.status === "active").length;
  const { kpis } = data;

  return (
    <div className="space-y-8 animate-fade-up">
      <PageHeader
        eyebrow={`${greeting()}, ${settings.adminName.split(" ")[0]} · ${formatDate(new Date())}`}
        title="Business overview"
        description={`Performance for ${PERIOD_LABEL[preset].toLowerCase()} compared with the previous period.`}
        actions={
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <PeriodTabs value={preset} onChange={setPreset} presets={PRESETS} />
            {preset === "custom" && <DateRangePicker className="sm:w-72" value={custom} onChange={setCustom} />}
          </div>
        }
      />

      {loading ? (
        <StatGridSkeleton count={8} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard featured label="Total Sales" icon={IndianRupee} value={formatINR(kpis.sales.value)} change={kpis.sales.change} />
            <StatCard label="Total Orders" icon={ShoppingBag} value={formatNumber(kpis.orders.value)} change={kpis.orders.change} />
            <StatCard label="Total Customers" icon={Users} value={formatNumber(kpis.customers.value)} change={kpis.customers.change} />
            <StatCard label="Average Order Value" icon={Receipt} value={formatINR(kpis.aov.value)} change={kpis.aov.change} />
            <StatCard label="Completed Payments" icon={Wallet} value={formatINR(kpis.completed.value)} change={kpis.completed.change} />
            <StatCard label="Pending Payments" icon={Clock} value={formatINR(kpis.pending.value)} change={kpis.pending.change} invert />
            <StatCard label="Total Discounts" icon={BadgePercent} value={formatINR(kpis.discounts.value)} change={kpis.discounts.change} invert />
            <StatCard label="Total Coupon Usage" icon={Ticket} value={formatNumber(kpis.couponUsage.value)} change={kpis.couponUsage.change} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total Products" icon={Boxes} value={formatNumber(all.length)} hint={`${products.length} customizable · ${exclusive.length} exclusive`} />
            <StatCard label="Active Products" icon={CircleCheck} value={formatNumber(activeCount)} hint="Visible on the storefront" />
            <StatCard label="Inactive Products" icon={CircleOff} value={formatNumber(all.length - activeCount)} hint="Hidden from customers" />
          </div>
        </>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        {loading ? (
          <>
            <div className="xl:col-span-2"><ChartSkeleton /></div>
            <ChartSkeleton />
          </>
        ) : (
          <>
            <SectionCard
              className="xl:col-span-2"
              title="Sales Overview"
              description={`Revenue and orders · ${formatDate(range.start)} – ${formatDate(range.end)}`}
              actions={
                <div className="text-right">
                  <p className="font-display text-2xl tabular">{formatINRCompact(kpis.sales.value)}</p>
                  <p className="text-xs text-muted-foreground">{data.count} orders</p>
                </div>
              }
            >
              <SalesOverviewChart data={data.series} />
            </SectionCard>
            <SectionCard title="Order Status" description="Orders placed in this period by current status">
              <DonutChart
                data={data.status.map((s) => ({ key: s.status, label: s.label, value: s.count }))}
                centerValue={formatNumber(data.count)}
                centerLabel="Orders"
              />
            </SectionCard>
          </>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <SectionCard className="xl:col-span-2" title="Category Sales" description="Revenue by category, including exclusive products">
          <HorizontalBarChart data={[...data.categories].sort((a, b) => b.revenue - a.revenue).map((c) => ({ name: c.name, value: c.revenue }))} />
        </SectionCard>
        <SectionCard
          className="xl:col-span-3"
          title="Top Products"
          description="Best performers by revenue"
          bodyClassName="p-0"
          actions={<Button asChild variant="ghost" size="sm"><Link to="/admin/reports">Full report <ArrowRight /></Link></Button>}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Product</th>
                  <th className="px-3 py-2.5 font-medium">Category</th>
                  <th className="px-3 py-2.5 text-right font-medium">Orders</th>
                  <th className="px-3 py-2.5 text-right font-medium">Qty Sold</th>
                  <th className="px-5 py-2.5 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {data.top.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-muted-foreground">No sales in this period yet.</td></tr>
                )}
                {data.top.map((p) => (
                  <tr key={p.productId} className="border-t transition-colors hover:bg-surface/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <ProductThumb src={p.image} alt={p.name} className="size-9" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">{p.code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-muted-foreground">{p.category}</td>
                    <td className="px-3 py-3 text-right tabular">{p.orders}</td>
                    <td className="px-3 py-3 text-right tabular">{formatNumber(p.units)}</td>
                    <td className="px-5 py-3 text-right font-medium tabular">{formatINR(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <SectionCard
          className="xl:col-span-3"
          title="Recent Orders"
          bodyClassName="p-0"
          actions={<Button asChild variant="ghost" size="sm"><Link to="/admin/orders">View all <ArrowRight /></Link></Button>}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-2.5 font-medium">Order ID</th>
                  <th className="px-3 py-2.5 font-medium">Customer</th>
                  <th className="px-3 py-2.5 font-medium">Product</th>
                  <th className="px-3 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-3 py-2.5 font-medium">Payment</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => {
                  const p = pm.get(o.paymentId);
                  return (
                    <tr
                      key={o.id}
                      className="cursor-pointer border-t transition-colors hover:bg-surface/70"
                      onClick={() => void navigate({ to: "/admin/orders/$id", params: { id: o.id } })}
                    >
                      <td className="px-5 py-3 font-mono text-xs">
                        <Link to="/admin/orders/$id" params={{ id: o.id }} className="hover:underline" onClick={(e) => e.stopPropagation()}>{o.orderNumber}</Link>
                      </td>
                      <td className="px-3 py-3">{o.customerName}</td>
                      <td className="max-w-[180px] truncate px-3 py-3 text-muted-foreground">{o.productName}</td>
                      <td className="px-3 py-3 text-right font-medium tabular">{formatINR(o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0))}</td>
                      <td className="px-3 py-3">{p && <PaymentStatusBadge status={p.status} />}</td>
                      <td className="px-3 py-3"><OrderStatusBadge status={o.status} /></td>
                      <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{formatDate(o.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard
          className="xl:col-span-2"
          title="Recent Customers"
          bodyClassName="p-0"
          actions={<Button asChild variant="ghost" size="sm"><Link to="/admin/customers">View all <ArrowRight /></Link></Button>}
        >
          <ul className="divide-y">
            {recentCustomers.map((c) => {
              const s = statsMap.get(c.id);
              return (
                <li key={c.id}>
                  <Link to="/admin/customers/$id" params={{ id: c.id }} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface/70">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">{initials(c.name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{c.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">{c.email}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-medium tabular">{formatINR(s?.spent ?? 0)}</span>
                      <span className="block text-[11px] text-muted-foreground">{s?.orders ?? 0} orders · {formatDate(s?.lastOrder)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      <SectionCard title="Quick actions" description="Jump straight into common tasks">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[
            { label: "Add Product", icon: Package, to: "/admin/products/new" as const },
            { label: "Add Exclusive Product", icon: Gem, to: "/admin/exclusive-products/new" as const },
            { label: "Create Coupon", icon: Ticket, to: "/admin/coupons" as const },
            { label: "Add Discount", icon: BadgePercent, to: "/admin/discounts" as const },
            { label: "Configure Print", icon: Printer, to: "/admin/print-settings" as const },
            { label: "View Orders", icon: ShoppingBag, to: "/admin/orders" as const },
          ].map((a) => (
            <Link
              key={a.label}
              to={a.to}
              className="group flex items-center gap-3 rounded-xl border bg-card p-3.5 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-ring/50 hover:shadow-[var(--shadow-card)]"
            >
              <span className="grid size-9 place-items-center rounded-lg bg-secondary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <a.icon className="size-4" />
              </span>
              <span className="flex-1">{a.label}</span>
              <Plus className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
