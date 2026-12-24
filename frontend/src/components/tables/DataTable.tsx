import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SimpleSelect } from "@/components/common/SimpleSelect";
import { cn } from "@/lib/utils";

export interface Column<T> {
  id: string;
  header: React.ReactNode;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  className?: string;
  headerClassName?: string;
  align?: "left" | "right" | "center";
}

export type SortState = { id: string; dir: "asc" | "desc" } | null;

export interface ServerTableProps {
  page: number;
  pageSize: number;
  total: number;
  sort?: SortState;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSortChange?: (sort: SortState) => void;
}

export function DataTable<T>({
  rows,
  columns,
  getRowId,
  pageSize: initialPageSize = 10,
  initialSort = null,
  filterKey,
  server,
  empty,
  onRowClick,
  mobileCard,
  caption,
  maxHeight = "max-h-[68vh]",
}: {
  rows: T[];
  columns: Column<T>[];
  getRowId: (row: T) => string;
  pageSize?: number;
  initialSort?: SortState;
  filterKey?: string;
  server?: ServerTableProps;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  mobileCard?: (row: T) => React.ReactNode;
  caption?: string;
  maxHeight?: string;
}) {
  const [localSort, setLocalSort] = useState<SortState>(initialSort);
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(initialPageSize);

  const sort = server ? (server.sort ?? null) : localSort;
  const page = server ? server.page : localPage;
  const pageSize = server ? server.pageSize : localPageSize;

  const sorted = useMemo(() => {
    if (server || !sort) return rows;
    const col = columns.find((c) => c.id === sort.id);
    if (!col?.sortValue) return rows;
    const getter = col.sortValue;
    return [...rows].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      const r = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv));
      return sort.dir === "asc" ? r : -r;
    });
  }, [rows, columns, sort, server]);

  const totalCount = server ? server.total : sorted.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  useEffect(() => {
    if (!server) setLocalPage(1);
  }, [filterKey, pageSize, server]);
  const current = Math.min(page, pageCount);
  const visible = server ? rows : sorted.slice((current - 1) * pageSize, current * pageSize);

  const toggleSort = (id: string) => {
    const next: SortState = sort?.id !== id ? { id, dir: "desc" } : sort.dir === "desc" ? { id, dir: "asc" } : null;
    if (server) server.onSortChange?.(next);
    else setLocalSort(next);
  };

  if (rows.length === 0) return <div className="card-surface">{empty}</div>;

  const alignClass = (a?: Column<T>["align"]) => (a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left");

  return (
    <div className="card-surface overflow-hidden">
      {mobileCard && (
        <ul className="divide-y md:hidden" aria-label={caption}>
          {visible.map((row) => (
            <li key={getRowId(row)} className="p-4">
              {mobileCard(row)}
            </li>
          ))}
        </ul>
      )}
      <div className={cn("overflow-auto scrollbar-thin", maxHeight, mobileCard && "hidden md:block")}>
        <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.id === c.id;
                return (
                  <th
                    key={c.id}
                    scope="col"
                    aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={cn(
                      "sticky top-0 z-10 border-b bg-surface/95 px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground backdrop-blur",
                      alignClass(c.align),
                      c.headerClassName,
                    )}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.id)}
                        className={cn("inline-flex items-center gap-1 rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60", active && "text-foreground")}
                      >
                        {c.header}
                        {active ? sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={getRowId(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn("group transition-colors hover:bg-surface/70", onRowClick && "cursor-pointer")}
              >
                {columns.map((c) => (
                  <td key={c.id} className={cn("border-b px-4 py-3 align-middle group-last:border-0", alignClass(c.align), c.className)}>
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={current}
        pageCount={pageCount}
        total={totalCount}
        pageSize={pageSize}
        onPageChange={server ? server.onPageChange : setLocalPage}
        onPageSizeChange={server ? server.onPageSizeChange : setLocalPageSize}
      />
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  onPageSizeChange: (s: number) => void;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  return (
    <nav aria-label="Pagination" className="flex flex-col gap-3 border-t bg-card px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="tabular">
          Showing <span className="font-medium text-foreground">{from}–{to}</span> of <span className="font-medium text-foreground">{total}</span>
        </span>
        <SimpleSelect
          ariaLabel="Rows per page"
          className="h-8 w-[76px]"
          value={String(pageSize)}
          onChange={(v) => onPageSizeChange(Number(v))}
          options={[10, 20, 50].map((n) => ({ value: String(n), label: `${n} / page` }))}
        />
      </div>
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center">
            {i > 0 && pages[i - 1]! < p - 1 && <span className="px-1">…</span>}
            <Button
              variant={p === page ? "default" : "ghost"}
              size="icon"
              className="size-8 tabular"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
            >
              {p}
            </Button>
          </span>
        ))}
        <Button variant="outline" size="icon" className="size-8" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
