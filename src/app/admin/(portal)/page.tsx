import Link from "next/link";
import { desc, eq, gt, isNull, sql } from "drizzle-orm";
import { BookOpen, ClipboardCheck, KeyRound, Library, PlayCircle, UserCheck, Users } from "lucide-react";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { fmtDate, PageHeader, StatCard } from "@/components/ui";

export const metadata = { title: "Admin dashboard" };

const count = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
const N = sql<number>`count(*)::int`;

export default async function AdminHome() {
  await requireAdmin();
  const week = new Date(Date.now() - 7 * 86400000);
  const [students, activeWeek, videos, books, notes, attempts, pending, readers, recent, topDocs] = await Promise.all([
    count(db.select({ n: N }).from(t.students)),
    count(db.select({ n: N }).from(t.students).where(gt(t.students.lastSeenAt, week))),
    count(db.select({ n: N }).from(t.videos).where(isNull(t.videos.deletedAt))),
    count(db.select({ n: N }).from(t.documents).where(sql`${t.documents.kind} = 'book' and ${t.documents.deletedAt} is null and ${t.documents.ready}`)),
    count(db.select({ n: N }).from(t.documents).where(sql`${t.documents.kind} = 'notes' and ${t.documents.deletedAt} is null and ${t.documents.ready}`)),
    count(db.select({ n: N }).from(t.quizAttempts).where(sql`${t.quizAttempts.submittedAt} is not null`)),
    count(db.select({ n: N }).from(t.passwordResetRequests).where(eq(t.passwordResetRequests.status, "pending"))),
    count(db.select({ n: sql<number>`count(distinct ${t.readingProgress.studentId})::int` }).from(t.readingProgress).where(gt(t.readingProgress.lastReadAt, week))),
    db.select().from(t.students).orderBy(desc(t.students.createdAt)).limit(6),
    db
      .select({
        id: t.documents.id,
        title: t.documents.title,
        kind: t.documents.kind,
        readers: sql<number>`count(${t.readingProgress.studentId})::int`,
      })
      .from(t.documents)
      .innerJoin(t.readingProgress, eq(t.readingProgress.documentId, t.documents.id))
      .where(isNull(t.documents.deletedAt))
      .groupBy(t.documents.id)
      .orderBy(desc(sql`count(${t.readingProgress.studentId})`))
      .limit(6),
  ]);
  return (
    <>
      <PageHeader title="Dashboard" description="An overview of your students and content." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students" value={students} icon={<Users className="h-5 w-5" />} href="/admin/students" />
        <StatCard label="Active this week" value={activeWeek} icon={<UserCheck className="h-5 w-5" />} hint="signed in during the last 7 days" />
        <StatCard label="Reading this week" value={readers} icon={<Library className="h-5 w-5" />} href="/admin/reading" hint="students who opened a book or notes" />
        <StatCard label="Password requests" value={pending} icon={<KeyRound className="h-5 w-5" />} href="/admin/requests" hint="waiting for you" />
        <StatCard label="Videos" value={videos} icon={<PlayCircle className="h-5 w-5" />} href="/admin/videos" />
        <StatCard label="Books" value={books} icon={<Library className="h-5 w-5" />} href="/admin/library" />
        <StatCard label="Chapter notes" value={notes} icon={<BookOpen className="h-5 w-5" />} href="/admin/courses" />
        <StatCard label="Quizzes taken" value={attempts} icon={<ClipboardCheck className="h-5 w-5" />} href="/admin/courses" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Most read</h2>
          {topDocs.length === 0 ? (
            <p className="text-sm text-slate-500">No reading yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {topDocs.map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-2">
                  <span className="truncate">{d.title}</span>
                  <span className="shrink-0 font-semibold text-slate-700">
                    {d.readers} reader{d.readers === 1 ? "" : "s"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/reading" className="mt-3 inline-block text-sm font-semibold text-brand-600 hover:underline">
            All reading stats →
          </Link>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Newest students</h2>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">No students yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {recent.map((s) => (
                <li key={s.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/students/${s.id}`} className="truncate hover:underline">
                    {s.fullName} <span className="text-slate-400">{s.regNo}</span>
                  </Link>
                  <span className="shrink-0 text-xs text-slate-500">{fmtDate(s.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
