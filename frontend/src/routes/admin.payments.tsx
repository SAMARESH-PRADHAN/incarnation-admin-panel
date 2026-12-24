import { createFileRoute } from "@tanstack/react-router";
import { PaymentsPage } from "@/components/payments/PaymentsPage";
import { validateSalesFilters } from "@/lib/sales-filters";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/payments")({
  validateSearch: validateSalesFilters,
  head: () => pageHead("Payments", "Payment transactions, methods, references and statuses."),
  component: PaymentsPage,
});
