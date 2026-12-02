import { createFileRoute } from "@tanstack/react-router";
import { DiscountsPage } from "@/components/pricing/DiscountsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/discounts")({
  head: () => pageHead("Discounts", "Discounts in the Incarnation Admin Panel."),
  component: DiscountsPage,
});
