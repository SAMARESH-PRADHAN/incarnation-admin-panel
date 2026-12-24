import { createFileRoute } from "@tanstack/react-router";
import { ProductListPage } from "@/components/products/ProductListPage";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/exclusive-products/")({
  head: () => pageHead("Exclusive Products", "Manage Incarnation Exclusive ready-made products."),
  component: () => <ProductListPage kind="exclusive" />,
});
