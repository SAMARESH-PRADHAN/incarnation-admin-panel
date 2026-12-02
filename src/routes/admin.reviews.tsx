import { createFileRoute } from "@tanstack/react-router";
import { ReviewsPage } from "@/components/reviews/ReviewsPage";
import { pageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin/reviews")({
  head: () => pageHead("Reviews", "Reviews in the Incarnation Admin Panel."),
  component: ReviewsPage,
});
