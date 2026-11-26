"use server";

import { revalidatePath } from "next/cache";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { guarded, int, str, UserError } from "@/lib/action";
import { requireAdmin, requireStudent } from "@/lib/session";
import { notifyAll, notifyStudent, preview } from "@/lib/notify";

const MAX = 2000;

function body(fd: FormData) {
  const b = str(fd, "body");
  if (!b) throw new UserError("Write a message first.");
  if (b.length > MAX) throw new UserError(`Keep messages under ${MAX} characters.`);
  return b;
}

// ---------- messages ----------
export const sendStudentMessage = guarded(async (fd) => {
  const s = await requireStudent();
  const text = body(fd);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.messages)
    .where(and(eq(t.messages.studentId, s.id), eq(t.messages.fromAdmin, false), gt(t.messages.createdAt, new Date(Date.now() - 10 * 60_000))));
  if (n >= 20) throw new UserError("You have sent a lot of messages in a short time. Please wait a few minutes.");
  await db.insert(t.messages).values({ studentId: s.id, fromAdmin: false, body: text });
  revalidatePath("/learn/messages");
  revalidatePath("/admin/messages");
  return { ok: "Sent." };
});

export const sendAdminMessage = guarded(async (fd) => {
  await requireAdmin();
  const studentId = str(fd, "studentId");
  const [s] = await db.select({ id: t.students.id }).from(t.students).where(eq(t.students.id, studentId));
  if (!s) throw new UserError("That student no longer exists.");
  const text = body(fd);
  await db.insert(t.messages).values({ studentId, fromAdmin: true, body: text });
  await notifyStudent(studentId, "message", "New message from your lecturer", preview(text), "/learn/messages");
  revalidatePath(`/admin/messages/${studentId}`);
  revalidatePath("/admin/messages");
  return { ok: "Sent." };
});

// ---------- announcements ----------
export const postAnnouncement = guarded(async (fd) => {
  await requireAdmin();
  const title = str(fd, "title");
  const text = str(fd, "body");
  if (!title) throw new UserError("Give the announcement a title.");
  if (title.length > 200) throw new UserError("Keep the title under 200 characters.");
  if (!text) throw new UserError("Write the announcement.");
  if (text.length > 5000) throw new UserError("Keep announcements under 5000 characters.");
  const pinned = fd.get("pinned") === "on";
  await db.insert(t.announcements).values({ title, body: text, pinned });
  if (fd.get("notify") !== "off") await notifyAll("announcement", title, preview(text), "/learn/announcements");
  revalidatePath("/admin/announcements");
  revalidatePath("/learn", "layout");
  return { ok: "Announcement posted. Students have been notified." };
});

export const togglePinAnnouncement = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  if (!id) return;
  await db.update(t.announcements).set({ pinned: sql`not ${t.announcements.pinned}` }).where(eq(t.announcements.id, id));
  revalidatePath("/admin/announcements");
  revalidatePath("/learn", "layout");
  return { ok: "Updated." };
});

export const deleteAnnouncement = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  if (!id) return;
  await db.delete(t.announcements).where(eq(t.announcements.id, id));
  revalidatePath("/admin/announcements");
  revalidatePath("/learn", "layout");
  return { ok: "Announcement deleted." };
});

// ---------- notifications ----------
export async function markAllNotificationsRead() {
  const s = await requireStudent();
  await db
    .update(t.notifications)
    .set({ readAt: new Date() })
    .where(and(eq(t.notifications.studentId, s.id), isNull(t.notifications.readAt)));
  revalidatePath("/learn", "layout");
}
