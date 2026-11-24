import { createFileRoute } from "@tanstack/react-router";
import { ProductDetail } from "@/components/products/ProductDetail";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/products/$id/")({
  head: () => pageHead("Product Details", "Product gallery, pricing, overview, wash care and design guidelines."),
  component: ProductView,
});

function ProductView() {
  const { id } = Route.useParams();
  return <ProductDetail kind="standard" id={id} />;
}
