import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "../../db/schema.js";
import { getEnv } from "../env.js";

const { Pool } = pg;

let poolInstance: pg.Pool | null = null;

export function getPool(): pg.Pool {
  if (poolInstance) return poolInstance;
  const env = getEnv();
  poolInstance = new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
  });
  return poolInstance;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}
