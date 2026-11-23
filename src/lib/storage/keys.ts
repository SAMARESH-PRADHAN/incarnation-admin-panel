export const STORAGE_KEYS = {
  products: "incarnation_products",
  exclusiveProducts: "incarnation_exclusive_products",
  printSettings: "incarnation_print_settings",
  discounts: "incarnation_discounts",
  coupons: "incarnation_coupons",
  orders: "incarnation_orders",
  orderStatusHistory: "incarnation_order_status_history",
  customers: "incarnation_customers",
  payments: "incarnation_payments",
  reviews: "incarnation_reviews",
  adminSettings: "incarnation_admin_settings",
  session: "incarnation_admin_session",
  seedVersion: "incarnation_seed_version",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
