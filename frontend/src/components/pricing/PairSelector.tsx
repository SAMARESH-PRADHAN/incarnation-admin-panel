import { CATEGORIES, getSubcategories } from "@/config/categories";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { Field } from "@/components/forms/Field";

export function PairSelector({ categoryId, subcategoryId, onChange }: { categoryId: string; subcategoryId: string; onChange: (categoryId: string, subcategoryId: string) => void }) {
  return <div className="grid gap-4 sm:grid-cols-2">
    <Field label="Category"><SimpleSelect ariaLabel="Category" value={categoryId} onChange={(id) => onChange(id, getSubcategories(id)[0]?.id ?? "")} options={CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} /></Field>
    <Field label="Subcategory"><SimpleSelect ariaLabel="Subcategory" value={subcategoryId} onChange={(id) => onChange(categoryId, id)} options={getSubcategories(categoryId).map((s) => ({ value: s.id, label: s.name }))} /></Field>
  </div>;
}
