import { HeadBucketCommand } from "@aws-sdk/client-s3";
import { app } from "./app.js";
import { getPool } from "./db/index.js";
import { getEnv } from "./env.js";
import { getS3Client } from "./storage/s3.js";

async function start() {
  const env = getEnv();

  await getPool().query("SELECT 1");
  console.log("DB is connected");

  await getS3Client().send(new HeadBucketCommand({ Bucket: env.S3_BUCKET_PRODUCT_IMAGES }));
  console.log("Bucket is connected");

  app.listen(env.PORT, () => {
    console.log(`Server working on http://localhost:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
