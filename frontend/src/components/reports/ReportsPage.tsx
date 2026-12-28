import { useState } from "react";
import { IndianRupee, ShoppingBag, Users, BadgePercent } from "lucide-react";
import { ExportButton } from "@/components/common/ExportButton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { PeriodSelect, type PeriodValue } from "@/components/common/PeriodSelect";
import { EmptyState } from "@/components/common/EmptyState";
import { ChartCard } from "@/components/charts/ChartCard";
import { SalesOverviewChart, HorizontalBarChart, DonutChart, ColumnChart } from "@/components/charts/Charts";
import { DataTable } from "@/components/tables/DataTable";
import { useCustomers, useOrders, usePayments, useReviews } from "@/hooks/use-operations";
import { computeDashboardKpis, ordersInRange, salesSeries, categorySales, subcategorySales, productPerformance, statusBreakdown, customerReport, customerStats, paymentSummary, ratingSummary } from "@/lib/analytics";
import { resolvePeriod, inRange } from "@/lib/date-range";
import { formatINR, formatNumber, formatDateTime } from "@/lib/format";
import { exportToExcel, type ExcelSheet } from "@/lib/export";
import type { Customer, Order, Payment, Review } from "@/types";

const REPORT_TABS = ["Sales", "Products", "Categories", "Customers", "Payments", "Discounts", "Reviews"];
export function ReportsPage() {
  const { data: ordersData } = useOrders({ pageSize: 50 });
  const { data: paymentsData } = usePayments({ pageSize: 50 });
  const { data: customersData } = useCustomers({ pageSize: 50 });
  const { data: reviewsData } = useReviews({ pageSize: 50 });
  const orders = (ordersData?.items ?? []) as Order[];
  const payments = (paymentsData?.items ?? []) as Payment[];
  const customers = (customersData?.items ?? []) as Customer[];
  const reviews = (reviewsData?.items ?? []) as Review[];
  const [period, setPeriod] = useState<PeriodValue>({ preset: "this_month", custom: {} }); const [tab, setTab] = useState("Sales");
  const range = resolvePeriod(period.preset, period.custom); const os = ordersInRange(orders, range); const ps = payments.filter((p) => inRange(p.transactionDate, range)); const rs = reviews.filter((r) => inRange(r.createdAt, range));
  const kpis = computeDashboardKpis(orders, payments, range); const series = salesSeries(orders, range); const products = productPerformance(os); const categories = categorySales(os); const subcategories = subcategorySales(os); const cr = customerReport(customers, orders, range); const rating = ratingSummary(rs);
  const customerRows = customers.map((c) => ({ id: c.id, name: c.name, company: c.company ?? "", ...customerStats(c.id, os) })).filter((c) => c.orders > 0).sort((a, b) => b.spent - a.spent);
  const discounts = os.filter((o) => {
    const r = o as unknown as { bulkDiscountAmount?: number; couponDiscountAmount?: number };
    const qd = o.pricing?.quantityDiscount ?? Number(r.bulkDiscountAmount ?? 0);
    const cd = o.pricing?.couponDiscount ?? Number(r.couponDiscountAmount ?? 0);
    return o.status !== "cancelled" && String(o.status) !== "Cancelled" && (qd > 0 || cd > 0);
  });
  const couponRows = [...new Set(discounts.map((o) => o.pricing?.couponCode ?? (o as unknown as { couponCode?: string | null }).couponCode).filter((c): c is string => !!c))].map((code) => {
    const used = discounts.filter((o) => (o.pricing?.couponCode ?? (o as unknown as { couponCode?: string | null }).couponCode) === code);
    return {
      code,
      orders: used.length,
      discount: used.reduce((s, o) => s + (o.pricing?.couponDiscount ?? Number((o as unknown as { couponDiscountAmount?: number }).couponDiscountAmount ?? 0)), 0),
      revenue: used.reduce((s, o) => s + (o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0)), 0),
    };
  });
  const context = `${range.start.getFullYear() < 2001 ? "All time" : range.start.toLocaleDateString("en-IN")} – ${range.end.toLocaleDateString("en-IN")}`;
  const sheets: ExcelSheet[] = [
    { name: "Executive Summary", columns: [{ key: "Metric" }, { key: "Amount (₹)", summary: "none" }, { key: "Count", summary: "none" }], rows: [
      { Metric: "Sales revenue", "Amount (₹)": kpis.sales.value },
      { Metric: "Average order value", "Amount (₹)": kpis.aov.value },
      { Metric: "Payments received", "Amount (₹)": kpis.completed.value },
      { Metric: "Pending payments", "Amount (₹)": kpis.pending.value },
      { Metric: "Discounts given", "Amount (₹)": kpis.discounts.value },
      { Metric: "Total orders", Count: kpis.orders.value },
      { Metric: "Units sold", Count: kpis.units.value },
      { Metric: "Active buyers", Count: cr.activeBuyers },
    ] },
    { name: "Sales", rows: os.map((o) => ({ Order: o.orderNumber, Date: new Date(o.createdAt), Customer: o.customerName, Product: o.productName, Quantity: o.quantity, "Total (₹)": o.pricing?.total ?? Number((o as unknown as { totalAmount?: number }).totalAmount ?? 0), Status: o.status, "GST (₹)": o.pricing?.gst ?? Number((o as unknown as { gstAmount?: number }).gstAmount ?? 0) })) },
    { name: "Revenue", rows: series.map((s) => ({ Period: s.key, "Revenue (₹)": s.revenue, Orders: s.orders })) },
    { name: "Order Volume", rows: statusBreakdown(os).map((s) => ({ Status: s.label, Orders: s.count })) },
    { name: "Products", rows: products.map((p) => ({ SKU: p.code, Product: p.name, Category: p.category, Orders: p.orders, Units: p.units, "Revenue (₹)": p.revenue, "Average price (₹)": p.avgPrice })) },
    { name: "Categories", rows: categories.map((c) => ({ Category: c.name, Orders: c.orders, Units: c.units, "Revenue (₹)": c.revenue, "Share (%)": c.share })) },
    { name: "Customers", rows: customerRows.map((c) => ({ Customer: c.name, Company: c.company, Orders: c.orders, "Spend (₹)": c.spent, "Average order (₹)": c.aov })) },
    { name: "Payments", rows: ps.map((p) => ({ "Transaction ID": p.id, "Gateway reference ID": p.reference, Method: p.method, Status: p.status, "Amount (₹)": p.amount, "Paid (₹)": p.amountPaid, Date: new Date(p.transactionDate) })) },
     { name: "Discounts", rows: discounts.map((o) => {
   const r = o as unknown as { bulkDiscountAmount?: number; couponCode?: string | null; couponDiscountAmount?: number; totalAmount?: number };
   return { Order: o.orderNumber, "Quantity discount (₹)": o.pricing?.quantityDiscount ?? Number(r.bulkDiscountAmount ?? 0), Coupon: o.pricing?.couponCode ?? r.couponCode ?? "", "Coupon discount (₹)": o.pricing?.couponDiscount ?? Number(r.couponDiscountAmount ?? 0), "Revenue (₹)": o.pricing?.total ?? Number(r.totalAmount ?? 0) };
 }) },
    { name: "Reviews", rows: rs.map((r) => ({ "Product ID": r.productId, Rating: r.rating, Title: r.title, Status: r.status, Date: new Date(r.createdAt) })) },
    { name: "Subcategories", rows: subcategories.map((s) => ({ Subcategory: s.name, Orders: s.orders, Units: s.units, "Revenue (₹)": s.revenue })) },
  ];
  const download = (all: boolean) => exportToExcel(all ? "incarnation-reports" : `incarnation-${tab.toLowerCase()}-report`, (all ? sheets : sheets.filter((s) => s.name === tab)).map((sheet) => ({ ...sheet, context })));
  const empty = <EmptyState title="No activity in this period" />;
  return <div className="space-y-6"><PageHeader eyebrow="Overview" title="Reports" actions={<><ExportButton disabled={!sheets.find((s) => s.name === tab)?.rows.length} action={() => download(false)} label="Export current sheet" /><ExportButton action={() => download(true)} primary /></>} />
    <PeriodSelect value={period} onChange={setPeriod} presets={["today", "yesterday", "this_week", "last_week", "this_month", "last_month", "last_30", "last_90", "all", "custom"]} />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Sales revenue" icon={IndianRupee} value={formatINR(kpis.sales.value)} change={kpis.sales.change} /><StatCard label="Orders" icon={ShoppingBag} value={formatNumber(kpis.orders.value)} change={kpis.orders.change} /><StatCard label="Active buyers" icon={Users} value={cr.activeBuyers} /><StatCard label="Discounts given" icon={BadgePercent} value={formatINR(kpis.discounts.value)} change={kpis.discounts.change} /></div>
    <Tabs value={tab} onValueChange={setTab}><TabsList className="mb-5 h-auto w-full justify-start overflow-x-auto">{REPORT_TABS.map((name) => <TabsTrigger key={name} value={name}>{name}</TabsTrigger>)}</TabsList>
      <TabsContent value="Sales" className="space-y-6"><ChartCard title="Revenue & order volume"><SalesOverviewChart data={series} /></ChartCard><div className="grid gap-6 lg:grid-cols-2"><ChartCard title="Order fulfilment"><DonutChart data={statusBreakdown(os).map((s) => ({ key: s.status, label: s.label, value: s.count }))} centerLabel="Orders" centerValue={String(os.length)} /></ChartCard><div className="grid gap-4 sm:grid-cols-2"><StatCard label="Average order value" value={formatINR(kpis.aov.value)} change={kpis.aov.change} /><StatCard label="Units sold" value={formatNumber(kpis.units.value)} change={kpis.units.change} /><StatCard label="Payments received" value={formatINR(kpis.completed.value)} /><StatCard label="Pending payments" value={formatINR(kpis.pending.value)} /></div></div></TabsContent>
      <TabsContent value="Products" className="space-y-6"><ChartCard title="Top products by revenue"><HorizontalBarChart data={products.slice(0, 8).map((p) => ({ name: p.name, value: p.revenue }))} /></ChartCard><DataTable rows={products} getRowId={(p) => p.productId} empty={empty} columns={[{ id: "product", header: "Product", cell: (p) => <div>{p.name}<p className="text-xs text-muted-foreground">{p.code}</p></div> }, { id: "units", header: "Units", align: "right", sortValue: (p) => p.units, cell: (p) => p.units }, { id: "orders", header: "Orders", align: "right", sortValue: (p) => p.orders, cell: (p) => p.orders }, { id: "revenue", header: "Revenue", align: "right", sortValue: (p) => p.revenue, cell: (p) => formatINR(p.revenue) }, { id: "avg", header: "Average / piece", align: "right", cell: (p) => formatINR(p.avgPrice) }]} /></TabsContent>
      <TabsContent value="Categories" className="space-y-6"><ChartCard title="Category revenue"><HorizontalBarChart data={categories.map((c) => ({ name: c.name, value: c.revenue }))} /></ChartCard><GroupTable rows={categories} /><h2 className="font-display text-2xl">Subcategory performance</h2><GroupTable rows={subcategories} /></TabsContent>
      <TabsContent value="Customers" className="space-y-6"><div className="grid gap-4 sm:grid-cols-3"><StatCard label="New buyers" value={cr.newCustomers} /><StatCard label="Returning buyers" value={cr.returningCustomers} /><StatCard label="Average spend / buyer" value={formatINR(cr.avgSpend)} /></div><DataTable rows={customerRows} getRowId={(c) => c.id} empty={empty} columns={[{ id: "name", header: "Customer", sortValue: (c) => c.name, cell: (c) => <div>{c.name}<p className="text-xs text-muted-foreground">{c.company}</p></div> }, { id: "orders", header: "Orders", align: "right", sortValue: (c) => c.orders, cell: (c) => c.orders }, { id: "spent", header: "Period spend", align: "right", sortValue: (c) => c.spent, cell: (c) => formatINR(c.spent) }, { id: "avg", header: "Average order", align: "right", cell: (c) => formatINR(c.aov) }]} /></TabsContent>
      <TabsContent value="Payments" className="space-y-6"><ChartCard title="Payment status"><DonutChart data={paymentSummary(ps).map((p) => ({ key: p.status, label: p.label, value: p.count }))} centerLabel="Payments" centerValue={String(ps.length)} /></ChartCard><DataTable rows={paymentSummary(ps)} getRowId={(p) => p.status} empty={empty} columns={[{ id: "status", header: "Status", cell: (p) => p.label }, { id: "count", header: "Transactions", align: "right", cell: (p) => p.count }, { id: "amount", header: "Transaction value", align: "right", cell: (p) => formatINR(p.amount) }]} /><ChartCard title="Payment methods"><ColumnChart data={[...new Set(ps.map((p) => p.method))].map((method) => ({ name: method === "Cash on Delivery" ? "COD" : method, value: ps.filter((p) => p.method === method).length }))} label="Payments" /></ChartCard></TabsContent>
   <TabsContent value="Discounts" className="space-y-6"><div className="grid gap-4 sm:grid-cols-3"><StatCard label="Quantity discounts" value={formatINR(discounts.reduce((s, o) => s + (o.pricing?.quantityDiscount ?? Number((o as unknown as { bulkDiscountAmount?: number }).bulkDiscountAmount ?? 0)), 0))} /><StatCard label="Coupon discounts" value={formatINR(discounts.reduce((s, o) => s + (o.pricing?.couponDiscount ?? Number((o as unknown as { couponDiscountAmount?: number }).couponDiscountAmount ?? 0)), 0))} /><StatCard label="Coupon redemptions" value={kpis.couponUsage.value} /></div><DataTable rows={couponRows} getRowId={(c) => c.code} empty={empty} columns={[{ id: "coupon", header: "Coupon", cell: (c) => c.code }, { id: "orders", header: "Redemptions", align: "right", sortValue: (c) => c.orders, cell: (c) => c.orders }, { id: "discount", header: "Discount given", align: "right", sortValue: (c) => c.discount, cell: (c) => formatINR(c.discount) }, { id: "revenue", header: "Order revenue", align: "right", sortValue: (c) => c.revenue, cell: (c) => formatINR(c.revenue) }]} /></TabsContent>
         <TabsContent value="Reviews" className="space-y-6"><div className="grid gap-4 sm:grid-cols-3"><StatCard label="Average rating" value={`${rating.avg.toFixed(1)} / 5`} /><StatCard label="Reviews received" value={rating.total} /><StatCard label="Awaiting approval" value={rs.filter((r) => r.status === "pending").length} /></div><ChartCard title="Rating distribution"><ColumnChart data={rating.dist.map((d) => ({ name: d.label, value: d.count }))} label="Reviews" /></ChartCard></TabsContent>
    </Tabs>
  </div>;
}
function GroupTable({ rows }: { rows: ReturnType<typeof categorySales> }) {
  return <DataTable rows={rows} getRowId={(c) => c.id} columns={[{ id: "name", header: "Category", cell: (c) => c.name }, { id: "orders", header: "Orders", align: "right", sortValue: (c) => c.orders, cell: (c) => c.orders }, { id: "units", header: "Units", align: "right", sortValue: (c) => c.units, cell: (c) => c.units }, { id: "revenue", header: "Revenue", align: "right", sortValue: (c) => c.revenue, cell: (c) => formatINR(c.revenue) }, { id: "share", header: "Share", align: "right", cell: (c) => `${c.share.toFixed(1)}%` }]} />;
}
