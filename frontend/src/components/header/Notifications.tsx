import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, CreditCard, ShoppingBag, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useOrders, usePayments, useReviews } from "@/hooks/use-operations";
import { formatDateTime, formatINR } from "@/lib/format";

interface Note {
  id: string;
  icon: typeof Bell;
  title: string;
  body: string;
  at: string;
  link: { kind: "order"; id: string } | { kind: "payments" } | { kind: "reviews" };
}

export function Notifications() {
  const { data: ordersData } = useOrders({ status: "Order Placed", pageSize: 10 });
  const { data: paymentsData } = usePayments({ status: "pending", pageSize: 10 });
  const { data: reviewsData } = useReviews({ status: "pending", pageSize: 10 });
  const [seenAt, setSeenAt] = useLocalStorage<string>("incarnation_notifications_seen", "1970-01-01T00:00:00.000Z");

  const notes = useMemo<Note[]>(() => {
    const out: Note[] = [];
    const orders = (ordersData?.items ?? []) as { id: string; orderNumber: string; customerName: string; totalAmount: number; createdAt: string }[];
    const payments = (paymentsData?.items ?? []) as { id: string; orderId: string; status: string; amount: number; method: string; transactionDate: string }[];
    const reviews = (reviewsData?.items ?? []) as { id: string; rating: number; title: string; createdAt: string }[];

    orders.forEach((o) =>
      out.push({
        id: `o-${o.id}`,
        icon: ShoppingBag,
        title: `New order ${o.orderNumber}`,
        body: `${o.customerName} · ${formatINR(o.totalAmount)}`,
        at: o.createdAt,
        link: { kind: "order", id: o.id },
      }),
    );
    payments.slice(0, 6).forEach((p) =>
      out.push({
        id: `p-${p.id}`,
        icon: CreditCard,
        title: `Payment ${p.status === "failed" ? "failed" : "pending"}`,
        body: `Order #${p.orderId} · ${formatINR(p.amount)} via ${p.method}`,
        at: p.transactionDate,
        link: { kind: "payments" },
      }),
    );
    reviews.forEach((r) =>
      out.push({
        id: `r-${r.id}`,
        icon: Star,
        title: `Review awaiting approval`,
        body: `${r.rating}★ — “${r.title}”`,
        at: r.createdAt,
        link: { kind: "reviews" },
      }),
    );
    return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  }, [ordersData, paymentsData, reviewsData]);

  const unread = notes.filter((n) => n.at > seenAt).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        >
          <Bell />
          {unread > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-brand ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{unread} unread</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSeenAt(new Date().toISOString())} disabled={!unread}>
            Mark all read
          </Button>
        </div>
        <ul className="max-h-96 divide-y overflow-y-auto scrollbar-thin">
          {notes.length === 0 && (
            <li className="p-6 text-center text-sm text-muted-foreground">You're all caught up.</li>
          )}
          {notes.map((n) => (
            <li key={n.id}>
              <NoteLink link={n.link}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary">
                  <n.icon className="size-4 text-foreground/70" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {n.title}
                    {n.at > seenAt && <span className="size-1.5 rounded-full bg-brand" aria-label="unread" />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                  <span className="text-[11px] text-muted-foreground">{formatDateTime(n.at)}</span>
                </span>
              </NoteLink>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function NoteLink({ link, children }: { link: Note["link"]; children: React.ReactNode }) {
  const cls = "flex gap-3 px-4 py-3 transition-colors hover:bg-surface";
  if (link.kind === "order")
    return (
      <Link to="/admin/orders/$id" params={{ id: link.id }} className={cls}>
        {children}
      </Link>
    );
  if (link.kind === "payments")
    return (
      <Link to="/admin/payments" className={cls}>
        {children}
      </Link>
    );
  return (
    <Link to="/admin/reviews" className={cls}>
      {children}
    </Link>
  );
}
