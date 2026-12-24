import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { getEnv } from "../src/env.js";

async function migrate() {
  const env = getEnv();
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL_DIRECT, max: 1 });
  try {
    const migrationsDir = path.resolve(process.cwd(), "db/migrations");
    const files = (await fs.readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
      await pool.query(sql);
      console.log(`Applied ${file}`);
    }
    console.log("Migrations complete");
  } finally {
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
