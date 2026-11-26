import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, t } from "@/db";

const COOKIE = "ll_session";
type UserType = "student" | "admin";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const TTL: Record<UserType, number> = { admin: 12 * 3600 * 1000, student: 30 * 24 * 3600 * 1000 };

async function destroy() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(t.sessions).where(eq(t.sessions.tokenHash, sha256(token)));
  jar.delete(COOKIE);
}

export async function startSession(userType: UserType, userId: string) {
  await destroy();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL[userType]);
  await db.insert(t.sessions).values({ tokenHash: sha256(token), userType, userId, expiresAt });
  await db.delete(t.sessions).where(lt(t.sessions.expiresAt, new Date()));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export const endSession = destroy;

export async function revokeUserSessions(userType: UserType, userId: string) {
  await db.delete(t.sessions).where(and(eq(t.sessions.userType, userType), eq(t.sessions.userId, userId)));
}

async function read(userType: UserType): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ userId: t.sessions.userId })
    .from(t.sessions)
    .where(and(eq(t.sessions.tokenHash, sha256(token)), eq(t.sessions.userType, userType), gt(t.sessions.expiresAt, new Date())));
  return row?.userId ?? null;
}

export async function currentStudent() {
  const id = await read("student");
  if (!id) return null;
  const [s] = await db.select().from(t.students).where(eq(t.students.id, id));
  if (!s || !s.active) return null;
  return s;
}

export async function currentAdmin() {
  const id = await read("admin");
  if (!id) return null;
  const [a] = await db.select().from(t.admins).where(eq(t.admins.id, Number(id)));
  return a ?? null;
}

export type Student = NonNullable<Awaited<ReturnType<typeof currentStudent>>>;

/** For student pages and actions. */
export async function requireStudent(opts: { allowPasswordChange?: boolean } = {}) {
  const s = await currentStudent();
  if (!s) redirect("/");
  if (s.mustChangePassword && !opts.allowPasswordChange) redirect("/change-password");
  return s;
}

/** For every admin page and admin server action. */
export async function requireAdmin(opts: { allowPasswordChange?: boolean } = {}) {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  if (a.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/change-password");
  return a;
}

/** Either a student or the admin may view protected content (page images). */
export async function viewer(): Promise<{ kind: "student"; student: Student } | { kind: "admin" } | null> {
  const s = await currentStudent();
  if (s) return { kind: "student", student: s };
  const a = await currentAdmin();
  if (a) return { kind: "admin" };
  return null;
}
