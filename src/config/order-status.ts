import type { OrderStatus, PaymentStatus, PaymentMethod, ReviewStatus } from "@/types";

/** Fulfilment sequence used by Order Updates and the customer tracking page. */
export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  "placed",
  "confirmed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
];

export const ORDER_STATUSES: OrderStatus[] = [...ORDER_STATUS_SEQUENCE, "cancelled"];

/** Historical cancelled orders are not an active fulfilment stage. */
export function isFulfilmentStatus(status: string): status is OrderStatus {
  return ORDER_STATUS_SEQUENCE.some((stage) => stage === status);
}

export function nextFulfilmentStatus(status: OrderStatus): OrderStatus | undefined {
  const index = ORDER_STATUS_SEQUENCE.indexOf(status);
  return index < 0 ? undefined : ORDER_STATUS_SEQUENCE[index + 1];
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order Placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_STATUSES: PaymentStatus[] = ["paid", "pending", "partially_paid", "failed", "refunded"];

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  pending: "Pending",
  failed: "Failed",
  refunded: "Refunded",
  partially_paid: "Partially Paid",
};

export const PAYMENT_METHODS: PaymentMethod[] = [
  "UPI",
  "Credit Card",
  "Debit Card",
  "Net Banking",
  "Wallet",
  "Cash on Delivery",
];

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  hidden: "Hidden",
};

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
