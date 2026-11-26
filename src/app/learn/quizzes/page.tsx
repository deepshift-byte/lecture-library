import Link from "next/link";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { ScorePill } from "@/components/bits";
import { Empty, fmtDate, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "My quizzes" };

export default async function MyQuizzes() {
  const s = await requireStudent();
  const rows = await db
    .select({ a: t.quizAttempts, number: t.chapters.number, title: t.chapters.title, code: t.courses.code })
    .from(t.quizAttempts)
    .innerJoin(t.chapters, eq(t.chapters.id, t.quizAttempts.chapterId))
    .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
    .where(and(eq(t.quizAttempts.studentId, s.id), isNotNull(t.quizAttempts.submittedAt)))
    .orderBy(desc(t.quizAttempts.submittedAt))
    .limit(200);
  return (
    <>
      <PageHeader title="My quiz results" description="Open any attempt to review the correct answers." />
      {rows.length === 0 ? (
        <Empty>
          You have not taken a quiz yet. Open a{" "}
          <Link className="text-brand-600 underline" href="/learn/courses">
            course chapter
          </Link>{" "}
          to start one.
        </Empty>
      ) : (
        <div className="card divide-y divide-slate-100">
          {rows.map(({ a, number, title, code }) => (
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
      )}
    </>
  );
}
