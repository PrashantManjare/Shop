import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "../src/config/env.js";
import { User } from "../src/models/index.js";

const name = String(process.env.ADMIN_NAME || "").trim();
const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || "");

if (!name || !email || password.length < 12) {
  throw new Error("Set ADMIN_NAME, ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters for this command.");
}

try {
  await mongoose.connect(env.MONGODB_URI);
  const existing = await User.findOne({ email }).select("role isActive").lean();
  if (existing) {
    if (existing.role !== "ADMIN") throw new Error("That email already belongs to a non-Admin account. No role was changed.");
    if (!existing.isActive) throw new Error("That Admin account is disabled. No account was changed.");
    console.log("An active Admin account already exists for this email. No changes were made.");
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({ name, email, passwordHash, role: "ADMIN", emailVerified: true });
    console.log("Initial Admin account created.");
  }
} finally {
  await mongoose.disconnect();
}
