import { createFileRoute } from "@tanstack/react-router";
import { CouponsPage } from "@/components/coupons/CouponsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/coupons")({
  head: () => pageHead("Coupon Codes", "Coupon Codes in the Incarnation Admin Panel."),
  component: CouponsPage,
});
