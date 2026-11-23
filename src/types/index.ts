/**
 * Core domain types for the Incarnation admin.
 * Optional fields are typed `?: T | undefined` so they work with exactOptionalPropertyTypes.
 */

export type ID = string;
export type ISODate = string;
export type ActiveStatus = "active" | "inactive";

export interface ProductOverview {
  fabric: string;
  fit: string;
  gsm: string;
  pattern: string;
  closure: string;
  occasion: string;
  origin: string;
  colors: string;
}

export interface BaseProduct {
  id: ID;
  code: string;
  name: string;
  description: string;
  /** MRP shown struck-through on the storefront. */
  originalPrice: number;
  /** Regular selling price before any offer. */
  price: number;
  /** Price the customer actually pays per piece (before quantity tiers/print). */
  finalPrice: number;
  status: ActiveStatus;
  images: string[];
  overview: ProductOverview;
  washCare: string[];
  designGuidelines: string[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** Customizable uniform/apparel product. */
export interface Product extends BaseProduct {
  categoryId: string;
  subcategoryId: string;
}

/** Ready-made product — no category or subcategory. */
export type ExclusiveProduct = BaseProduct;

export type ProductKind = "standard" | "exclusive";

export interface Address {
  line1: string;
  line2?: string | undefined;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface Customer {
  id: ID;
  name: string;
  company?: string | undefined;
  email: string;
  phone: string;
  address: Address;
  status: ActiveStatus;
  registeredAt: ISODate;
}

export type OrderStatus =
  | "placed"
  | "confirmed"
  | "packed"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "paid" | "pending" | "failed" | "refunded" | "partially_paid";

export type PaymentMethod = "UPI" | "Credit Card" | "Debit Card" | "Net Banking" | "Wallet" | "Cash on Delivery";

export interface SizeBreakdown {
  size: string;
  quantity: number;
}

export interface SelectedPrintOption {
  name: string;
  pricePerPc: number;
}

export interface OrderCustomization {
  printTypeKey: string;
  printTypeName: string;
  printOptions: SelectedPrintOption[];
  customText?: string | undefined;
  notes?: string | undefined;
}

export interface OrderPricing {
  /** Catalogue final price per piece. */
  unitPrice: number;
  /** Tier price per piece after quantity discount. */
  tierUnitPrice: number;
  baseAmount: number;
  printCharges: number;
  quantityDiscount: number;
  couponCode?: string | undefined;
  couponDiscount: number;
  taxableAmount: number;
  gstRate: number;
  gst: number;
  total: number;
}

export type OrderFileKind = "logo" | "artwork" | "pdf" | "other";

export interface OrderFile {
  id: ID;
  name: string;
  kind: OrderFileKind;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: ISODate;
}

export interface Order {
  id: ID;
  orderNumber: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  customerId: ID;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  billingAddress: Address;
  shippingAddress: Address;
  productKind: ProductKind;
  productId: ID;
  productName: string;
  productCode: string;
  productImage?: string | undefined;
  categoryId?: string | undefined;
  subcategoryId?: string | undefined;
  quantity: number;
  sizes: SizeBreakdown[];
  customization: OrderCustomization;
  pricing: OrderPricing;
  paymentId: ID;
  status: OrderStatus;
  files: OrderFile[];
}

export interface StatusHistoryEntry {
  id: ID;
  orderId: ID;
  status: OrderStatus;
  at: ISODate;
  note?: string | undefined;
  updatedBy: string;
}

export interface Payment {
  id: ID;
  orderId: ID;
  customerId: ID;
  amount: number;
  amountPaid: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionDate: ISODate;
  reference: string;
}

export type ReviewStatus = "pending" | "approved" | "hidden";

export interface Review {
  id: ID;
  customerId: ID;
  productKind: ProductKind;
  productId: ID;
  orderId?: ID | undefined;
  rating: number;
  title: string;
  comment: string;
  createdAt: ISODate;
  status: ReviewStatus;
}

export interface PrintOption {
  id: ID;
  name: string;
  size?: string | undefined;
  pricePerPc: number;
  active: boolean;
}

export interface PrintTypeConfig {
  id: ID;
  key: string;
  name: string;
  active: boolean;
  options: PrintOption[];
}

export interface PrintSetting {
  id: ID;
  categoryId: string;
  subcategoryId: string;
  printTypes: PrintTypeConfig[];
  updatedAt: ISODate;
}

export interface DiscountTier {
  id: ID;
  minQty: number;
  /** null means open-ended ("100+"). */
  maxQty: number | null;
  pricePerPc: number;
  active: boolean;
}

export interface DiscountConfig {
  id: ID;
  categoryId: string;
  subcategoryId: string;
  active: boolean;
  tiers: DiscountTier[];
  updatedAt: ISODate;
}

export type CouponDiscountType = "percentage" | "fixed";

export interface Coupon {
  id: ID;
  code: string;
  description?: string | undefined;
  minQuantity: number;
  minOrderValue: number;
  discountType: CouponDiscountType;
  discountValue: number;
  maxDiscount: number | null;
  validFrom: ISODate;
  validUntil: ISODate;
  usageLimit: number;
  status: ActiveStatus;
  createdAt: ISODate;
}

export interface AdminSettings {
  storeName: string;
  adminName: string;
  adminEmail: string;
  gstRate: number;
  lowStockAlert: boolean;
}
