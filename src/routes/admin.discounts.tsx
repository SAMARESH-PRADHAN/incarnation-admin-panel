import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/common/PendingModule";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/discounts")({
  head: () => pageHead("Discounts", "Discounts in the Incarnation Admin Panel."),
  component: () => <PendingModule title="Discounts" />,
});
