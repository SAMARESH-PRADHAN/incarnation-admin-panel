import {
  pgTable,
  bigint,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  jsonb,
  check,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const pk = () => bigint("id", { mode: "string" }).primaryKey().generatedAlwaysAsIdentity();
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "string" });
const money = (name: string) => numeric(name, { precision: 12, scale: 2 });

export const adminUsers = pgTable(
  "admin_users",
  {
    id: pk(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("admin_users_email_lower_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: pk(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: bigint("user_id", { mode: "string" })
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("sessions_user_id_idx").on(t.userId),
    index("sessions_expires_at_idx").on(t.expiresAt),
  ],
);

export const products = pgTable(
  "products",
  {
    id: pk(),
    kind: text("kind").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    categoryId: text("category_id"),
    subcategoryId: text("subcategory_id"),
    description: text("description").notNull().default(""),
    price: money("price").notNull(),
    mrp: money("mrp"),
    slug: text("slug"),
    material: text("material").notNull().default("Poly-Cotton"),
    sizes: text("sizes").array().notNull().default(sql`'{"XS","S","M","L","XL","XXL","3XL"}'::text[]`),
    colors: text("colors").array().notNull().default(sql`'{}'::text[]`),
    isNew: boolean("is_new").notNull().default(false),
    isBestSeller: boolean("is_best_seller").notNull().default(false),
    stock: integer("stock").notNull().default(0),
    active: boolean("active").notNull().default(true),
    overview: jsonb("overview").notNull().default([]),
    washCare: text("wash_care").array().notNull().default(sql`'{}'::text[]`),
    designGuidelines: text("design_guidelines").array().notNull().default(sql`'{}'::text[]`),
    imageKeys: text("image_keys").array().notNull().default(sql`'{}'::text[]`),
    deletedAt: ts("deleted_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("products_kind_chk", sql`${t.kind} in ('standard', 'exclusive')`),
    check(
      "products_standard_category_chk",
      sql`${t.kind} = 'exclusive' or (${t.categoryId} is not null and ${t.subcategoryId} is not null)`,
    ),
    check("products_image_keys_len_chk", sql`coalesce(array_length(${t.imageKeys}, 1), 0) <= 4`),
    uniqueIndex("products_kind_code_uq")
      .on(t.kind, sql`lower(${t.code})`)
      .where(sql`${t.deletedAt} is null`),
    index("products_kind_created_idx")
      .on(t.kind, t.createdAt.desc())
      .where(sql`${t.deletedAt} is null`),
    index("products_category_sub_idx")
      .on(t.categoryId, t.subcategoryId)
      .where(sql`${t.deletedAt} is null`),
  ],
);

export const printSettings = pgTable(
  "print_settings",
  {
    id: pk(),
    categoryId: text("category_id").notNull(),
    subcategoryId: text("subcategory_id").notNull(),
    printTypes: jsonb("print_types").notNull().default([]),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("print_settings_cat_sub_uq").on(t.categoryId, t.subcategoryId)],
);

export const discountConfigs = pgTable(
  "discount_configs",
  {
    id: pk(),
    categoryId: text("category_id").notNull(),
    subcategoryId: text("subcategory_id").notNull(),
    active: boolean("active").notNull().default(true),
    tiers: jsonb("tiers").notNull().default([]),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("discount_configs_cat_sub_uq").on(t.categoryId, t.subcategoryId)],
);

export const coupons = pgTable(
  "coupons",
  {
    id: pk(),
    code: text("code").notNull(),
    type: text("type").notNull(),
    value: money("value").notNull(),
    minOrderAmount: money("min_order_amount").notNull().default("0"),
    maxDiscount: money("max_discount"),
    minQty: integer("min_qty"),
    firstOrderOnly: boolean("first_order_only").notNull().default(false),
    description: text("description").notNull().default(""),
    usageLimit: integer("usage_limit"),
    validFrom: ts("valid_from").notNull(),
    validTo: ts("valid_to").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("coupons_type_chk", sql`${t.type} in ('percentage', 'fixed')`),
    uniqueIndex("coupons_code_upper_uq").on(sql`upper(${t.code})`),
  ],
);

export const customers = pgTable(
  "customers",
  {
    id: pk(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    passwordHash: text("password_hash"),
    company: text("company"),
    gstin: text("gstin"),
    address: jsonb("address").notNull(),
    status: text("status").notNull().default("active"),
    registeredAt: ts("registered_at").notNull().defaultNow(),
    ordersCount: integer("orders_count").notNull().default(0),
    validOrdersCount: integer("valid_orders_count").notNull().default(0),
    totalSpent: money("total_spent").notNull().default("0"),
    firstOrderAt: ts("first_order_at"),
    lastOrderAt: ts("last_order_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("customers_status_chk", sql`${t.status} in ('active', 'inactive')`),
    uniqueIndex("customers_email_lower_uq").on(sql`lower(${t.email})`),
    index("customers_total_spent_idx").on(t.totalSpent.desc()),
    index("customers_registered_at_idx").on(t.registeredAt.desc()),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: pk(),
    orderNumber: text("order_number").notNull().unique(),
    idempotencyKey: text("idempotency_key").unique(),
    customerId: bigint("customer_id", { mode: "string" })
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    shippingAddress: jsonb("shipping_address").notNull(),
    billingAddress: jsonb("billing_address").notNull(),
    status: text("status").notNull().default("Order Placed"),
    couponCode: text("coupon_code"),
    subtotal: money("subtotal").notNull(),
    bulkDiscountRate: numeric("bulk_discount_rate", { precision: 6, scale: 2 }).notNull().default("0"),
    bulkDiscountAmount: money("bulk_discount_amount").notNull().default("0"),
    couponDiscountAmount: money("coupon_discount_amount").notNull().default("0"),
    printCostTotal: money("print_cost_total").notNull().default("0"),
    taxableAmount: money("taxable_amount").notNull(),
    gstRate: numeric("gst_rate", { precision: 6, scale: 2 }).notNull(),
    gstAmount: money("gst_amount").notNull(),
    totalAmount: money("total_amount").notNull(),
    notes: text("notes"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check(
      "orders_status_chk",
      sql`${t.status} in ('Order Placed', 'Confirmed', 'In Production', 'Quality Check', 'Dispatched', 'Delivered', 'Cancelled')`,
    ),
    index("orders_created_id_idx").on(t.createdAt.desc(), t.id.desc()),
    index("orders_status_created_id_idx").on(t.status, t.createdAt.desc(), t.id.desc()),
    index("orders_customer_created_idx").on(t.customerId, t.createdAt.desc()),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: pk(),
    orderId: bigint("order_id", { mode: "string" })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: bigint("product_id", { mode: "string" }).references(() => products.id, {
      onDelete: "set null",
    }),
    productName: text("product_name").notNull(),
    productCode: text("product_code").notNull(),
    productImageKey: text("product_image_key"),
    categoryId: text("category_id"),
    quantity: integer("quantity").notNull(),
    unitPrice: money("unit_price").notNull(),
    printUnitPrice: money("print_unit_price").notNull().default("0"),
    sizes: jsonb("sizes").notNull().default([]),
    customization: jsonb("customization"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    index("order_items_product_id_idx").on(t.productId),
  ],
);

export const orderFiles = pgTable("order_files", {
  id: pk(),
  orderId: bigint("order_id", { mode: "string" })
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  objectKey: text("object_key").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: pk(),
    orderId: bigint("order_id", { mode: "string" })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    note: text("note"),
    updatedBy: text("updated_by").notNull(),
    at: ts("at").notNull().defaultNow(),
  },
  (t) => [index("order_status_history_order_at_idx").on(t.orderId, t.at)],
);

export const payments = pgTable(
  "payments",
  {
    id: pk(),
    orderId: bigint("order_id", { mode: "string" })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    customerId: bigint("customer_id", { mode: "string" })
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    amount: money("amount").notNull(),
    amountPaid: money("amount_paid").notNull().default("0"),
    method: text("method").notNull(),
    status: text("status").notNull().default("pending"),
    reference: text("reference"),
    transactionDate: ts("transaction_date").notNull().defaultNow(),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("payments_method_chk", sql`${t.method} in ('UPI', 'Bank Transfer', 'Card', 'Cheque', 'Cash')`),
    check("payments_status_chk", sql`${t.status} in ('paid', 'pending', 'partial', 'refunded', 'failed')`),
    uniqueIndex("payments_order_id_uq").on(t.orderId),
    index("payments_tx_date_idx").on(t.transactionDate.desc()),
    index("payments_status_tx_date_idx").on(t.status, t.transactionDate.desc()),
    index("payments_method_tx_date_idx").on(t.method, t.transactionDate.desc()),
    index("payments_customer_id_idx").on(t.customerId),
  ],
);

export const reviews = pgTable(
  "reviews",
  {
    id: pk(),
    customerId: bigint("customer_id", { mode: "string" })
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    productId: bigint("product_id", { mode: "string" })
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    orderId: bigint("order_id", { mode: "string" })
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    title: text("title").notNull().default(""),
    comment: text("comment").notNull().default(""),
    status: text("status").notNull().default("pending"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("reviews_rating_chk", sql`${t.rating} between 1 and 5`),
    check("reviews_status_chk", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    index("reviews_status_created_idx").on(t.status, t.createdAt.desc()),
    index("reviews_created_idx").on(t.createdAt.desc()),
    index("reviews_product_id_idx").on(t.productId),
    index("reviews_customer_id_idx").on(t.customerId),
    index("reviews_order_id_idx").on(t.orderId),
  ],
);

export const storeSettings = pgTable(
  "store_settings",
  {
    id: integer("id").primaryKey().default(1),
    storeName: text("store_name").notNull().default("Incarnation"),
    gstRate: numeric("gst_rate", { precision: 6, scale: 2 }).notNull().default("18"),
    lowStockAlert: integer("low_stock_alert").notNull().default(25),
    deliveryFee: money("delivery_fee").notNull().default("79"),
    freeDeliveryThreshold: money("free_delivery_threshold").notNull().default("999"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [check("store_settings_single_row_chk", sql`${t.id} = 1`)],
);

export const customerSessions = pgTable("customer_sessions", {
  id: pk(),
  tokenHash: text("token_hash").notNull().unique(),
  customerId: bigint("customer_id", { mode: "string" })
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const customerAddresses = pgTable("customer_addresses", {
  id: pk(),
  customerId: bigint("customer_id", { mode: "string" })
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  label: text("label").notNull().default("Home"),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  line1: text("line1").notNull(),
  line2: text("line2").notNull().default(""),
  landmark: text("landmark").notNull().default(""),
  city: text("city").notNull(),
  state: text("state").notNull(),
  pincode: text("pincode").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const wishlists = pgTable(
  "wishlists",
  {
    id: pk(),
    customerId: bigint("customer_id", { mode: "string" })
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    productId: bigint("product_id", { mode: "string" })
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("wishlists_customer_product_uq").on(t.customerId, t.productId)],
);

export const cartItems = pgTable("cart_items", {
  id: pk(),
  customerId: bigint("customer_id", { mode: "string" })
    .notNull()
    .references(() => customers.id, { onDelete: "cascade" }),
  productId: bigint("product_id", { mode: "string" })
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  sizes: jsonb("sizes").notNull().default({}),
  note: text("note").notNull().default(""),
  printOptions: text("print_options").array().notNull().default(sql`'{}'::text[]`),
  artwork: jsonb("artwork"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const quoteRequests = pgTable("quote_requests", {
  id: pk(),
  name: text("name").notNull(),
  company: text("company").notNull().default(""),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  category: text("category").notNull().default(""),
  quantity: integer("quantity").notNull().default(1),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("new"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const contactMessages = pgTable("contact_messages", {
  id: pk(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  subject: text("subject").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});
