import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";

export const liveCourses = () =>
  db.select().from(t.courses).where(isNull(t.courses.deletedAt)).orderBy(asc(t.courses.sortOrder), asc(t.courses.code));

export async function courseChapters(courseId: number, studentId?: string) {
  const chapters = await db
    .select({
      id: t.chapters.id,
      number: t.chapters.number,
      title: t.chapters.title,
      summary: t.chapters.summary,
      questions: sql<number>`(select count(*)::int from ${t.questions} q where q.chapter_id = "chapters"."id")`,
      videos: sql<number>`(select count(*)::int from ${t.videos} v where v.chapter_id = "chapters"."id" and v.deleted_at is null)`,
      notesId: sql<number | null>`(select d.id from ${t.documents} d where d.chapter_id = "chapters"."id" and d.kind = 'notes' and d.deleted_at is null and d.ready order by d.id limit 1)`,
      best: studentId
        ? sql<number | null>`(select max(a.score * 100 / nullif(a.total,0))::int from ${t.quizAttempts} a where a.chapter_id = "chapters"."id" and a.student_id = ${studentId} and a.submitted_at is not null)`
        : sql<number | null>`null`,
    })
    .from(t.chapters)
    .where(and(eq(t.chapters.courseId, courseId), isNull(t.chapters.deletedAt)))
    .orderBy(asc(t.chapters.number));
  return chapters;
}

export async function chapterWithCourse(chapterId: number) {
  const [row] = await db
    .select({ chapter: t.chapters, course: t.courses })
    .from(t.chapters)
    .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
    .where(and(eq(t.chapters.id, chapterId), isNull(t.chapters.deletedAt), isNull(t.courses.deletedAt)));
  return row ?? null;
}

export const liveVideos = () =>
  db
    .select({ video: t.videos, courseCode: t.courses.code, chapterNumber: t.chapters.number })
    .from(t.videos)
    .leftJoin(t.courses, eq(t.courses.id, t.videos.courseId))
    .leftJoin(t.chapters, eq(t.chapters.id, t.videos.chapterId))
    .where(isNull(t.videos.deletedAt))
    .orderBy(asc(t.videos.category), asc(t.chapters.number), asc(t.videos.sortOrder), asc(t.videos.id));

export async function readingList(studentId: string, limit = 50) {
  return db
    .select({ p: t.readingProgress, d: t.documents })
    .from(t.readingProgress)
    .innerJoin(t.documents, eq(t.documents.id, t.readingProgress.documentId))
    .where(and(eq(t.readingProgress.studentId, studentId), isNull(t.documents.deletedAt)))
    .orderBy(desc(t.readingProgress.lastReadAt))
    .limit(limit);
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
