import { createFileRoute } from "@tanstack/react-router";
import { ProductDetail } from "@/components/products/ProductDetail";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/exclusive-products/$id/")({
  head: () => pageHead("Exclusive Product Details", "Gallery, pricing and care details for an Incarnation Exclusive product."),
  component: ExclusiveView,
});

function ExclusiveView() {
  const { id } = Route.useParams();
  return <ProductDetail kind="exclusive" id={id} />;
}
