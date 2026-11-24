import { createFileRoute } from "@tanstack/react-router";
import { ProductListPage } from "@/components/products/ProductListPage";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/products/")({
  head: () => pageHead("Products", "Manage customizable uniform and apparel products by category and subcategory."),
  component: () => <ProductListPage kind="standard" />,
});
