import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendEmail } = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("resend", () => ({ Resend: vi.fn(function ResendMock() { return { emails: { send: sendEmail } }; }) }));
vi.mock("../src/config/env.js", () => ({
  env: {
    NODE_ENV: "test",
    RESEND_API_KEY: "re_test_key",
    EMAIL_FROM: "Jamadar Motors <support@example.com>"
  }
}));

import { Resend } from "resend";
import { env } from "../src/config/env.js";
import { sendLoginOtpEmail, sendPasswordResetEmail } from "../src/services/mailer.js";

describe("password reset email delivery", () => {
  beforeEach(() => {
    sendEmail.mockReset().mockResolvedValue({ data: { id: "email_123" }, error: null });
    vi.mocked(Resend).mockClear();
    env.NODE_ENV = "test";
    env.RESEND_API_KEY = "re_test_key";
    env.EMAIL_FROM = "Jamadar Motors <support@example.com>";
  });

  it("sends the existing reset content through the Resend API", async () => {
    const result = await sendPasswordResetEmail({
      to: "customer@example.com",
      name: "Asha <Patil>",
      url: "https://shop.example.com/reset-password?token=secret&step=1"
    });

    expect(Resend).toHaveBeenCalledWith("re_test_key");
    expect(sendEmail).toHaveBeenCalledWith({
      from: "Jamadar Motors <support@example.com>",
      to: "customer@example.com",
      subject: "Reset your Jamadar Motors password",
      text: expect.stringContaining("https://shop.example.com/reset-password?token=secret&step=1"),
      html: expect.stringContaining("Hello Asha &lt;Patil&gt;")
    });
    expect(sendEmail.mock.calls[0][0].html).toContain("token=secret&amp;step=1");
    expect(result).toEqual({ id: "email_123" });
  });

  it("reports Resend API delivery errors to the caller", async () => {
    sendEmail.mockResolvedValue({ data: null, error: { message: "Sender is not verified" } });

    await expect(sendPasswordResetEmail({ to: "customer@example.com", name: "Asha", url: "https://shop.example.com/reset" }))
      .rejects.toThrow("Sender is not verified");
  });

  it("sends the sign-in verification code through Resend", async () => {
    await sendLoginOtpEmail({ to: "admin@example.com", name: "Shop Admin", code: "482619" });

    expect(sendEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: "admin@example.com",
      subject: "Your Jamadar Motors sign-in code",
      text: expect.stringContaining("482619"),
      html: expect.stringContaining("482619")
    }));
  });

  it("keeps the local reset link preview when mail is not configured in development", async () => {
    env.NODE_ENV = "development";
    env.RESEND_API_KEY = "";
    env.EMAIL_FROM = "";

    await expect(sendPasswordResetEmail({ to: "customer@example.com", name: "Asha", url: "http://localhost:5173/reset?token=test" }))
      .resolves.toEqual({ previewUrl: "http://localhost:5173/reset?token=test" });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
