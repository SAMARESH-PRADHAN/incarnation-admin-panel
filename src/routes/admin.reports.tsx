import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/common/PendingModule";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/reports")({
  head: () => pageHead("Reports", "Reports in the Incarnation Admin Panel."),
  component: () => <PendingModule title="Reports" />,
});
