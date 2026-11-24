import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductForm } from "@/components/products/ProductForm";
import { ExclusiveProductService } from "@/services";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/exclusive-products/$id/edit")({
  head: () => pageHead("Edit Exclusive Product", "Update an Incarnation Exclusive ready-made product."),
  component: EditExclusive,
});

function EditExclusive() {
  const { id } = Route.useParams();
  const product = ExclusiveProductService.get(id);
  if (!product) return <div className="card-surface"><EmptyState title="Product not found" description="It may have been deleted." /></div>;
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow={<span className="font-mono normal-case tracking-normal">{product.code}</span>} title={`Edit ${product.name}`} />
      <ProductForm kind="exclusive" product={product} />
    </div>
  );
}
