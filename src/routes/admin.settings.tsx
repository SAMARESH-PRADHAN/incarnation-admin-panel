import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/settings")({
  head: () => pageHead("Settings", "Settings in the Incarnation Admin Panel."),
  component: SettingsPage,
});
