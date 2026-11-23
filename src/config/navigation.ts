import {
  BadgePercent,
  BarChart3,
  CreditCard,
  Gem,
  LayoutDashboard,
  ListChecks,
  Package,
  Printer,
  ShoppingBag,
  Star,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";

export const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
      { title: "Reports", to: "/admin/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { title: "Products", to: "/admin/products", icon: Package },
      { title: "Exclusive Products", to: "/admin/exclusive-products", icon: Gem },
      { title: "Print Settings", to: "/admin/print-settings", icon: Printer },
      { title: "Discounts", to: "/admin/discounts", icon: BadgePercent },
      { title: "Coupon Codes", to: "/admin/coupons", icon: Ticket },
    ],
  },
  {
    label: "Sales",
    items: [
      { title: "Orders", to: "/admin/orders", icon: ShoppingBag },
      { title: "Order Updates", to: "/admin/order-updates", icon: ListChecks },
      { title: "Customers", to: "/admin/customers", icon: Users },
      { title: "Payments", to: "/admin/payments", icon: CreditCard },
      { title: "Reviews", to: "/admin/reviews", icon: Star },
    ],
  },
] as const satisfies readonly { label: string; items: readonly { title: string; to: string; icon: LucideIcon }[] }[];

export type NavItem = (typeof NAV_GROUPS)[number]["items"][number];

export const SEGMENT_LABEL: Record<string, string> = {
  dashboard: "Dashboard",
  reports: "Reports",
  products: "Products",
  "exclusive-products": "Exclusive Products",
  "print-settings": "Print Settings",
  discounts: "Discounts",
  coupons: "Coupon Codes",
  orders: "Orders",
  "order-updates": "Order Updates",
  customers: "Customers",
  payments: "Payments",
  reviews: "Reviews",
  settings: "Settings",
  new: "New",
  edit: "Edit",
};
