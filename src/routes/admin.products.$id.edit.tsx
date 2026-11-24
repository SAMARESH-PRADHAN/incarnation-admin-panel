import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ProductForm } from "@/components/products/ProductForm";
import { ProductService } from "@/services";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/products/$id/edit")({
  head: () => pageHead("Edit Product", "Update product details, pricing, images and care instructions."),
  component: EditProduct,
});

function EditProduct() {
  const { id } = Route.useParams();
  const product = ProductService.get(id);
  if (!product) return <div className="card-surface"><EmptyState title="Product not found" description="It may have been deleted." /></div>;
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow={<span className="font-mono normal-case tracking-normal">{product.code}</span>} title={`Edit ${product.name}`} />
      <ProductForm kind="standard" product={product} />
    </div>
  );
}
