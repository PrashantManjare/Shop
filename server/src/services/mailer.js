import nodemailer from "nodemailer";
import { env } from "../config/env.js";

let transport;
export async function sendPasswordResetEmail({ to, name, url }) {
  if (!env.SMTP_URL || !env.SMTP_FROM) {
    if (env.NODE_ENV === "development") return { previewUrl: url };
    throw new Error("Password recovery email is not configured.");
  }
  transport ||= nodemailer.createTransport(env.SMTP_URL);
  return transport.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: "Reset your Jamadar Motors password",
    text: `Hello ${name},\n\nUse this one-time link to set a new password. It expires in 30 minutes.\n\n${url}\n\nIf you did not request this, you can ignore this message.`,
    html: `<p>Hello ${escapeHtml(name)},</p><p>Use this one-time link to set a new password. It expires in 30 minutes.</p><p><a href="${escapeHtml(url)}">Reset your password</a></p><p>If you did not request this, you can ignore this message.</p>`
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
