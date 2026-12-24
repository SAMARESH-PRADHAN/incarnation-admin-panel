-- Enable pg_trgm for trigram search indexes
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Sequence for order numbers (INC-1001, INC-1002, ...)
CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1001;

-- Admin users & sessions
CREATE TABLE IF NOT EXISTS admin_users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_lower_uq ON admin_users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_hash text NOT NULL UNIQUE,
  user_id bigint NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);

-- Products
CREATE TABLE IF NOT EXISTS products (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('standard', 'exclusive')),
  code text NOT NULL,
  name text NOT NULL,
  category_id text,
  subcategory_id text,
  description text NOT NULL DEFAULT '',
  price numeric(12,2) NOT NULL,
  stock integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  overview jsonb NOT NULL DEFAULT '[]'::jsonb,
  wash_care text[] NOT NULL DEFAULT '{}'::text[],
  design_guidelines text[] NOT NULL DEFAULT '{}'::text[],
  image_keys text[] NOT NULL DEFAULT '{}'::text[],
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_standard_category_chk CHECK (kind = 'exclusive' OR (category_id IS NOT NULL AND subcategory_id IS NOT NULL)),
  CONSTRAINT products_image_keys_len_chk CHECK (coalesce(array_length(image_keys, 1), 0) <= 4)
);
CREATE UNIQUE INDEX IF NOT EXISTS products_kind_code_uq ON products (kind, lower(code)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS products_kind_created_idx ON products (kind, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS products_category_sub_idx ON products (category_id, subcategory_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS products_name_trgm_idx ON products USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS products_code_trgm_idx ON products USING gin (code gin_trgm_ops);

-- Print settings & discounts
CREATE TABLE IF NOT EXISTS print_settings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id text NOT NULL,
  subcategory_id text NOT NULL,
  print_types jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS print_settings_cat_sub_uq ON print_settings (category_id, subcategory_id);

CREATE TABLE IF NOT EXISTS discount_configs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id text NOT NULL,
  subcategory_id text NOT NULL,
  tiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS discount_configs_cat_sub_uq ON discount_configs (category_id, subcategory_id);

-- Coupons
CREATE TABLE IF NOT EXISTS coupons (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code text NOT NULL,
  type text NOT NULL CHECK (type IN ('percentage', 'fixed')),
  value numeric(12,2) NOT NULL,
  min_order_amount numeric(12,2) NOT NULL DEFAULT 0,
  max_discount numeric(12,2),
  usage_limit integer,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS coupons_code_upper_uq ON coupons (upper(code));

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  company text,
  gstin text,
  address jsonb NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  registered_at timestamptz NOT NULL DEFAULT now(),
  orders_count integer NOT NULL DEFAULT 0,
  valid_orders_count integer NOT NULL DEFAULT 0,
  total_spent numeric(12,2) NOT NULL DEFAULT 0,
  first_order_at timestamptz,
  last_order_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS customers_email_lower_uq ON customers (lower(email));
CREATE INDEX IF NOT EXISTS customers_total_spent_idx ON customers (total_spent DESC);
CREATE INDEX IF NOT EXISTS customers_registered_at_idx ON customers (registered_at DESC);
CREATE INDEX IF NOT EXISTS customers_name_trgm_idx ON customers USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS customers_email_trgm_idx ON customers USING gin (email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS customers_phone_trgm_idx ON customers USING gin (phone gin_trgm_ops);
CREATE INDEX IF NOT EXISTS customers_company_trgm_idx ON customers USING gin (company gin_trgm_ops);

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number text NOT NULL UNIQUE DEFAULT ('INC-' || nextval('order_number_seq')::text),
  customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  shipping_address jsonb NOT NULL,
  billing_address jsonb NOT NULL,
  status text NOT NULL DEFAULT 'Order Placed' CHECK (status IN ('Order Placed', 'Confirmed', 'In Production', 'Quality Check', 'Dispatched', 'Delivered', 'Cancelled')),
  coupon_code text,
  subtotal numeric(12,2) NOT NULL,
  bulk_discount_rate numeric(6,2) NOT NULL DEFAULT 0,
  bulk_discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  coupon_discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  print_cost_total numeric(12,2) NOT NULL DEFAULT 0,
  taxable_amount numeric(12,2) NOT NULL,
  gst_rate numeric(6,2) NOT NULL,
  gst_amount numeric(12,2) NOT NULL,
  total_amount numeric(12,2) NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_created_id_idx ON orders (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_id_idx ON orders (status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS orders_customer_created_idx ON orders (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_number_trgm_idx ON orders USING gin (order_number gin_trgm_ops);
CREATE INDEX IF NOT EXISTS orders_customer_name_trgm_idx ON orders USING gin (customer_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS orders_customer_email_trgm_idx ON orders USING gin (customer_email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS orders_customer_phone_trgm_idx ON orders USING gin (customer_phone gin_trgm_ops);

-- Order items
CREATE TABLE IF NOT EXISTS order_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id bigint REFERENCES products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  product_code text NOT NULL,
  product_image_key text,
  category_id text,
  quantity integer NOT NULL,
  unit_price numeric(12,2) NOT NULL,
  print_unit_price numeric(12,2) NOT NULL DEFAULT 0,
  sizes jsonb NOT NULL DEFAULT '[]'::jsonb,
  customization jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx ON order_items (product_id);
CREATE INDEX IF NOT EXISTS order_items_product_name_trgm_idx ON order_items USING gin (product_name gin_trgm_ops);

-- Order files
CREATE TABLE IF NOT EXISTS order_files (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  object_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Order status history (append-only)
CREATE TABLE IF NOT EXISTS order_status_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  note text,
  updated_by text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_status_history_order_at_idx ON order_status_history (order_id, at);

CREATE OR REPLACE FUNCTION reject_order_status_history_update()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'order_status_history is append-only and cannot be updated';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS order_status_history_no_update ON order_status_history;
CREATE TRIGGER order_status_history_no_update
  BEFORE UPDATE ON order_status_history
  FOR EACH ROW
  EXECUTE FUNCTION reject_order_status_history_update();

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  amount numeric(12,2) NOT NULL,
  amount_paid numeric(12,2) NOT NULL DEFAULT 0,
  method text NOT NULL CHECK (method IN ('UPI', 'Bank Transfer', 'Card', 'Cheque', 'Cash')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('paid', 'pending', 'partial', 'refunded', 'failed')),
  reference text,
  transaction_date timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS payments_order_id_uq ON payments (order_id);
CREATE INDEX IF NOT EXISTS payments_tx_date_idx ON payments (transaction_date DESC);
CREATE INDEX IF NOT EXISTS payments_status_tx_date_idx ON payments (status, transaction_date DESC);
CREATE INDEX IF NOT EXISTS payments_method_tx_date_idx ON payments (method, transaction_date DESC);
CREATE INDEX IF NOT EXISTS payments_customer_id_idx ON payments (customer_id);
CREATE INDEX IF NOT EXISTS payments_reference_trgm_idx ON payments USING gin (reference gin_trgm_ops);

-- Reviews
CREATE TABLE IF NOT EXISTS reviews (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  order_id bigint NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title text NOT NULL DEFAULT '',
  comment text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_status_created_idx ON reviews (status, created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_created_idx ON reviews (created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_product_id_idx ON reviews (product_id);
CREATE INDEX IF NOT EXISTS reviews_customer_id_idx ON reviews (customer_id);
CREATE INDEX IF NOT EXISTS reviews_order_id_idx ON reviews (order_id);

-- Store settings (single row)
CREATE TABLE IF NOT EXISTS store_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name text NOT NULL DEFAULT 'Incarnation',
  gst_rate numeric(6,2) NOT NULL DEFAULT 18,
  low_stock_alert integer NOT NULL DEFAULT 25,
  updated_at timestamptz NOT NULL DEFAULT now()
);
