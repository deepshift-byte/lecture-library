import Link from "next/link";
import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { BookOpen, ClipboardCheck, Library, Megaphone, PlayCircle } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { liveCourses, readingList } from "@/lib/content";
import { Progress, ScorePill } from "@/components/bits";
import { fmtDate, PageHeader } from "@/components/ui";
import { pct } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function LearnHome() {
  const s = await requireStudent();
  await db.update(t.students).set({ lastSeenAt: new Date() }).where(eq(t.students.id, s.id));
  const [courses, reading, attempts] = await Promise.all([
    liveCourses(),
    readingList(s.id, 4),
    db
      .select({ a: t.quizAttempts, title: t.chapters.title, number: t.chapters.number, code: t.courses.code })
      .from(t.quizAttempts)
      .innerJoin(t.chapters, eq(t.chapters.id, t.quizAttempts.chapterId))
      .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
      .where(and(eq(t.quizAttempts.studentId, s.id), isNotNull(t.quizAttempts.submittedAt)))
      .orderBy(desc(t.quizAttempts.submittedAt))
      .limit(5),
  ]);
  const counts = await db
    .select({
      courseId: t.chapters.courseId,
      chapters: sql<number>`count(*)::int`,
    })
    .from(t.chapters)
    .where(sql`${t.chapters.deletedAt} is null`)
    .groupBy(t.chapters.courseId);
  const chapterCount = new Map(counts.map((c) => [c.courseId, c.chapters]));
  const latest = await db.select().from(t.announcements).orderBy(desc(t.announcements.pinned), desc(t.announcements.createdAt)).limit(2);
  return (
    <>
      <PageHeader title={`Welcome, ${s.fullName.split(" ")[0]}`} description="Pick up where you left off, or choose a course to study." />
      {!s.recoveryCodeHash && s.selfResets < 3 && (
        <Link href="/learn/profile#recovery" className="mb-6 block rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
          <b>Create your password recovery code.</b> It lets you reset your password yourself if you ever forget it. Takes 10 seconds →
        </Link>
      )}

      {latest.length > 0 && (
        <section className="mb-8 space-y-2">
          {latest.map((a) => (
            <Link key={a.id} href="/learn/announcements" className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 transition hover:border-amber-300">
              <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
              <div className="min-w-0">
                <p className="font-semibold text-amber-950">{a.title}</p>
                <p className="mt-0.5 line-clamp-2 text-sm text-amber-900/80">{a.body}</p>
              </div>
            </Link>
          ))}
        </section>
      )}

      {reading.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Continue reading</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {reading.map(({ p, d }) => (
              <Link key={d.id} href={`/read/${d.id}`} className="card flex items-center gap-4 p-4 transition hover:border-brand-300">
                <div className="rounded-xl bg-brand-50 p-3 text-brand-600">{d.kind === "book" ? <Library className="h-5 w-5" /> : <BookOpen className="h-5 w-5" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-slate-900">{d.title}</div>
                  <div className="text-xs text-slate-500">
                    Page {p.lastPage} of {d.pageCount}
                  </div>
                  <Progress className="mt-2" value={pct(p.maxPage, d.pageCount)} />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Your courses</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <Link key={c.id} href={`/learn/courses/${c.id}`} className="card p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="text-xs font-semibold text-brand-600">{c.code}</div>
              <div className="mt-1 text-lg font-bold text-slate-900">{c.name}</div>
              {c.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>}
              <div className="mt-4 flex gap-4 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> {chapterCount.get(c.id) ?? 0} chapters
                </span>
                <span className="flex items-center gap-1">
                  <PlayCircle className="h-3.5 w-3.5" /> Videos
                </span>
                <span className="flex items-center gap-1">
                  <ClipboardCheck className="h-3.5 w-3.5" /> Quizzes
                </span>
              </div>
            </Link>
          ))}
          <Link href="/learn/library" className="card flex flex-col justify-center bg-gradient-to-br from-brand-600 to-brand-800 p-5 text-white transition hover:shadow-md">
            <Library className="h-6 w-6" />
            <div className="mt-2 text-lg font-bold">Library</div>
            <p className="text-sm text-brand-100">Self-help books and all chapter notes.</p>
          </Link>
        </div>
      </section>

      {attempts.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Recent quiz results</h2>
          <div className="card divide-y divide-slate-100">
            {attempts.map(({ a, title, number, code }) => (
              <Link key={a.id} href={`/learn/attempt/${a.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {code} · Chapter {number}: {title}
                  </div>
                  <div className="text-xs text-slate-500">{fmtDate(a.submittedAt)}</div>
                </div>
                <ScorePill score={a.score ?? 0} total={a.total} />
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
