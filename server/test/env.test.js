import { describe, expect, it } from "vitest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/jamadar_env_test";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.JWT_ACCESS_SECRET = "test-access-secret-with-more-than-32-characters";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-with-more-than-32-characters";

const { envSchema } = await import("../src/config/env.js");

const productionConfig = {
  NODE_ENV: "production",
  PORT: "4000",
  MONGODB_URI: "mongodb+srv://user:password@example.mongodb.net/jamadar",
  CLIENT_ORIGIN: "https://jamadar-motors.vercel.app",
  PUBLIC_APP_URL: "https://jamadar-motors.vercel.app",
  JWT_ACCESS_SECRET: "production-access-secret-with-more-than-32-characters",
  JWT_REFRESH_SECRET: "production-refresh-secret-with-more-than-32-characters",
  COOKIE_SECURE: "true",
  COOKIE_SAME_SITE: "none",
  RESEND_API_KEY: "re_test_key",
  EMAIL_FROM: "Jamadar Motors <support@example.com>"
};

describe("production environment validation", () => {
  it("accepts Resend settings without SMTP configuration", () => {
    const result = envSchema.safeParse(productionConfig);

    expect(result.success).toBe(true);
    expect(result.data).not.toHaveProperty("SMTP_URL");
    expect(result.data).not.toHaveProperty("SMTP_FROM");
  });

  it("requires the Resend API key and sender in production", () => {
    const result = envSchema.safeParse({ ...productionConfig, RESEND_API_KEY: "", EMAIL_FROM: "" });

    expect(result.success).toBe(false);
    expect(result.error.issues.some((issue) => issue.message.includes("RESEND_API_KEY and EMAIL_FROM"))).toBe(true);
  });
});
