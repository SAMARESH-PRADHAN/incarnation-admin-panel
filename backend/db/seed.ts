import "dotenv/config";
import argon2 from "argon2";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";
import { getEnv } from "../src/env.js";

async function seed() {
  const env = getEnv();
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set to run db:seed");
  }

  const pool = new pg.Pool({ connectionString: env.DATABASE_URL_DIRECT, max: 2 });
  const db = drizzle(pool, { schema });

  try {
    const passwordHash = await argon2.hash(env.ADMIN_PASSWORD, { type: argon2.argon2id });

    await db
      .insert(schema.adminUsers)
      .values({
        email: env.ADMIN_EMAIL.toLowerCase(),
        name: "Admin",
        passwordHash,
      })
      .onConflictDoNothing();

    await db
      .insert(schema.storeSettings)
      .values({
        id: 1,
        storeName: "Incarnation",
        gstRate: "18.00",
        lowStockAlert: 25,
      })
      .onConflictDoNothing();

    console.log("db:seed completed");
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
