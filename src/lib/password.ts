import "server-only";
import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { UserError } from "./action";

export const hash = (p: string) => bcrypt.hash(p, 10);
export const verify = (p: string, h: string) => bcrypt.compare(p, h);

export function checkNewPassword(p: string, confirm?: string) {
  if (p.length < 6) throw new UserError("The password must be at least 6 characters.");
  if (p.length > 128) throw new UserError("The password is too long.");
  if (confirm !== undefined && p !== confirm) throw new UserError("The two passwords do not match.");
}

/** Students may reset their own password this many times; after that the administrator does it. */
export const MAX_SELF_RESETS = 3;

/** A one-time recovery code such as "K7QM-3XPD-9RWT" (no look-alike characters, about 60 bits). */
export function recoveryCode() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const parts = Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => a[randomInt(a.length)]).join(""));
  return parts.join("-");
}
export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(.{4})(?=.)/g, "$1-");

/** Easy to read out over the phone: e.g. "kite-4821". */
export function tempPassword() {
  const words = ["lamp", "kite", "river", "stone", "mango", "cloud", "drum", "sun", "leaf", "book", "lion", "star"];
  return `${words[randomInt(words.length)]}-${randomInt(1000, 10000)}`;
}

/** A 6-digit code emailed to a student to reset their password, e.g. "048213". */
export const emailCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
/** How long an emailed reset code stays valid. */
export const EMAIL_CODE_MINUTES = 15;
