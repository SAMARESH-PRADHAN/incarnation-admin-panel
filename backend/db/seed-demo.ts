import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";
import { getEnv } from "../src/env.js";
import { getS3Client } from "../src/storage/s3.js";

async function seedDemo() {
  const env = getEnv();
  if (env.NODE_ENV === "production") {
    throw new Error("db:seed:demo refuses to run in production");
  }

  const pool = new pg.Pool({ connectionString: env.DATABASE_URL_DIRECT, max: 2 });
  const db = drizzle(pool, { schema });
  const s3 = getS3Client();

  try {
    // Upload product images from frontend/public/images/products/*.jpg
    const imagesDir = path.resolve(process.cwd(), "../frontend/public/images/products");
    const files = await fs.readdir(imagesDir).catch(() => [] as string[]);
    for (const file of files) {
      if (!file.endsWith(".jpg")) continue;
      const body = await fs.readFile(path.join(imagesDir, file));
      await s3.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET_PRODUCT_IMAGES,
          Key: `products/seed/${file}`,
          Body: body,
          ContentType: "image/jpeg",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
    }

    // Seed sample customer, product, coupon
    const [customer] = await db
      .insert(schema.customers)
      .values({
        name: "Aarav Mehta",
        email: "aarav@mehtaenterprises.in",
        phone: "+91 98201 11223",
        company: "Mehta Enterprises",
        address: {
          line1: "42 Industrial Estate",
          city: "Mumbai",
          state: "Maharashtra",
          pincode: "400013",
        },
        status: "active",
      })
      .onConflictDoNothing()
      .returning();

    await db
      .insert(schema.coupons)
      .values({
        code: "WELCOME10",
        type: "percentage",
        value: "10.00",
        minOrderAmount: "5000.00",
        maxDiscount: "2500.00",
        usageLimit: 100,
        validFrom: new Date(Date.now() - 86400_000).toISOString(),
        validTo: new Date(Date.now() + 90 * 86400_000).toISOString(),
        active: true,
      })
      .onConflictDoNothing();

    console.log("db:seed:demo completed", { uploadedImages: files.length, customerId: customer?.id });
  } finally {
    await pool.end();
  }
}

seedDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
