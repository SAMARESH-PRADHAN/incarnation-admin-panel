import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/common/PendingModule";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/reviews")({
  head: () => pageHead("Reviews", "Reviews in the Incarnation Admin Panel."),
  component: () => <PendingModule title="Reviews" />,
});
