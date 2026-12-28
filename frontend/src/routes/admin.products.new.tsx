import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { ProductForm } from "@/components/products/ProductForm";
import { toBaseProduct } from "@/components/products/product-kind";
import { useProduct } from "@/hooks/use-catalog";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/products/new")({
    validateSearch: (s: Record<string, unknown>): { copyId?: string | undefined } =>
    typeof s["copyId"] === "string" ? { copyId: s["copyId"] } : {},
  head: () => pageHead("Add Product", "Create a new customizable product in the Incarnation catalogue."),
  component: NewProduct,
});

function NewProduct() {
  const { copyId } = Route.useSearch();
  const { data, isLoading } = useProduct(copyId);
  if (copyId && isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading product…</div>;
  const copied = data?.item ? toBaseProduct(data.item) : undefined;
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow="Products" title="Add Product" description="Create a customizable uniform or apparel product." />
      <ProductForm key={copied?.id ?? "new"} kind="standard" product={copied} isCopy={!!copied} />
    </div>
  );
}