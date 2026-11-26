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

/** Easy to read out over the phone: e.g. "kite-4821". */
export function tempPassword() {
  const words = ["lamp", "kite", "river", "stone", "mango", "cloud", "drum", "sun", "leaf", "book", "lion", "star"];
  return `${words[randomInt(words.length)]}-${randomInt(1000, 10000)}`;
}
