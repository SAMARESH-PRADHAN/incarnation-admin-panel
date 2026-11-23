/**
 * Domain services. UI code talks to these, never to localStorage.
 * Each service can later be re-implemented on top of HTTP without touching components.
 */
import { createId, createRepository } from "@/lib/storage/repository";
import { storageService } from "@/lib/storage/storage-service";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import type {
  AdminSettings,
  Coupon,
  Customer,
  DiscountConfig,
  ExclusiveProduct,
  Order,
  OrderStatus,
  Payment,
  PaymentStatus,
  PrintSetting,
  Product,
  Review,
  ReviewStatus,
  StatusHistoryEntry,
} from "@/types";

function withStatusToggle<T extends { id: string; status: "active" | "inactive"; updatedAt?: string }>(
  repo: ReturnType<typeof createRepository<T>>,
) {
  return {
    ...repo,
    toggleStatus(id: string): T {
      const current = repo.get(id);
      if (!current) throw new Error("Not found");
      const patch = { status: current.status === "active" ? "inactive" : "active" } as Partial<T>;
      if ("updatedAt" in current) (patch as { updatedAt?: string }).updatedAt = new Date().toISOString();
      return repo.update(id, patch);
    },
  };
}

export const ProductService = withStatusToggle(createRepository<Product>(STORAGE_KEYS.products));
export const ExclusiveProductService = withStatusToggle(
  createRepository<ExclusiveProduct>(STORAGE_KEYS.exclusiveProducts),
);
export const CustomerService = createRepository<Customer>(STORAGE_KEYS.customers);
export const CouponService = withStatusToggle(createRepository<Coupon>(STORAGE_KEYS.coupons));
export const DiscountService = createRepository<DiscountConfig>(STORAGE_KEYS.discounts);
export const PrintSettingsService = {
  ...createRepository<PrintSetting>(STORAGE_KEYS.printSettings),
  findFor(categoryId: string, subcategoryId: string): PrintSetting | undefined {
    return this.list().find((s) => s.categoryId === categoryId && s.subcategoryId === subcategoryId);
  },
};

const paymentRepo = createRepository<Payment>(STORAGE_KEYS.payments);
export const PaymentService = {
  ...paymentRepo,
  forOrder: (orderId: string) => paymentRepo.list().find((p) => p.orderId === orderId),
  setStatus(id: string, status: PaymentStatus): Payment {
    const p = paymentRepo.get(id);
    if (!p) throw new Error("Payment not found");
    const amountPaid =
      status === "paid" ? p.amount : status === "partially_paid" ? Math.round(p.amount / 2) : status === "refunded" ? p.amountPaid : 0;
    return paymentRepo.update(id, { status, amountPaid, transactionDate: new Date().toISOString() });
  },
};

const reviewRepo = createRepository<Review>(STORAGE_KEYS.reviews);
export const ReviewService = {
  ...reviewRepo,
  setStatus: (id: string, status: ReviewStatus) => reviewRepo.update(id, { status }),
};

const historyRepo = createRepository<StatusHistoryEntry>(STORAGE_KEYS.orderStatusHistory);
export const OrderStatusHistoryService = {
  ...historyRepo,
  forOrder(orderId: string): StatusHistoryEntry[] {
    return historyRepo
      .list()
      .filter((h) => h.orderId === orderId)
      .sort((a, b) => a.at.localeCompare(b.at));
  },
};

const orderRepo = createRepository<Order>(STORAGE_KEYS.orders);
export const OrderService = {
  ...orderRepo,
  /**
   * Changes the order's current status and appends an entry to its history.
   * History is append-only: previous entries are never modified or removed.
   */
  updateStatus(orderId: string, status: OrderStatus, note?: string, at: Date = new Date()): StatusHistoryEntry {
    const order = orderRepo.get(orderId);
    if (!order) throw new Error("Order not found");
    const entry: StatusHistoryEntry = {
      id: createId("HIS"),
      orderId,
      status,
      at: at.toISOString(),
      note: note?.trim() ? note.trim() : undefined,
      updatedBy: SettingsService.get().adminName,
    };
    historyRepo.replaceAll([...historyRepo.list(), entry]);
    orderRepo.update(orderId, { status, updatedAt: entry.at });
    return entry;
  },
  /** Removes an order together with its payment and status history. */
  removeWithRelations(orderId: string) {
    const order = orderRepo.get(orderId);
    orderRepo.remove(orderId);
    historyRepo.replaceAll(historyRepo.list().filter((h) => h.orderId !== orderId));
    if (order) paymentRepo.remove(order.paymentId);
  },
};

export const DEFAULT_SETTINGS: AdminSettings = {
  storeName: "Incarnation",
  adminName: "Aarav Mehta",
  adminEmail: "admin@incarnation.com",
  gstRate: 5,
  lowStockAlert: true,
};

export const SettingsService = {
  key: STORAGE_KEYS.adminSettings,
  get: (): AdminSettings => storageService.read<AdminSettings>(STORAGE_KEYS.adminSettings, DEFAULT_SETTINGS),
  update(patch: Partial<AdminSettings>): AdminSettings {
    const next = { ...SettingsService.get(), ...patch };
    storageService.write(STORAGE_KEYS.adminSettings, next);
    return next;
  },
  subscribe: (l: () => void) => storageService.subscribe(STORAGE_KEYS.adminSettings, l),
};

export { createId };
