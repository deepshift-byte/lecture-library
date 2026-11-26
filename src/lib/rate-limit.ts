import "server-only";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

/** Returns minutes remaining if locked, otherwise 0. */
export async function lockedFor(key: string): Promise<number> {
  const [row] = await db.select().from(t.loginAttempts).where(eq(t.loginAttempts.key, key));
  if (!row?.lockedUntil) return 0;
  const ms = row.lockedUntil.getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 60000) : 0;
}

export async function recordFailure(key: string) {
  const [row] = await db.select().from(t.loginAttempts).where(eq(t.loginAttempts.key, key));
  // failures reset to 0 when a lock is applied, so the counter restarts after the lock expires
  const failures = (row?.failures ?? 0) + 1;
  const lockedUntil = failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60000) : null;
  await db
    .insert(t.loginAttempts)
    .values({ key, failures: failures >= MAX_FAILURES ? 0 : failures, lockedUntil, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: t.loginAttempts.key,
      set: { failures: failures >= MAX_FAILURES ? 0 : failures, lockedUntil, updatedAt: new Date() },
    });
}

export async function clearFailures(key: string) {
  await db.delete(t.loginAttempts).where(eq(t.loginAttempts.key, key));
}
