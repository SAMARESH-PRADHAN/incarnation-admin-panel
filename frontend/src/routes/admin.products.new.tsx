import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { ProductForm } from "@/components/products/ProductForm";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/products/new")({
  head: () => pageHead("Add Product", "Create a new customizable product in the Incarnation catalogue."),
  component: NewProduct,
});

function NewProduct() {
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow="Products" title="Add Product" description="Create a customizable uniform or apparel product." />
      <ProductForm kind="standard" />
    </div>
  );
}
