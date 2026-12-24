import "dotenv/config";
import { getPool } from "../src/db/index.js";

async function main() {
  const pool = getPool();

  await pool.query(`
    ALTER TABLE products
      ADD COLUMN IF NOT EXISTS mrp numeric(12,2),
      ADD COLUMN IF NOT EXISTS slug text,
      ADD COLUMN IF NOT EXISTS material text NOT NULL DEFAULT 'Poly-Cotton',
      ADD COLUMN IF NOT EXISTS sizes text[] NOT NULL DEFAULT '{"XS","S","M","L","XL","XXL","3XL"}'::text[],
      ADD COLUMN IF NOT EXISTS colors text[] NOT NULL DEFAULT '{}'::text[],
      ADD COLUMN IF NOT EXISTS is_new boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS is_best_seller boolean NOT NULL DEFAULT false;

    ALTER TABLE coupons
      ADD COLUMN IF NOT EXISTS min_qty integer,
      ADD COLUMN IF NOT EXISTS first_order_only boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';

    ALTER TABLE store_settings
      ADD COLUMN IF NOT EXISTS delivery_fee numeric(12,2) NOT NULL DEFAULT '79',
      ADD COLUMN IF NOT EXISTS free_delivery_threshold numeric(12,2) NOT NULL DEFAULT '999';

    ALTER TABLE customers
      ADD COLUMN IF NOT EXISTS password_hash text;

    ALTER TABLE orders
      ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE;

    CREATE TABLE IF NOT EXISTS customer_sessions (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      token_hash text NOT NULL UNIQUE,
      customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS customer_addresses (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      label text NOT NULL DEFAULT 'Home',
      name text NOT NULL,
      phone text NOT NULL,
      line1 text NOT NULL,
      line2 text NOT NULL DEFAULT '',
      landmark text NOT NULL DEFAULT '',
      city text NOT NULL,
      state text NOT NULL,
      pincode text NOT NULL,
      is_default boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS wishlists_customer_product_uq ON wishlists (customer_id, product_id);

    CREATE TABLE IF NOT EXISTS cart_items (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      customer_id bigint NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      product_id bigint NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      sizes jsonb NOT NULL DEFAULT '{}'::jsonb,
      note text NOT NULL DEFAULT '',
      print_options text[] NOT NULL DEFAULT '{}'::text[],
      artwork jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS quote_requests (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      name text NOT NULL,
      company text NOT NULL DEFAULT '',
      email text NOT NULL,
      phone text NOT NULL,
      category text NOT NULL DEFAULT '',
      quantity integer NOT NULL DEFAULT 1,
      notes text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'new',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
      name text NOT NULL,
      email text NOT NULL,
      phone text NOT NULL DEFAULT '',
      subject text NOT NULL DEFAULT '',
      message text NOT NULL,
      status text NOT NULL DEFAULT 'new',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  console.log("Storefront schema sync complete.");
  await pool.end();
}

main().catch((err) => {
  console.error("Failed to sync schema:", err);
  process.exit(1);
});
