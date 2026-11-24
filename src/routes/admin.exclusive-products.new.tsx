import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { ProductForm } from "@/components/products/ProductForm";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/exclusive-products/new")({
  head: () => pageHead("Add Exclusive Product", "Create a new ready-made Incarnation Exclusive product."),
  component: NewExclusive,
});

function NewExclusive() {
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow="Incarnation Exclusive" title="Add Exclusive Product" description="Ready-made pieces are sold as-is — no category, subcategory or customization." />
      <ProductForm kind="exclusive" />
    </div>
  );
}
