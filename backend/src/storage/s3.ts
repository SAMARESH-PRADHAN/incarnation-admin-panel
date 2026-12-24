import { S3Client } from "@aws-sdk/client-s3";
import { getEnv } from "../env.js";

let s3Instance: S3Client | null = null;

export function getS3Client(): S3Client {
  if (s3Instance) return s3Instance;
  const env = getEnv();
  s3Instance = new S3Client({
    region: env.AWS_REGION,
    endpoint: env.AWS_ENDPOINT_URL_S3,
    credentials: {
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return s3Instance;
}

export function getProductImageUrl(key: string): string {
  const env = getEnv();
  const base = env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, "");
  return `${base}/${env.S3_BUCKET_PRODUCT_IMAGES}/${key}`;
}
