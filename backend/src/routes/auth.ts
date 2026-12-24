import { Router } from "express";
import rateLimit from "express-rate-limit";
import argon2 from "argon2";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { adminUsers, sessions } from "../../db/schema.js";
import { getDb } from "../db/index.js";
import { getEnv } from "../env.js";
import {
  generateSessionToken,
  hashSessionToken,
  requireAuth,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
} from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many login attempts. Please try again later.",
    },
  },
});

export const authRouter = Router();

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const db = getDb();

    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(sql`lower(${adminUsers.email})`, body.email.toLowerCase()))
      .limit(1);

    if (!user) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const valid = await argon2.verify(user.passwordHash, body.password);
    if (!valid) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

    await db.insert(sessions).values({
      tokenHash,
      userId: user.id,
      expiresAt,
    });

    const env = getEnv();
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_MS,
    });

    res.json({
      user: {
        id: String(user.id),
        email: user.email,
        name: user.name,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    if (req.sessionId) {
      await db.delete(sessions).where(eq(sessions.id, req.sessionId));
    }
    const env = getEnv();
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.authUser });
});
