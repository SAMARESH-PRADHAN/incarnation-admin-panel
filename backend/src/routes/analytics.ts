import { Router } from "express";
import { sql } from "drizzle-orm";
import { getPool } from "../db/index.js";
import { getCached, setCached } from "../lib/cache.js";
import { requireAuth } from "../middleware/auth.js";

function parseRange(from?: string, to?: string) {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * 86400_000);
  return { startIso: start.toISOString(), endIso: end.toISOString(), days: Math.ceil((end.getTime() - start.getTime()) / 86400_000) };
}

function granularityFor(days: number): "hour" | "day" | "month" {
  if (days <= 1) return "hour";
  if (days <= 62) return "day";
  return "month";
}

export const analyticsRouter = Router();
analyticsRouter.use(requireAuth);

analyticsRouter.get("/dashboard", async (req, res, next) => {
  try {
    const from = req.query["from"] as string | undefined;
    const to = req.query["to"] as string | undefined;
    const cacheKey = `dashboard:${from ?? ""}:${to ?? ""}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const { startIso, endIso, days } = parseRange(from, to);
    const gran = granularityFor(days);
    const step = gran === "hour" ? "1 hour" : gran === "day" ? "1 day" : "1 month";
    const pool = getPool();

    const [kpiRes, seriesRes, statusRes] = await Promise.all([
      pool.query(
        `SELECT
          coalesce(sum(total_amount) FILTER (WHERE status <> 'Cancelled'), 0)::float AS revenue,
          count(*)::int AS orders_count,
          coalesce(avg(total_amount) FILTER (WHERE status <> 'Cancelled'), 0)::float AS avg_order_value,
          count(*) FILTER (WHERE status IN ('Order Placed', 'Confirmed'))::int AS pending_orders
         FROM orders
         WHERE created_at >= $1 AND created_at <= $2`,
        [startIso, endIso],
      ),
      pool.query(
        `WITH buckets AS (
           SELECT generate_series(
             date_trunc($3, $1::timestamptz AT TIME ZONE 'Asia/Kolkata'),
             date_trunc($3, $2::timestamptz AT TIME ZONE 'Asia/Kolkata'),
             $4::interval
           ) AS bucket
         )
         SELECT
           b.bucket::text AS bucket,
           coalesce(sum(o.total_amount) FILTER (WHERE o.status <> 'Cancelled'), 0)::float AS revenue,
           count(o.id)::int AS orders
         FROM buckets b
         LEFT JOIN orders o
           ON date_trunc($3, o.created_at AT TIME ZONE 'Asia/Kolkata') = b.bucket
          AND o.created_at >= $1 AND o.created_at <= $2
         GROUP BY b.bucket
         ORDER BY b.bucket`,
        [startIso, endIso, gran, step],
      ),
      pool.query(
        `SELECT status, count(*)::int AS count
         FROM orders
         WHERE created_at >= $1 AND created_at <= $2
         GROUP BY status`,
        [startIso, endIso],
      ),
    ]);

    const payload = {
      kpis: kpiRes.rows[0] ?? { revenue: 0, orders_count: 0, avg_order_value: 0, pending_orders: 0 },
      granularity: gran,
      series: seriesRes.rows,
      statusBreakdown: statusRes.rows,
    };
    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get("/reports", async (req, res, next) => {
  try {
    const from = req.query["from"] as string | undefined;
    const to = req.query["to"] as string | undefined;
    const cacheKey = `reports:${from ?? ""}:${to ?? ""}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const { startIso, endIso } = parseRange(from, to);
    const pool = getPool();

    const [paymentMethods, topProducts] = await Promise.all([
      pool.query(
        `SELECT method, count(*)::int AS count, coalesce(sum(amount_paid), 0)::float AS total
         FROM payments
         WHERE transaction_date >= $1 AND transaction_date <= $2
         GROUP BY method`,
        [startIso, endIso],
      ),
      pool.query(
        `SELECT oi.product_name AS name, sum(oi.quantity)::int AS quantity, coalesce(sum(oi.quantity * oi.unit_price), 0)::float AS revenue
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.status <> 'Cancelled' AND o.created_at >= $1 AND o.created_at <= $2
         GROUP BY oi.product_name
         ORDER BY revenue DESC
         LIMIT 10`,
        [startIso, endIso],
      ),
    ]);

    const payload = {
      paymentMethods: paymentMethods.rows,
      topProducts: topProducts.rows,
    };
    setCached(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

export { sql };
