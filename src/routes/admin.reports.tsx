import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/components/reports/ReportsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/reports")({
  head: () => pageHead("Reports", "Reports in the Incarnation Admin Panel."),
  component: ReportsPage,
});
