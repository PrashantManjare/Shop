import "dotenv/config";
import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  CLIENT_ORIGIN: z.string().url(),
  PUBLIC_APP_URL: z.string().url().default("http://localhost:5173"),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  COOKIE_SECURE: z.enum(["true", "false"]).default("false"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default(""),
  UPLOAD_DIR: z.string().default("uploads"),
  PUBLIC_SHOP_NAME: z.string().default("Jamadar Motors"),
  LOG_LEVEL: z.string().default("info")
}).superRefine((v, ctx) => {
  if (v.NODE_ENV === "production" && (!v.RESEND_API_KEY || !v.EMAIL_FROM)) {
    ctx.addIssue({
      code: "custom",
      message: "RESEND_API_KEY and EMAIL_FROM are required in production for password recovery.",
      path: ["RESEND_API_KEY"]
    });
  }
  if (v.NODE_ENV === "production" && v.COOKIE_SECURE !== "true") {
    ctx.addIssue({ code: "custom", message: "COOKIE_SECURE=true is required in production.", path: ["COOKIE_SECURE"] });
  }
  if (v.NODE_ENV === "production" && /^(localhost|127\.|0\.0\.0\.0)/i.test(new URL(v.PUBLIC_APP_URL).hostname)) {
    ctx.addIssue({ code: "custom", message: "Set PUBLIC_APP_URL to the deployed customer-facing HTTPS origin.", path: ["PUBLIC_APP_URL"] });
  }
});

export const env = envSchema.parse(process.env);
