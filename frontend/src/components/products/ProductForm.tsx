import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Field, FormSection } from "@/components/forms/Field";
import { ImageUploader } from "@/components/forms/ImageUploader";
import { PointListEditor } from "@/components/forms/PointListEditor";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { CATEGORIES, getSubcategories } from "@/config/categories";
import { validateProduct, type ProductErrors, type ProductFormValues } from "@/lib/product-validation";
import { discountPercent } from "@/lib/pricing";
import { formatINR } from "@/lib/format";
import { useCreateProduct, useUpdateProduct } from "@/hooks/use-catalog";
import { ApiError } from "@/lib/api-client";
import { KIND_META, isStandard } from "./product-kind";
import type { BaseProduct, Product, ProductKind, ProductOverview } from "@/types";
import { DEFAULT_DESIGN_GUIDELINES, DEFAULT_WASH_CARE } from "@/data/seed-catalog";

const OVERVIEW_FIELDS: { key: keyof ProductOverview; label: string; placeholder: string }[] = [
  { key: "fabric", label: "Fabric", placeholder: "e.g. Poly-Cotton Twill" },
  { key: "fit", label: "Fit", placeholder: "e.g. Regular Fit" },
  { key: "gsm", label: "GSM", placeholder: "e.g. 210" },
  { key: "pattern", label: "Pattern", placeholder: "e.g. Solid" },
  { key: "closure", label: "Closure", placeholder: "e.g. Button" },
  { key: "occasion", label: "Occasion", placeholder: "e.g. Hospital & Clinic" },
  { key: "origin", label: "Origin", placeholder: "e.g. India" },
  { key: "colors", label: "Colors", placeholder: "e.g. Navy, Teal, White" },
];

const EMPTY_OVERVIEW: ProductOverview = { fabric: "", fit: "", gsm: "", pattern: "", closure: "", occasion: "", origin: "India", colors: "" };

export function ProductForm({ kind, product, isCopy = false }: { kind: ProductKind; product?: BaseProduct | undefined; isCopy?: boolean }) {
  const navigate = useNavigate();
  const withCategory = kind === "standard";
  const meta = KIND_META[kind];
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct(product?.id ?? "");
  const std = product && isStandard(product) ? product : undefined;

  const [values, setValues] = useState<ProductFormValues>({
      code: isCopy ? "" : (product?.code ?? ""),
    name: product?.name ?? "",
    description: product?.description ?? "",
    categoryId: std?.categoryId ?? "",
    subcategoryId: std?.subcategoryId ?? "",
       originalPrice: product ? String((product as { mrp?: number }).mrp ?? product.originalPrice ?? product.price) : "",
    price: product ? String(product.price) : "",
    finalPrice: product ? String(product.finalPrice ?? product.price) : "",
    stock: product ? String((product as { stock?: number }).stock ?? 100) : "100",
    status: product?.status ?? "active",
    images: product?.images ?? [],
  });
  const [overview, setOverview] = useState<ProductOverview>(product?.overview ?? EMPTY_OVERVIEW);
  const [washCare, setWashCare] = useState<string[]>(product?.washCare ?? DEFAULT_WASH_CARE.slice(0, 4));
  const [guidelines, setGuidelines] = useState<string[]>(product?.designGuidelines ?? (withCategory ? DEFAULT_DESIGN_GUIDELINES.slice(0, 3) : []));
  const [errors, setErrors] = useState<ProductErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const set = <K extends keyof ProductFormValues>(key: K, v: ProductFormValues[K]) => {
    const next = { ...values, [key]: v };
    setValues(next);
    if (submitted) setErrors(runValidation(next));
  };

  const runValidation = (v: ProductFormValues) => validateProduct(v, { withCategory, existingCodes: [] });

  const subs = getSubcategories(values.categoryId);
  const op = Number(values.originalPrice) || 0;
  const fp = Number(values.finalPrice) || 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = runValidation(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error("Please fix the highlighted fields.");
      const first = Object.keys(errs)[0];
      document.getElementById(`pf-${first}`)?.focus();
      return;
    }
    const imageKeys = values.images.map((url) => {
      const idx = url.indexOf("product-images/");
      return idx >= 0 ? url.slice(idx) : url;
    });
    const overviewArr = Object.entries(overview)
      .map(([label, value]) => ({ label, value: value.trim() }))
      .filter((x) => x.value.length > 0);

    const payload = {
      kind,
      code: values.code.trim(),
      name: values.name.trim(),
      categoryId: withCategory ? values.categoryId : null,
      subcategoryId: withCategory ? values.subcategoryId : null,
      description: values.description.trim(),
            mrp: Number(values.originalPrice),
      price: Number(values.finalPrice),
      stock: Math.max(0, Math.floor(Number(values.stock) || 0)),
      active: values.status === "active",
      overview: overviewArr,
      washCare: washCare.map((w) => w.trim()).filter(Boolean),
      designGuidelines: guidelines.map((w) => w.trim()).filter(Boolean),
      imageKeys,
    };

    try {
      let savedId = product?.id ?? "";
         if (product && !isCopy) {
        const res = await updateMutation.mutateAsync(payload);
        savedId = res.item.id;
        toast.success(`${meta.singular} updated successfully.`);
      } else {
        const res = await createMutation.mutateAsync(payload);
        savedId = res.item.id;
        toast.success(`${meta.singular} added successfully.`);
      }
      if (kind === "standard") void navigate({ to: "/admin/products/$id", params: { id: savedId } });
      else void navigate({ to: "/admin/exclusive-products/$id", params: { id: savedId } });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors((prev) => ({ ...prev, code: err.message }));
        document.getElementById("pf-code")?.focus();
        return;
      }
      toast.error(err instanceof Error ? err.message : "Could not save. Please try again.");
    }
  };

  const cancel = () => {
    if (kind === "standard") void navigate({ to: "/admin/products" });
    else void navigate({ to: "/admin/exclusive-products" });
  };

  const err = (k: keyof ProductFormValues) => errors[k];
  const inv = (k: keyof ProductFormValues) => (errors[k] ? { "aria-invalid": true as const, "aria-describedby": `pf-${k}-error` } : {});

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <FormSection title="Basic Information" description={withCategory ? "Identify the product and place it in the catalogue." : "Ready-made products are not customizable, so no category is required."}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Product Code" htmlFor="pf-code" required error={err("code")} hint="Unique SKU, e.g. MED-SC-103">
                <Input id="pf-code" value={values.code} onChange={(e) => set("code", e.target.value.toUpperCase())} className="font-mono" {...inv("code")} />
              </Field>
              <Field label="Product Name" htmlFor="pf-name" required error={err("name")}>
                <Input id="pf-name" value={values.name} onChange={(e) => set("name", e.target.value)} {...inv("name")} />
              </Field>
            </div>
            <Field label="Description" htmlFor="pf-description">
              <Textarea id="pf-description" rows={4} value={values.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe fabric feel, use cases and highlights…" />
            </Field>
            {withCategory && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Category" htmlFor="pf-categoryId" required error={err("categoryId")}>
                  <SimpleSelect
                    id="pf-categoryId"
                    ariaLabel="Category"
                    placeholder="Select category"
                    invalid={!!err("categoryId")}
                    value={values.categoryId}
                    onChange={(v) => {
                      const next = { ...values, categoryId: v, subcategoryId: "" };
                      setValues(next);
                      if (submitted) setErrors(runValidation(next));
                    }}
                    options={CATEGORIES.map((c) => ({ value: c.id, label: c.name }))}
                  />
                </Field>
                <Field label="Subcategory" htmlFor="pf-subcategoryId" required error={err("subcategoryId")} hint={values.categoryId ? undefined : "Choose a category first"}>
                  <SimpleSelect
                    id="pf-subcategoryId"
                    ariaLabel="Subcategory"
                    placeholder={values.categoryId ? "Select subcategory" : "Select a category first"}
                    disabled={!values.categoryId}
                    invalid={!!err("subcategoryId")}
                    value={values.subcategoryId}
                    onChange={(v) => set("subcategoryId", v)}
                    options={subs.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </Field>
              </div>
            )}
          </FormSection>

          <FormSection title="Product Images" description="Maximum 4 images">
            <ImageUploader images={values.images} onChange={(imgs) => set("images", imgs)} invalid={!!err("images")} />
            {err("images") && <p role="alert" className="text-xs text-destructive">{err("images")}</p>}
          </FormSection>

          <FormSection title="Product Overview" description="Shown as a specification grid on the product page">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {OVERVIEW_FIELDS.map((f) => (
                <Field key={f.key} label={f.label} htmlFor={`ov-${f.key}`}>
                  <Input id={`ov-${f.key}`} value={overview[f.key]} placeholder={f.placeholder} onChange={(e) => setOverview({ ...overview, [f.key]: e.target.value })} />
                </Field>
              ))}
            </div>
          </FormSection>

          <div className="grid gap-6 lg:grid-cols-2">
            <FormSection title="Wash Care" description="One instruction per point">
              <PointListEditor label="Wash care" points={washCare} onChange={setWashCare} placeholder="e.g. Machine wash cold" />
            </FormSection>
            <FormSection title="Design Guidelines" description="Help customers prepare print-ready artwork">
              <PointListEditor label="Design guideline" points={guidelines} onChange={setGuidelines} placeholder="e.g. Use transparent PNG where applicable" />
            </FormSection>
          </div>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <FormSection title="Pricing" description="All prices are per piece in ₹ INR">
            <Field label="Original Price (MRP)" htmlFor="pf-originalPrice" required error={err("originalPrice")} hint="Shown struck-through on the storefront">
              <PriceInput id="pf-originalPrice" value={values.originalPrice} onChange={(v) => set("originalPrice", v)} invalid={!!err("originalPrice")} />
            </Field>
            {/* <Field label="Price" htmlFor="pf-price" required error={err("price")} hint="Regular selling price before offers">
              <PriceInput id="pf-price" value={values.price} onChange={(v) => set("price", v)} invalid={!!err("price")} />
            </Field> */}
            <Field label="Final Price" htmlFor="pf-finalPrice" required error={err("finalPrice")} hint="What the customer pays for 1 piece (before bulk tiers & print)">
              <PriceInput id="pf-finalPrice" value={values.finalPrice} onChange={(v) => set("finalPrice", v)} invalid={!!err("finalPrice")} />
            </Field>
            <Field label="Stock (Qty)" htmlFor="pf-stock" hint="Available units for storefront orders">
              <Input
                id="pf-stock"
                type="number"
                min={0}
                value={values.stock}
                onChange={(e) => set("stock", e.target.value)}
              />
            </Field>
            {op > 0 && fp > 0 && fp <= op && (
              <div className="rounded-lg bg-surface p-3 text-xs">
                <div className="flex items-baseline justify-between">
                  <span className="text-muted-foreground">Customer sees</span>
                  <span>
                    <span className="font-display text-xl">{formatINR(fp)}</span>{" "}
                    <span className="text-muted-foreground line-through">{formatINR(op)}</span>
                  </span>
                </div>
                <p className="mt-1 text-right font-medium text-success">{discountPercent(op, fp)}% off · saves {formatINR(op - fp)}</p>
              </div>
            )}
          </FormSection>
          <FormSection title="Status">
            <label htmlFor="pf-status" className="flex items-center justify-between gap-3 rounded-lg border p-3">
              <span>
                <span className="block text-sm font-medium">{values.status === "active" ? "Active" : "Inactive"}</span>
                <span className="block text-xs text-muted-foreground">{values.status === "active" ? "Visible to customers" : "Hidden from the storefront"}</span>
              </span>
              <Switch id="pf-status" checked={values.status === "active"} onCheckedChange={(c) => set("status", c ? "active" : "inactive")} />
            </label>
          </FormSection>
        </aside>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-end gap-2 border-t bg-background/90 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <Button type="button" variant="outline" onClick={cancel}>Cancel</Button>
        <Button type="submit">
              <Save /> {product && !isCopy ? "Save changes" : `Add ${meta.singular}`}
        </Button>
      </div>
    </form>
  );
}

function PriceInput({ id, value, onChange, invalid }: { id: string; value: string; onChange: (v: string) => void; invalid: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ""))}
        className="pl-7 tabular"
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
      />
    </div>
  );
}
