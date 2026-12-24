import { CATEGORIES, getSubcategories } from "@/config/categories";
import { SimpleSelect } from "./SimpleSelect";
import { FilterField } from "./FilterBar";

export const ALL = "all";

/** Category + dependent subcategory filter. Changing category resets the subcategory. */
export function CategoryFilterFields({
  categoryId,
  subcategoryId,
  onChange,
  includeExclusive = false,
}: {
  categoryId: string;
  subcategoryId: string;
  onChange: (next: { categoryId: string; subcategoryId: string }) => void;
  includeExclusive?: boolean;
}) {
  const subs = getSubcategories(categoryId);
  return (
    <>
      <FilterField label="Category">
        <SimpleSelect
          ariaLabel="Category"
          value={categoryId}
          onChange={(v) => onChange({ categoryId: v, subcategoryId: ALL })}
          options={[
            { value: ALL, label: "All categories" },
            ...CATEGORIES.map((c) => ({ value: c.id, label: c.name })),
            ...(includeExclusive ? [{ value: "exclusive", label: "Exclusive Products" }] : []),
          ]}
        />
      </FilterField>
      <FilterField label="Subcategory">
        <SimpleSelect
          ariaLabel="Subcategory"
          value={subcategoryId}
          disabled={subs.length === 0}
          onChange={(v) => onChange({ categoryId, subcategoryId: v })}
          options={[{ value: ALL, label: subs.length ? "All subcategories" : "Select a category" }, ...subs.map((s) => ({ value: s.id, label: s.name }))]}
        />
      </FilterField>
    </>
  );
}
