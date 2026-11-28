import { createFileRoute } from "@tanstack/react-router";
import { CustomersPage } from "@/components/customers/CustomersPage";
import { validateSalesFilters } from "@/lib/sales-filters";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/customers/")({
  validateSearch: validateSalesFilters,
  head: () => pageHead("Customers", "Customer directory, lifetime value and purchase history."),
  component: CustomersPage,
});
