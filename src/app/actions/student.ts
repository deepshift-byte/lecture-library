"use server";

import { redirect } from "next/navigation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import type { AttemptItem } from "@/db/schema";
import { guarded, str, UserError } from "@/lib/action";
import { requireStudent } from "@/lib/session";
import { QUIZ_SIZE, shuffle } from "@/lib/util";

export async function startQuiz(fd: FormData) {
  const s = await requireStudent();
  const chapterId = Number(fd.get("chapterId"));
  const [ch] = await db
    .select({ id: t.chapters.id })
    .from(t.chapters)
    .where(and(eq(t.chapters.id, chapterId), isNull(t.chapters.deletedAt)));
  if (!ch) redirect("/learn/courses");
  const qs = await db
    .select({ id: t.questions.id, n: sql<number>`jsonb_array_length(${t.questions.options})` })
    .from(t.questions)
    .where(eq(t.questions.chapterId, chapterId));
  if (!qs.length) redirect(`/learn/chapters/${chapterId}`);
  const picked = shuffle(qs).slice(0, QUIZ_SIZE);
  const items: AttemptItem[] = picked.map((q) => ({ q: q.id, order: shuffle([...Array(q.n).keys()]), chosen: null }));
  const [a] = await db.insert(t.quizAttempts).values({ studentId: s.id, chapterId, items, total: items.length }).returning({ id: t.quizAttempts.id });
  redirect(`/learn/attempt/${a.id}`);
}

export async function submitQuiz(fd: FormData) {
  const s = await requireStudent();
  const id = str(fd, "attemptId");
  const [a] = await db
    .select()
    .from(t.quizAttempts)
    .where(and(eq(t.quizAttempts.id, id), eq(t.quizAttempts.studentId, s.id)));
  if (!a) redirect("/learn/quizzes");
  if (a.submittedAt) redirect(`/learn/attempt/${a.id}`);
  const qs = await db
    .select({ id: t.questions.id, answerIndex: t.questions.answerIndex })
    .from(t.questions)
    .where(sql`${t.questions.id} in ${a.items.map((i) => i.q)}`);
  const answer = new Map(qs.map((q) => [q.id, q.answerIndex]));
  let score = 0;
  const items = a.items.map((it, idx) => {
    const raw = fd.get(`q${idx}`);
    // the form submits the displayed position; map it back to the original option index
    const pos = raw === null ? null : Number(raw);
    const chosen = pos !== null && Number.isInteger(pos) && pos >= 0 && pos < it.order.length ? it.order[pos] : null;
    if (chosen !== null && chosen === answer.get(it.q)) score++;
    return { ...it, chosen };
  });
  await db.update(t.quizAttempts).set({ items, score, submittedAt: new Date() }).where(eq(t.quizAttempts.id, a.id));
  redirect(`/learn/attempt/${a.id}`);
}

export async function recordVideoView(videoId: number) {
  const s = await requireStudent();
  if (!Number.isInteger(videoId)) return;
  await db
    .insert(t.videoViews)
    .values({ studentId: s.id, videoId })
    .onConflictDoUpdate({
      target: [t.videoViews.studentId, t.videoViews.videoId],
      set: { views: sql`${t.videoViews.views} + 1`, lastWatchedAt: new Date() },
    })
    .catch(() => {});
}

export const updateProfile = guarded(async (fd) => {
  const s = await requireStudent();
  const fullName = str(fd, "fullName");
  const course = str(fd, "course");
  const program = str(fd, "program");
  const email = str(fd, "email").toLowerCase();
  const phone = str(fd, "phone");
  if (fullName.length < 3 || course.length < 2 || program.length < 2) throw new UserError("Name, course and program are required.");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new UserError("Enter a valid email address.");
  if (!/^\+?[0-9 ()-]{9,20}$/.test(phone)) throw new UserError("Enter a valid telephone number.");
  await db.update(t.students).set({ fullName, course, program, email, phone }).where(eq(t.students.id, s.id));
  return { ok: "Profile updated." };
});
