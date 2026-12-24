import { createFileRoute } from "@tanstack/react-router";
import { PrintSettingsPage } from "@/components/pricing/PrintSettingsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/print-settings")({
  head: () => pageHead("Print Settings", "Print Settings in the Incarnation Admin Panel."),
  component: PrintSettingsPage,
});
