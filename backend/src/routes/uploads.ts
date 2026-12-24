import crypto from "node:crypto";
import { Router } from "express";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { getEnv } from "../env.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/http.js";
import { getProductImageUrl, getS3Client } from "../storage/s3.js";

const presignSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
});

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

uploadsRouter.post("/presign", async (req, res, next) => {
  try {
    const body = presignSchema.parse(req.body);
    const env = getEnv();
    const ext = body.contentType === "image/png" ? "png" : body.contentType === "image/webp" ? "webp" : "jpg";
    const key = `product-images/${crypto.randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET_PRODUCT_IMAGES,
      Key: key,
      ContentType: body.contentType,
      CacheControl: "public, max-age=31536000, immutable",
    });

    const uploadUrl = await getSignedUrl(getS3Client(), command, { expiresIn: 300 });
    res.json({
      uploadUrl,
      key,
      publicUrl: getProductImageUrl(key),
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      next(new HttpError(400, "VALIDATION_ERROR", "Invalid upload parameters", err.flatten().fieldErrors));
      return;
    }
    next(err);
  }
});
