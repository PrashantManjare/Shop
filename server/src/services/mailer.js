import { Resend } from "resend";
import { env } from "../config/env.js";

let resend;

export async function sendPasswordResetEmail({ to, name, url }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    if (env.NODE_ENV === "development") return { previewUrl: url };
    throw new Error("Password recovery email is not configured.");
  }

  resend ||= new Resend(env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: "Reset your Jamadar Motors password",
    text: `Hello ${name},\n\nUse this one-time link to set a new password. It expires in 30 minutes.\n\n${url}\n\nIf you did not request this, you can ignore this message.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>Use this one-time link to set a new password. It expires in 30 minutes.</p><p><a href="${escapeHtml(url)}">Reset your password</a></p><p>If you did not request this, you can ignore this message.</p>`
  });

  if (error) throw new Error(`Password recovery email failed: ${error.message || "Resend API error."}`);
  return data;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
