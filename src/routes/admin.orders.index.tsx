import { createFileRoute } from "@tanstack/react-router";
import { OrdersListPage } from "@/components/orders/OrdersListPage";
import { validateSalesFilters } from "@/lib/sales-filters";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/orders/")({
  validateSearch: validateSalesFilters,
  head: () => pageHead("Orders", "Search, filter, update and export customer orders."),
  component: OrdersListPage,
});
