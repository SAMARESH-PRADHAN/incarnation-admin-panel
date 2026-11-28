import { createFileRoute } from "@tanstack/react-router";
import { OrderUpdatesPage } from "@/components/orders/OrderUpdatesPage";
import { validateSalesFilters } from "@/lib/sales-filters";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/order-updates")({
  validateSearch: validateSalesFilters,
  head: () => pageHead("Order Updates", "Manage order fulfilment and record status updates with notes."),
  component: OrderUpdatesPage,
});
