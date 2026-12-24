import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { NAV_GROUPS, type NavItem } from "@/config/navigation";
import { useGlobalSearch } from "@/hooks/use-operations";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 300);
    return () => window.clearTimeout(t);
  }, [query]);

  const { data } = useGlobalSearch(debounced, open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  const pages = NAV_GROUPS.flatMap((g): readonly NavItem[] => g.items).filter(
    (i) => !debounced || i.title.toLowerCase().includes(debounced.toLowerCase()),
  );

  return (
    <>
      <Button
        variant="outline"
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground transition-colors hover:border-ring/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        aria-label="Search orders, products and customers"
      >
        <Search className="size-4" />
        <span className="hidden flex-1 text-left md:inline">Search anything…</span>
        <kbd className="hidden rounded border bg-surface px-1.5 font-mono text-[10px] md:inline">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} shouldFilter={false}>
        <CommandInput
          value={query}
          onValueChange={setQuery}
          placeholder="Search orders, products, customers or pages…"
        />
        <CommandList>
          <CommandEmpty>
            {debounced.length > 0 && debounced.length < 2 ? "Type at least 2 characters…" : "No results found."}
          </CommandEmpty>
          {pages.length > 0 && (
            <CommandGroup heading="Pages">
              {pages.map((i) => (
                <CommandItem key={i.to} value={i.to} onSelect={() => go(() => void navigate({ to: i.to }))}>
                  <i.icon /> {i.title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {(data?.orders.length ?? 0) > 0 && (
            <CommandGroup heading="Orders">
              {data!.orders.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`order-${o.id}`}
                  onSelect={() => go(() => void navigate({ to: "/admin/orders/$id", params: { id: o.id } }))}
                >
                  <span className="font-mono text-xs">{o.orderNumber}</span>
                  <span className="truncate text-muted-foreground">{o.customerName}</span>
                  <span className="ml-auto tabular text-xs">{formatINR(o.totalAmount)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {(data?.products.length ?? 0) > 0 && (
            <CommandGroup heading="Products">
              {data!.products.map((p) => (
                <CommandItem
                  key={p.id}
                  value={`product-${p.id}`}
                  onSelect={() =>
                    go(() =>
                      void navigate({
                        to: p.kind === "exclusive" ? "/admin/exclusive-products/$id" : "/admin/products/$id",
                        params: { id: p.id },
                        search: {},
                      }),
                    )
                  }
                >
                  <span className="font-mono text-xs">{p.code}</span> {p.name}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {(data?.customers.length ?? 0) > 0 && (
            <CommandGroup heading="Customers">
              {data!.customers.map((c) => (
                <CommandItem
                  key={c.id}
                  value={`customer-${c.id}`}
                  onSelect={() => go(() => void navigate({ to: "/admin/customers/$id", params: { id: c.id } }))}
                >
                  {c.name} <span className="truncate text-muted-foreground">{c.email}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
