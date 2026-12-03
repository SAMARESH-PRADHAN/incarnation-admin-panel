import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { NAV_GROUPS, type NavItem } from "@/config/navigation";
import { useCollection } from "@/hooks/use-store";
import { CustomerService, ExclusiveProductService, OrderService, ProductService } from "@/services";
import { formatINR } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const orders = useCollection(OrderService);
  const products = useCollection(ProductService);
  const exclusive = useCollection(ExclusiveProductService);
  const customers = useCollection(CustomerService);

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
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search orders, products, customers or pages…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Pages">
            {NAV_GROUPS.flatMap((g): readonly NavItem[] => g.items).map((i) => (
              <CommandItem key={i.to} value={`page ${i.title}`} onSelect={() => go(() => void navigate({ to: i.to }))}>
                <i.icon /> {i.title}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Orders">
            {orders.slice(0, 200).map((o) => (
              <CommandItem key={o.id} value={`${o.orderNumber} ${o.customerName} ${o.customerEmail} ${o.customerPhone}`} onSelect={() => go(() => void navigate({ to: "/admin/orders/$id", params: { id: o.id } }))}>
                <span className="font-mono text-xs">{o.orderNumber}</span>
                <span className="truncate text-muted-foreground">{o.customerName}</span>
                <span className="ml-auto tabular text-xs">{formatINR(o.pricing.total)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Products">
            {products.map((p) => (
              <CommandItem key={p.id} value={`${p.code} ${p.name}`} onSelect={() => go(() => void navigate({ to: "/admin/products/$id", params: { id: p.id }, search: {} }))}>
                <span className="font-mono text-xs">{p.code}</span> {p.name}
              </CommandItem>
            ))}
            {exclusive.map((p) => (
              <CommandItem key={p.id} value={`${p.code} ${p.name} exclusive`} onSelect={() => go(() => void navigate({ to: "/admin/exclusive-products/$id", params: { id: p.id }, search: {} }))}>
                <span className="font-mono text-xs">{p.code}</span> {p.name}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Customers">
            {customers.map((c) => (
              <CommandItem key={c.id} value={`${c.name} ${c.email} ${c.phone} ${c.company ?? ""}`} onSelect={() => go(() => void navigate({ to: "/admin/customers/$id", params: { id: c.id } }))}>
                {c.name} <span className="truncate text-muted-foreground">{c.email}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
