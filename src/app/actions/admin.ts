"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { guarded, int, optStr, str, UserError } from "@/lib/action";
import { hash, tempPassword } from "@/lib/password";
import { requireAdmin, revokeUserSessions } from "@/lib/session";
import { setSetting, DEFAULTS, type SettingKey } from "@/lib/settings";
import { youtubeId } from "@/lib/util";
import { notifyAll } from "@/lib/notify";
import { isListKind } from "@/lib/lists";

const now = () => new Date();
const done = (...paths: string[]) => {
  for (const p of paths) revalidatePath(p);
};

// ---------------- students ----------------
export const resetStudentPassword = guarded(async (fd) => {
  await requireAdmin();
  const id = str(fd, "studentId");
  const [s] = await db.select().from(t.students).where(eq(t.students.id, id));
  if (!s) throw new UserError("Student not found.");
  const temp = tempPassword();
  await db.update(t.students).set({ passwordHash: await hash(temp), mustChangePassword: true }).where(eq(t.students.id, id));
  await revokeUserSessions("student", id);
  await db
    .update(t.passwordResetRequests)
    .set({ status: "resolved", resolvedAt: now() })
    .where(and(eq(t.passwordResetRequests.regNo, s.regNo), eq(t.passwordResetRequests.status, "pending")));
  // no revalidate here: the page must keep showing the temporary password until the admin moves on
  return { ok: `Temporary password for ${s.regNo}: ${temp} — give it to the student. They must choose a new password when they sign in.`, data: temp };
});

export const rejectResetRequest = guarded(async (fd) => {
  await requireAdmin();
  await db.update(t.passwordResetRequests).set({ status: "rejected", resolvedAt: now() }).where(eq(t.passwordResetRequests.id, Number(fd.get("id"))));
  done("/admin/requests", "/admin");
  return { ok: "Request dismissed." };
});

export const setStudentActive = guarded(async (fd) => {
  await requireAdmin();
  const id = str(fd, "studentId");
  const active = str(fd, "active") === "1";
  await db.update(t.students).set({ active }).where(eq(t.students.id, id));
  if (!active) await revokeUserSessions("student", id);
  done(`/admin/students/${id}`, "/admin/students");
  return { ok: active ? "Account enabled." : "Account disabled. The student can no longer sign in." };
});

export const deleteStudent = guarded(async (fd) => {
  await requireAdmin();
  const id = str(fd, "studentId");
  await revokeUserSessions("student", id);
  await db.delete(t.students).where(eq(t.students.id, id));
  redirect("/admin/students");
});

export const adminEditStudent = guarded(async (fd) => {
  await requireAdmin();
  const id = str(fd, "studentId");
  const vals = { fullName: str(fd, "fullName"), course: str(fd, "course"), program: str(fd, "program"), email: str(fd, "email").toLowerCase(), phone: str(fd, "phone") };
  if (Object.values(vals).some((v) => !v)) throw new UserError("All fields are required.");
  await db.update(t.students).set(vals).where(eq(t.students.id, id));
  done(`/admin/students/${id}`);
  return { ok: "Student details saved." };
});

// ---------------- courses & chapters ----------------
export const saveCourse = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  const vals = { code: str(fd, "code").toUpperCase(), name: str(fd, "name"), description: optStr(fd, "description"), sortOrder: int(fd, "sortOrder") ?? 0 };
  if (!vals.code || !vals.name) throw new UserError("Course code and name are required.");
  if (id) await db.update(t.courses).set(vals).where(eq(t.courses.id, id));
  else {
    const [c] = await db.insert(t.courses).values(vals).returning({ id: t.courses.id });
    redirect(`/admin/courses/${c.id}`);
  }
  done("/admin/courses", `/admin/courses/${id}`);
  return { ok: "Course saved." };
});

export const saveChapter = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  const courseId = int(fd, "courseId");
  const vals = {
    number: int(fd, "number") ?? 0,
    title: str(fd, "title"),
    summary: optStr(fd, "summary"),
    notesFromPage: int(fd, "notesFromPage"),
    notesToPage: int(fd, "notesToPage"),
  };
  if (!vals.title || vals.number < 1) throw new UserError("Chapter number and title are required.");
  if (id) await db.update(t.chapters).set(vals).where(eq(t.chapters.id, id));
  else {
    if (!courseId) throw new UserError("Missing course.");
    await db.insert(t.chapters).values({ ...vals, courseId });
  }
  done(`/admin/courses/${courseId}`, `/admin/chapters/${id}`);
  return { ok: "Chapter saved." };
});

// ---------------- generic trash / restore ----------------
const TABLES = { course: t.courses, chapter: t.chapters, video: t.videos, document: t.documents } as const;
type Kind = keyof typeof TABLES;

export const trashItem = guarded(async (fd) => {
  await requireAdmin();
  const kind = str(fd, "kind") as Kind;
  const table = TABLES[kind];
  if (!table) throw new UserError("Unknown item.");
  await db.update(table).set({ deletedAt: now() }).where(eq(table.id, Number(fd.get("id"))));
  const back = str(fd, "back");
  done("/admin/trash");
  if (back) redirect(back);
  return { ok: "Moved to Trash. You can restore it from Trash." };
});

export const restoreItem = guarded(async (fd) => {
  await requireAdmin();
  const kind = str(fd, "kind") as Kind;
  const table = TABLES[kind];
  if (!table) throw new UserError("Unknown item.");
  await db.update(table).set({ deletedAt: null }).where(eq(table.id, Number(fd.get("id"))));
  done("/admin/trash");
  return { ok: "Restored." };
});

export const purgeItem = guarded(async (fd) => {
  await requireAdmin();
  const kind = str(fd, "kind") as Kind;
  const table = TABLES[kind];
  if (!table) throw new UserError("Unknown item.");
  await db.delete(table).where(and(eq(table.id, Number(fd.get("id"))), isNotNull(table.deletedAt)));
  done("/admin/trash");
  return { ok: "Deleted permanently." };
});

// ---------------- videos ----------------
export const saveVideo = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  const yt = youtubeId(str(fd, "youtube"));
  if (!yt) throw new UserError("Paste a valid YouTube link (e.g. https://youtu.be/…).");
  const chapterId = int(fd, "chapterId");
  let courseId = int(fd, "courseId");
  if (chapterId) {
    const [ch] = await db.select({ courseId: t.chapters.courseId }).from(t.chapters).where(eq(t.chapters.id, chapterId));
    courseId = ch?.courseId ?? courseId;
  }
  const downloadUrl = optStr(fd, "downloadUrl");
  if (downloadUrl && !/^https:\/\//i.test(downloadUrl)) throw new UserError("The download link must start with https://");
  const vals = {
    title: str(fd, "title"),
    description: optStr(fd, "description"),
    youtubeId: yt,
    category: str(fd, "category") || "General",
    courseId,
    chapterId,
    downloadUrl,
    sortOrder: int(fd, "sortOrder") ?? 0,
  };
  if (!vals.title) throw new UserError("Give the video a title.");
  if (id) await db.update(t.videos).set(vals).where(eq(t.videos.id, id));
  else {
    const [v] = await db.insert(t.videos).values(vals).returning({ id: t.videos.id });
    await notifyAll("content", `New video: ${vals.title}`, vals.description, `/learn/videos/${v.id}`);
  }
  done("/admin/videos", "/learn/videos");
  if (!id) redirect("/admin/videos");
  return { ok: "Video saved." };
});

// ---------------- documents (books / notes) ----------------
const docSchema = z.object({
  kind: z.enum(["notes", "book"]),
  title: z.string().trim().min(1).max(300),
  author: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  chapterId: z.number().int().optional().nullable(),
  courseId: z.number().int().optional().nullable(),
  replaceId: z.number().int().optional().nullable(),
});

/** Called from the browser uploader before it sends the page images. */
export async function createDocument(input: z.input<typeof docSchema>): Promise<{ id: number }> {
  await requireAdmin();
  const v = docSchema.parse(input);
  let courseId = v.courseId ?? null;
  if (v.chapterId) {
    const [ch] = await db.select({ courseId: t.chapters.courseId }).from(t.chapters).where(eq(t.chapters.id, v.chapterId));
    courseId = ch?.courseId ?? courseId;
  }
  const [d] = await db
    .insert(t.documents)
    .values({ kind: v.kind, title: v.title, author: v.author || null, description: v.description || null, category: v.category || null, chapterId: v.chapterId ?? null, courseId })
    .returning({ id: t.documents.id });
  return { id: d.id };
}

/** Marks an upload complete. For chapter notes, older notes of that chapter go to Trash. */
export async function finalizeDocument(id: number, pageCount: number) {
  await requireAdmin();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.documentPages).where(eq(t.documentPages.documentId, id));
  if (n < pageCount) throw new Error(`Only ${n} of ${pageCount} pages arrived.`);
  const [d] = await db.update(t.documents).set({ pageCount, ready: true }).where(eq(t.documents.id, id)).returning();
  if (d?.kind === "notes" && d.chapterId) {
    await db
      .update(t.documents)
      .set({ deletedAt: now() })
      .where(and(eq(t.documents.chapterId, d.chapterId), eq(t.documents.kind, "notes"), isNull(t.documents.deletedAt), sql`${t.documents.id} <> ${id}`));
  }
  if (d) {
    const label = d.kind === "notes" ? `New notes: ${d.title}` : `New in the library: ${d.title}`;
    await notifyAll("content", label, d.description, d.kind === "notes" && d.chapterId ? `/learn/chapters/${d.chapterId}` : "/learn/library");
  }
  done("/admin/library", "/learn/library");
  return { ok: true };
}

export async function abandonDocument(id: number) {
  await requireAdmin();
  await db.delete(t.documents).where(and(eq(t.documents.id, id), eq(t.documents.ready, false)));
}

export const saveDocumentMeta = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  if (!id) throw new UserError("Missing document.");
  const title = str(fd, "title");
  if (!title) throw new UserError("Title is required.");
  await db
    .update(t.documents)
    .set({ title, author: optStr(fd, "author"), description: optStr(fd, "description"), category: optStr(fd, "category") })
    .where(eq(t.documents.id, id));
  done("/admin/library", `/admin/library/${id}`);
  return { ok: "Saved." };
});

// ---------------- questions ----------------
const qSchema = z.object({
  text: z.string().trim().min(3),
  options: z.array(z.string().trim().min(1)).min(2).max(6),
  answerIndex: z.number().int().min(0),
  explanation: z.string().trim().optional().nullable(),
});

export const saveQuestion = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  const chapterId = int(fd, "chapterId");
  const options = [0, 1, 2, 3, 4, 5].map((i) => str(fd, `opt${i}`)).filter(Boolean);
  const answer = str(fd, "answer");
  const answerIndex = "ABCDEF".indexOf(answer.toUpperCase());
  const v = qSchema.safeParse({ text: str(fd, "text"), options, answerIndex, explanation: optStr(fd, "explanation") });
  if (!v.success || answerIndex >= options.length || answerIndex < 0) throw new UserError("Enter the question, at least two options, and pick which option is correct.");
  if (id) await db.update(t.questions).set(v.data).where(eq(t.questions.id, id));
  else {
    if (!chapterId) throw new UserError("Missing chapter.");
    await db.insert(t.questions).values({ ...v.data, chapterId });
  }
  done(`/admin/chapters/${chapterId}`);
  return { ok: id ? "Question updated." : "Question added." };
});

export const deleteQuestion = guarded(async (fd) => {
  await requireAdmin();
  await db.delete(t.questions).where(eq(t.questions.id, Number(fd.get("id"))));
  done(`/admin/chapters/${str(fd, "chapterId")}`);
  return { ok: "Question deleted." };
});

export const importQuestions = guarded(async (fd) => {
  await requireAdmin();
  const chapterId = int(fd, "chapterId");
  if (!chapterId) throw new UserError("Missing chapter.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(str(fd, "json"));
  } catch {
    throw new UserError("That is not valid JSON.");
  }
  const list = z.array(qSchema).safeParse(parsed);
  if (!list.success) throw new UserError("Each item needs: text, options (list), answerIndex (0-based), explanation (optional).");
  const bad = list.data.findIndex((q) => q.answerIndex >= q.options.length);
  if (bad >= 0) throw new UserError(`Question ${bad + 1}: answerIndex is out of range.`);
  if (str(fd, "replace") === "1") await db.delete(t.questions).where(eq(t.questions.chapterId, chapterId));
  if (list.data.length) await db.insert(t.questions).values(list.data.map((q) => ({ ...q, chapterId })));
  done(`/admin/chapters/${chapterId}`);
  return { ok: `Imported ${list.data.length} questions.` };
});

// ---------------- settings ----------------
export const saveProfileSettings = guarded(async (fd) => {
  await requireAdmin();
  for (const k of Object.keys(DEFAULTS) as SettingKey[]) {
    const v = str(fd, k);
    if (v) await setSetting(k, v.slice(0, 3000));
  }
  const photo = fd.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) throw new UserError("The photo must be JPG, PNG or WebP.");
    if (photo.size > 1_500_000) throw new UserError("The photo must be smaller than 1.5 MB.");
    const b64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
    await setSetting("lecturer_photo", `data:${photo.type};base64,${b64}`);
  }
  done("/", "/admin/settings");
  return { ok: "Login page updated." };
});

export const resetPhoto = guarded(async () => {
  await requireAdmin();
  await db.delete(t.settings).where(eq(t.settings.key, "lecturer_photo"));
  done("/", "/admin/settings");
  return { ok: "Photo reset to the original." };
});

export const allowSelfResets = guarded(async (fd) => {
  await requireAdmin();
  const id = str(fd, "studentId");
  await db.update(t.students).set({ selfResets: 0 }).where(eq(t.students.id, id));
  done(`/admin/students/${id}`);
  return { ok: "The student can reset their own password 3 more times." };
});

// ---------------- option lists (Settings → Lists) ----------------
const usageColumn = (kind: string) =>
  kind === "video_category" ? { table: t.videos, col: t.videos.category } : kind === "book_category" ? { table: t.documents, col: t.documents.category } : { table: t.students, col: t.students.program };

function listKind(fd: FormData) {
  const kind = str(fd, "kind");
  if (!isListKind(kind)) throw new UserError("Unknown list.");
  return kind;
}

export const addListItem = guarded(async (fd) => {
  await requireAdmin();
  const kind = listKind(fd);
  const label = str(fd, "label").replace(/\s+/g, " ");
  if (!label || label.length > 100) throw new UserError("Enter a name of up to 100 characters.");
  const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${t.listItems.sortOrder}), 0)::int` }).from(t.listItems).where(eq(t.listItems.kind, kind));
  await db.insert(t.listItems).values({ kind, label, sortOrder: max + 1 });
  done("/admin/settings");
  return { ok: `Added “${label}”.` };
});

/** Renames an item and every video, book or student that uses the old name. */
export const renameListItem = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  const label = str(fd, "label").replace(/\s+/g, " ");
  const sortOrder = int(fd, "sortOrder");
  if (!id || !label || label.length > 100) throw new UserError("Enter a name of up to 100 characters.");
  const [item] = await db.select().from(t.listItems).where(eq(t.listItems.id, id));
  if (!item) throw new UserError("That item no longer exists.");
  const [twin] = await db
    .select({ id: t.listItems.id })
    .from(t.listItems)
    .where(and(eq(t.listItems.kind, item.kind), eq(t.listItems.label, label), sql`${t.listItems.id} <> ${id}`));
  // Renaming onto an existing name merges the two (e.g. "Bit" into "BIT").
  if (twin) await db.delete(t.listItems).where(eq(t.listItems.id, id));
  else await db.update(t.listItems).set({ label, sortOrder: sortOrder ?? item.sortOrder }).where(eq(t.listItems.id, id));
  if (label !== item.label) {
    const u = usageColumn(item.kind);
    await db.update(u.table).set({ [item.kind === "program" ? "program" : "category"]: label }).where(eq(u.col, item.label));
  }
  done("/admin/settings", "/admin/videos", "/admin/library", "/learn/videos", "/learn/library");
  return { ok: "Saved." };
});

/** Removes an item from the list. Things already using it keep their value. */
export const removeListItem = guarded(async (fd) => {
  await requireAdmin();
  const id = int(fd, "id");
  if (!id) throw new UserError("Missing item.");
  await db.delete(t.listItems).where(eq(t.listItems.id, id));
  done("/admin/settings");
  return { ok: "Removed." };
});
