import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, gt } from "drizzle-orm";
import { adminUsers, sessions } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { HttpError } from "./http.js";

export const SESSION_COOKIE_NAME = "inc_admin_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      sessionId?: string;
    }
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!token) {
    next(new HttpError(401, "UNAUTHORIZED", "Authentication required"));
    return;
  }

  const tokenHash = hashSessionToken(token);
  const db = getDb();
  const nowIso = new Date().toISOString();

  const rows = await db
    .select({
      sessionId: sessions.id,
      userId: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
    })
    .from(sessions)
    .innerJoin(adminUsers, eq(sessions.userId, adminUsers.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, nowIso)))
    .limit(1);

  const row = rows[0];
  if (!row) {
    next(new HttpError(401, "UNAUTHORIZED", "Session expired or invalid"));
    return;
  }

  req.authUser = {
    id: row.userId,
    email: row.email,
    name: row.name,
  };
  req.sessionId = row.sessionId;
  next();
}
