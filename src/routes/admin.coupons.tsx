import { createFileRoute } from "@tanstack/react-router";
import { PendingModule } from "@/components/common/PendingModule";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/coupons")({
  head: () => pageHead("Coupon Codes", "Coupon Codes in the Incarnation Admin Panel."),
  component: () => <PendingModule title="Coupon Codes" />,
});
