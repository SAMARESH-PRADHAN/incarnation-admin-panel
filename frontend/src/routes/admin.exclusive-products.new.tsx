import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { ProductForm } from "@/components/products/ProductForm";
import { toBaseProduct } from "@/components/products/product-kind";
import { useProduct } from "@/hooks/use-catalog";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/admin/exclusive-products/new")({
  validateSearch: (s: Record<string, unknown>): { copyId?: string | undefined } =>
    typeof s["copyId"] === "string" ? { copyId: s["copyId"] } : {},
  head: () => pageHead("Add Exclusive Product", "Create a new ready-made product in the Incarnation Exclusive catalogue."),
  component: NewExclusiveProduct,
});

function NewExclusiveProduct() {
  const { copyId } = Route.useSearch();
  const { data, isLoading } = useProduct(copyId);
  if (copyId && isLoading) return <div className="p-8 text-sm text-muted-foreground">Loading product…</div>;
  const copied = data?.item ? toBaseProduct(data.item) : undefined;
  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader eyebrow="Incarnation Exclusive" title="Add Exclusive Product" description="Create a ready-made product without category or print customization." />
      <ProductForm key={copied?.id ?? "new"} kind="exclusive" product={copied} isCopy={!!copied} />
    </div>
  );
}