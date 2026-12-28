import crypto from "node:crypto";
import { Router } from "express";
import argon2 from "argon2";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db/index.js";
import { customers, customerSessions } from "../../db/schema.js";
import { getEnv } from "../env.js";
import {
  CUSTOMER_SESSION_COOKIE,
  hashSessionToken,
  requireCustomerAuth,
} from "../middleware/customer-auth.js";

export const storeAuthRouter = Router();

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(10).max(15),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

function setSessionCookie(res: import("express").Response, token: string) {
  const env = getEnv();
  res.cookie(CUSTOMER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge: SESSION_TTL_MS,
    path: "/",
  });
}

storeAuthRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid registration data", details: parsed.error.flatten() },
      });
      return;
    }

    const db = getDb();
    const { name, email, phone, password } = parsed.data;

    const [existing] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(sql`lower(${customers.email}) = ${email}`)
      .limit(1);

    if (existing) {
      res.status(409).json({ error: { code: "EMAIL_EXISTS", message: "An account with this email already exists" } });
      return;
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    const [customer] = await db
      .insert(customers)
      .values({
        name,
        email,
        phone,
        passwordHash,
        address: {},
      })
      .returning({
        id: customers.id,
        name: customers.name,
        email: customers.email,
        phone: customers.phone,
      });

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await db.insert(customerSessions).values({
      tokenHash: hashSessionToken(token),
      customerId: String(customer.id),
      expiresAt,
    });

    setSessionCookie(res, token);
    res.status(201).json({ customer });
  } catch (err) {
    next(err);
  }
});

storeAuthRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Email and password are required" },
      });
      return;
    }

    const db = getDb();
    const { email, password } = parsed.data;

    const [customer] = await db
      .select()
      .from(customers)
      .where(sql`lower(${customers.email}) = ${email}`)
      .limit(1);

    if (!customer || !customer.passwordHash) {
      res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } });
      return;
    }

    const valid = await argon2.verify(customer.passwordHash, password);
    if (!valid) {
      res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await db.insert(customerSessions).values({
      tokenHash: hashSessionToken(token),
      customerId: String(customer.id),
      expiresAt,
    });

    setSessionCookie(res, token);
    res.json({
      customer: {
        id: String(customer.id),
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
      },
    });
  } catch (err) {
    next(err);
  }
});

storeAuthRouter.post("/logout", async (req, res, next) => {
  try {
    const token = req.cookies?.[CUSTOMER_SESSION_COOKIE] as string | undefined;
    if (token) {
      const db = getDb();
      await db.delete(customerSessions).where(eq(customerSessions.tokenHash, hashSessionToken(token)));
    }
    res.clearCookie(CUSTOMER_SESSION_COOKIE, { path: "/" });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

storeAuthRouter.get("/me", requireCustomerAuth, (req, res) => {
  res.json({ customer: req.customer });
});

storeAuthRouter.post("/google", async (req, res, next) => {
  try {
    const credential = typeof req.body?.credential === "string" ? req.body.credential : "";
    if (!credential) {
      res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Missing Google credential" } });
      return;
    }

    const env = getEnv();
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
    if (!verifyRes.ok) {
      res.status(401).json({ error: { code: "INVALID_GOOGLE_TOKEN", message: "Invalid Google token" } });
      return;
    }
    const payload = (await verifyRes.json()) as {
      aud?: string;
      email?: string;
      email_verified?: string;
      name?: string;
    };

    if (env.GOOGLE_CLIENT_ID && payload.aud !== env.GOOGLE_CLIENT_ID) {
      res.status(401).json({ error: { code: "INVALID_GOOGLE_AUD", message: "Google client mismatch" } });
      return;
    }
    if (!payload.email || payload.email_verified !== "true") {
      res.status(401).json({ error: { code: "UNVERIFIED_EMAIL", message: "Google email is not verified" } });
      return;
    }

    const email = payload.email.toLowerCase();
    const db = getDb();
    let [customer] = await db
      .select({
        id: customers.id,
        name: customers.name,
        email: customers.email,
        phone: customers.phone,
        status: customers.status,
      })
      .from(customers)
      .where(sql`lower(${customers.email}) = ${email}`)
      .limit(1);

    if (!customer) {
      const [created] = await db
        .insert(customers)
        .values({
          name: payload.name?.trim() || email.split("@")[0]!,
          email,
          phone: "0000000000",
          passwordHash: null,
          address: {},
        })
        .returning({
          id: customers.id,
          name: customers.name,
          email: customers.email,
          phone: customers.phone,
          status: customers.status,
        });
      customer = created!;
    }

    if (customer.status !== "active") {
      res.status(403).json({ error: { code: "ACCOUNT_INACTIVE", message: "Account is inactive" } });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await db.insert(customerSessions).values({
      tokenHash: hashSessionToken(token),
      customerId: customer.id,
      expiresAt,
    });
    setSessionCookie(res, token);

    res.json({
      customer: {
        id: String(customer.id),
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
      },
    });
  } catch (err) {
    next(err);
  }
});