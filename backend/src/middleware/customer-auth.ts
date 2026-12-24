import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "../db/index.js";
import { customers, customerSessions } from "../../db/schema.js";

export const CUSTOMER_SESSION_COOKIE = "inc_customer_session";

export interface AuthenticatedCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
}

declare global {
  namespace Express {
    interface Request {
      customer?: AuthenticatedCustomer;
    }
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function requireCustomerAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[CUSTOMER_SESSION_COOKIE] as string | undefined;
    if (!token) {
      res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Authentication required" } });
      return;
    }

    const db = getDb();
    const tokenHash = hashSessionToken(token);
    const now = new Date().toISOString();

    const [row] = await db
      .select({
        id: customers.id,
        name: customers.name,
        email: customers.email,
        phone: customers.phone,
        status: customers.status,
      })
      .from(customerSessions)
      .innerJoin(customers, eq(customerSessions.customerId, customers.id))
      .where(and(eq(customerSessions.tokenHash, tokenHash), gt(customerSessions.expiresAt, now)))
      .limit(1);

    if (!row || row.status !== "active") {
      res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid or expired session" } });
      return;
    }

    req.customer = {
      id: String(row.id),
      name: row.name,
      email: row.email,
      phone: row.phone,
    };
    next();
  } catch (err) {
    next(err);
  }
}
