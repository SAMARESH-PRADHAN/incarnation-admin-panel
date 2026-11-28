import { useNavigate, useRouterState } from "@tanstack/react-router";
import { format } from "date-fns";
import { validateSalesFilters, filterDate, type SalesFilters } from "@/lib/sales-filters";
import type { PickerRange } from "@/components/common/DateRangePicker";

export function useSalesFilters(path: "/admin/orders" | "/admin/order-updates" | "/admin/customers" | "/admin/payments") {
  const search = useRouterState({ select: (s) => s.location.search });
  const filters = validateSalesFilters(search);
  const navigate = useNavigate();
  const setFilters = (patch: SalesFilters) => { void navigate({ to: path, search: { ...filters, ...patch }, replace: true }); };
  const reset = () => { void navigate({ to: path, search: {}, replace: true }); };
  const dates: PickerRange = { from: filterDate(filters.from ?? ""), to: filterDate(filters.to ?? "") };
  const setDates = (range: PickerRange) => setFilters({ from: range.from ? format(range.from, "yyyy-MM-dd") : "", to: range.to ? format(range.to, "yyyy-MM-dd") : "" });
  return { filters, setFilters, reset, dates, setDates };
}
