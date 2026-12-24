import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { getEnv } from "./env.js";
import { errorHandler, requireSameOrigin } from "./middleware/http.js";
import { analyticsRouter } from "./routes/analytics.js";
import { adminEngagementRouter } from "./routes/admin-engagement.js";
import { authRouter } from "./routes/auth.js";
import { couponsRouter } from "./routes/coupons.js";
import { customersRouter } from "./routes/customers.js";
import { discountsRouter } from "./routes/discounts.js";
import { exportsRouter } from "./routes/exports.js";
import { ordersRouter } from "./routes/orders.js";
import { paymentsRouter } from "./routes/payments.js";
import { printSettingsRouter } from "./routes/print-settings.js";
import { productsRouter } from "./routes/products.js";
import { reviewsRouter } from "./routes/reviews.js";
import { badgesRouter, searchRouter } from "./routes/search-badges.js";
import { settingsRouter } from "./routes/settings.js";
import { storeRouter } from "./routes/store.js";
import { storeAccountRouter } from "./routes/store-account.js";
import { storeAuthRouter } from "./routes/store-auth.js";
import { storeEngagementRouter } from "./routes/store-engagement.js";
import { storeOrdersRouter } from "./routes/store-orders.js";
import { uploadsRouter } from "./routes/uploads.js";

export function createApp() {
  const env = getEnv();
  const app = express();

  app.set("trust proxy", 1);
  app.set("json replacer", (_key: string, value: unknown) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  app.use(helmet());
  app.use(
    cors({
      origin: env.APP_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/", (_req, res) => {
    res.json({ ok: true, service: "incarnation-admin-api" });
  });

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/v1/store/auth", storeAuthRouter);
  app.use("/api/v1/store/account", storeAccountRouter);
  app.use("/api/v1/store/orders", storeOrdersRouter);
  app.use("/api/v1/store", storeEngagementRouter);
  app.use("/api/v1/store", storeRouter);

  app.use("/api/v1/admin", requireSameOrigin);
  app.use("/api/v1/admin/auth", authRouter);
  app.use("/api/v1/admin/products", productsRouter);
  app.use("/api/v1/admin/uploads", uploadsRouter);
  app.use("/api/v1/admin/print-settings", printSettingsRouter);
  app.use("/api/v1/admin/discounts", discountsRouter);
  app.use("/api/v1/admin/coupons", couponsRouter);
  app.use("/api/v1/admin/settings", settingsRouter);
  app.use("/api/v1/admin/orders", ordersRouter);
  app.use("/api/v1/admin/customers", customersRouter);
  app.use("/api/v1/admin/payments", paymentsRouter);
  app.use("/api/v1/admin/reviews", reviewsRouter);
  app.use("/api/v1/admin/search", searchRouter);
  app.use("/api/v1/admin/badges", badgesRouter);
  app.use("/api/v1/admin/exports", exportsRouter);
  app.use("/api/v1/admin", adminEngagementRouter);
  app.use("/api/v1/admin", analyticsRouter);

  app.use(errorHandler);

  return app;
}

export const app = createApp();
