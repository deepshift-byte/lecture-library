"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { guarded, str, UserError } from "@/lib/action";
import { checkNewPassword, hash, MAX_SELF_RESETS, normalizeCode, recoveryCode, verify } from "@/lib/password";
import { clearFailures, lockedFor, recordFailure } from "@/lib/rate-limit";
import { endSession, requireAdmin, requireStudent, revokeUserSessions, startSession } from "@/lib/session";
import { normalizeReg } from "@/lib/util";

const signupSchema = z.object({
  regNo: z.string().min(3, "Enter your registration number.").max(40),
  fullName: z.string().min(3, "Enter your full name.").max(120),
  course: z.string().min(2, "Enter your course.").max(120),
  program: z.string().min(2, "Enter your program.").max(120),
  email: z.email("Enter a valid email address.").max(160),
  phone: z
    .string()
    .regex(/^\+?[0-9 ()-]{9,20}$/, "Enter a valid telephone number.")
    .max(20),
});

export const signup = guarded(async (fd) => {
  const raw = Object.fromEntries(["regNo", "fullName", "course", "program", "email", "phone"].map((k) => [k, str(fd, k)]));
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Please correct the highlighted fields.", fieldErrors };
  }
  const password = str(fd, "password");
  checkNewPassword(password, str(fd, "confirm"));
  const v = parsed.data;
  const regNo = normalizeReg(v.regNo);
  const [exists] = await db.select({ id: t.students.id }).from(t.students).where(eq(t.students.regNo, regNo));
  if (exists) throw new UserError("An account with this registration number already exists. Sign in instead, or use “Forgot password”.");
  const [s] = await db
    .insert(t.students)
    .values({ ...v, regNo, email: v.email.toLowerCase(), passwordHash: await hash(password), lastLoginAt: new Date() })
    .returning({ id: t.students.id });
  await startSession("student", s.id);
  redirect("/learn");
});

export const studentLogin = guarded(async (fd) => {
  const regNo = normalizeReg(str(fd, "regNo"));
  const password = str(fd, "password");
  if (!regNo || !password) throw new UserError("Enter your registration number and password.");
  const key = `student:${regNo}`;
  const mins = await lockedFor(key);
  if (mins) throw new UserError(`Too many failed attempts. Try again in ${mins} minute(s).`);
  const [s] = await db.select().from(t.students).where(eq(t.students.regNo, regNo));
  if (!s || !(await verify(password, s.passwordHash))) {
    await recordFailure(key);
    throw new UserError("Registration number or password is incorrect.");
  }
  if (!s.active) throw new UserError("Your account has been disabled. Contact the administrator.");
  await clearFailures(key);
  await db.update(t.students).set({ lastLoginAt: new Date() }).where(eq(t.students.id, s.id));
  await startSession("student", s.id);
  redirect(s.mustChangePassword ? "/change-password" : "/learn");
});

export const forgotPassword = guarded(async (fd) => {
  const regNo = normalizeReg(str(fd, "regNo"));
  const contact = str(fd, "contact");
  const note = str(fd, "note").slice(0, 500) || null;
  if (!regNo || contact.length < 5) throw new UserError("Enter your registration number and the phone number or email we can reach you on.");
  const [s] = await db.select({ id: t.students.id }).from(t.students).where(eq(t.students.regNo, regNo));
  // Do not reveal whether the account exists; avoid duplicate pending requests.
  const [pending] = await db
    .select({ id: t.passwordResetRequests.id })
    .from(t.passwordResetRequests)
    .where(and(eq(t.passwordResetRequests.regNo, regNo), eq(t.passwordResetRequests.status, "pending")));
  if (!pending) {
    await db.insert(t.passwordResetRequests).values({ regNo, contact: contact.slice(0, 160), note, studentId: s?.id ?? null });
  }
  return { ok: "Your request has been sent. The administrator will contact you with a temporary password." };
});

/** Student, signed in: create a new recovery code. The plain code is returned once and only its hash is stored. */
export const createRecoveryCode = guarded(async () => {
  const s = await requireStudent();
  if (s.selfResets >= MAX_SELF_RESETS)
    throw new UserError(`You have already reset your password yourself ${MAX_SELF_RESETS} times. If you forget it again, use “Forgot password” to ask the administrator.`);
  const code = recoveryCode();
  await db.update(t.students).set({ recoveryCodeHash: await hash(code), recoveryCodeCreatedAt: new Date() }).where(eq(t.students.id, s.id));
  return { ok: "Your new recovery code is ready. Any older code no longer works.", data: code };
});

/** Forgot password: registration number + recovery code → new password. The code works once. */
export const resetWithRecoveryCode = guarded(async (fd) => {
  const regNo = normalizeReg(str(fd, "regNo"));
  const code = normalizeCode(str(fd, "code"));
  if (!regNo || code.length < 14) throw new UserError("Enter your registration number and your recovery code.");
  const password = str(fd, "password");
  checkNewPassword(password, str(fd, "confirm"));
  const key = `recover:${regNo}`;
  const mins = await lockedFor(key);
  if (mins) throw new UserError(`Too many wrong codes. Try again in ${mins} minute(s).`);
  const [s] = await db.select().from(t.students).where(eq(t.students.regNo, regNo));
  if (!s?.recoveryCodeHash || !(await verify(code, s.recoveryCodeHash))) {
    await recordFailure(key);
    throw new UserError("That registration number and recovery code do not match.");
  }
  if (!s.active) throw new UserError("Your account has been disabled. Contact the administrator.");
  await clearFailures(key);
  if (s.selfResets >= MAX_SELF_RESETS) {
    // Limit reached: hand over to the administrator instead of resetting.
    const [pending] = await db
      .select({ id: t.passwordResetRequests.id })
      .from(t.passwordResetRequests)
      .where(and(eq(t.passwordResetRequests.regNo, regNo), eq(t.passwordResetRequests.status, "pending")));
    if (!pending)
      await db.insert(t.passwordResetRequests).values({
        regNo,
        studentId: s.id,
        contact: `${s.phone} · ${s.email}`.slice(0, 160),
        note: `Used all ${MAX_SELF_RESETS} self-service resets. Sent automatically from the recovery-code form.`,
      });
    await db.update(t.students).set({ recoveryCodeHash: null, recoveryCodeCreatedAt: null }).where(eq(t.students.id, s.id));
    return {
      error: `You have used all ${MAX_SELF_RESETS} self-service resets, so your password was not changed. A reset request has been sent to the administrator, who will contact you on ${s.phone} with a temporary password.`,
    };
  }
  await clearFailures(`student:${regNo}`);
  await db
    .update(t.students)
    .set({ passwordHash: await hash(password), mustChangePassword: false, recoveryCodeHash: null, recoveryCodeCreatedAt: null, selfResets: s.selfResets + 1, lastLoginAt: new Date() })
    .where(eq(t.students.id, s.id));
  await revokeUserSessions("student", s.id);
  await startSession("student", s.id);
  redirect(`/learn/profile?recovered=${s.selfResets + 1}`);
});

export const logout = async () => {
  await endSession();
  redirect("/");
};

export const studentChangePassword = guarded(async (fd) => {
  const s = await requireStudent({ allowPasswordChange: true });
  if (!s.mustChangePassword && !(await verify(str(fd, "current"), s.passwordHash))) throw new UserError("Your current password is incorrect.");
  const p = str(fd, "password");
  checkNewPassword(p, str(fd, "confirm"));
  await db.update(t.students).set({ passwordHash: await hash(p), mustChangePassword: false }).where(eq(t.students.id, s.id));
  await revokeUserSessions("student", s.id);
  await startSession("student", s.id);
  if (s.mustChangePassword) redirect("/learn");
  return { ok: "Password changed." };
});

export const adminLogin = guarded(async (fd) => {
  const username = str(fd, "username").toLowerCase();
  const password = str(fd, "password");
  const key = `admin:${username}`;
  const mins = await lockedFor(key);
  if (mins) throw new UserError(`Too many failed attempts. Try again in ${mins} minute(s).`);
  const [a] = await db.select().from(t.admins).where(eq(t.admins.username, username));
  if (!a || !(await verify(password, a.passwordHash))) {
    await recordFailure(key);
    throw new UserError("Username or password is incorrect.");
  }
  await clearFailures(key);
  await startSession("admin", String(a.id));
  redirect(a.mustChangePassword ? "/admin/change-password" : "/admin");
});

export const adminChangePassword = guarded(async (fd) => {
  const a = await requireAdmin({ allowPasswordChange: true });
  if (!(await verify(str(fd, "current"), a.passwordHash))) throw new UserError("Your current password is incorrect.");
  const p = str(fd, "password");
  if (p.length < 8) throw new UserError("The admin password must be at least 8 characters.");
  checkNewPassword(p, str(fd, "confirm"));
  const username = str(fd, "username").toLowerCase() || a.username;
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new UserError("Username: 3–40 letters, digits, dots, dashes or underscores.");
  await db.update(t.admins).set({ passwordHash: await hash(p), username, mustChangePassword: false }).where(eq(t.admins.id, a.id));
  await revokeUserSessions("admin", String(a.id));
  await startSession("admin", String(a.id));
  if (a.mustChangePassword) redirect("/admin");
  return { ok: "Admin password changed." };
});
