import {
  Ban,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  Clock,
  EyeOff,
  PackageCheck,
  PackageOpen,
  RotateCcw,
  Truck,
  XCircle,
  type LucideIcon,
  Bike,
  Contrast,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, REVIEW_STATUS_LABEL } from "@/config/order-status";
import type { ActiveStatus, OrderStatus, PaymentStatus, ReviewStatus } from "@/types";

export type Tone = "success" | "warning" | "info" | "danger" | "neutral" | "brand";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-neutral-soft text-muted-foreground",
  brand: "bg-brand-soft text-brand",
};

export function Pill({ tone, icon: Icon, children, className }: { tone: Tone; icon?: LucideIcon | undefined; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", TONE_CLASS[tone], className)}>
      {Icon && <Icon className="size-3" aria-hidden />}
      {children}
    </span>
  );
}

const ORDER_META: Record<OrderStatus, { tone: Tone; icon: LucideIcon }> = {
  placed: { tone: "neutral", icon: CircleDot },
  confirmed: { tone: "info", icon: CheckCircle2 },
  packed: { tone: "brand", icon: PackageOpen },
  shipped: { tone: "info", icon: Truck },
  out_for_delivery: { tone: "warning", icon: Bike },
  delivered: { tone: "success", icon: PackageCheck },
  cancelled: { tone: "danger", icon: Ban },
};

const PAYMENT_META: Record<PaymentStatus, { tone: Tone; icon: LucideIcon }> = {
  paid: { tone: "success", icon: CheckCircle2 },
  pending: { tone: "warning", icon: Clock },
  partially_paid: { tone: "brand", icon: Contrast },
  failed: { tone: "danger", icon: XCircle },
  refunded: { tone: "neutral", icon: RotateCcw },
};

const REVIEW_META: Record<ReviewStatus, { tone: Tone; icon: LucideIcon }> = {
  approved: { tone: "success", icon: CheckCircle2 },
  pending: { tone: "warning", icon: Clock },
  hidden: { tone: "neutral", icon: EyeOff },
};

const DB_STATUS_MAP: Record<string, OrderStatus> = {
  "Order Placed": "placed",
  Confirmed: "confirmed",
  "In Production": "packed",
  "Quality Check": "packed",
  Dispatched: "shipped",
  Delivered: "delivered",
  Cancelled: "cancelled",
};

export function OrderStatusBadge({ status }: { status: OrderStatus | string }) {
  const key = (status in ORDER_META ? status : DB_STATUS_MAP[status]) as OrderStatus | undefined;
  const m = (key ? ORDER_META[key] : undefined) ?? { tone: "neutral" as Tone, icon: Clock };
  const label = key ? ORDER_STATUS_LABEL[key] : String(status);
  return <Pill tone={m.tone} icon={m.icon}>{label}</Pill>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
   const normalized = (status as string) === "partial" ? "partially_paid" : status;
  const m = PAYMENT_META[normalized] ?? PAYMENT_META.pending;
  return <Pill tone={m.tone} icon={m.icon}>{normalized === "partially_paid" ? "Partial" : PAYMENT_STATUS_LABEL[normalized]}</Pill>;
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const m = REVIEW_META[status];
  return <Pill tone={m.tone} icon={m.icon}>{REVIEW_STATUS_LABEL[status]}</Pill>;
}

export function ActiveBadge({ status }: { status: ActiveStatus }) {
  return status === "active" ? (
    <Pill tone="success" icon={CheckCircle2}>Active</Pill>
  ) : (
    <Pill tone="neutral" icon={CircleDashed}>Inactive</Pill>
  );
}

export { ORDER_META };
