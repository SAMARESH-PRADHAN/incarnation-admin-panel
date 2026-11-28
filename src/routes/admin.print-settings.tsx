import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/common/PendingModule";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/print-settings")({
  head: () => pageHead("Print Settings", "Print Settings in the Incarnation Admin Panel."),
  component: () => <PendingModule title="Print Settings" />,
});
