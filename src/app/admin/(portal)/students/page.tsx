import Link from "next/link";
import { desc, ilike, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { ActiveBadge, Empty, fmtDate, PageHeader } from "@/components/ui";

export const metadata = { title: "Students" };

export default async function Students({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const like = `%${q}%`;
  const rows = await db
    .select({
      s: t.students,
      reads: sql<number>`(select count(*)::int from ${t.readingProgress} r where r.student_id = "students"."id")`,
      quizzes: sql<number>`(select count(*)::int from ${t.quizAttempts} a where a.student_id = "students"."id" and a.submitted_at is not null)`,
    })
    .from(t.students)
    .where(q ? or(ilike(t.students.fullName, like), ilike(t.students.regNo, like), ilike(t.students.email, like), ilike(t.students.phone, like), ilike(t.students.program, like)) : undefined)
    .orderBy(desc(t.students.createdAt))
    .limit(500);
  return (
    <>
      <PageHeader title="Students" description={`${rows.length} shown`} />
      <form className="mb-4">
        <input name="q" defaultValue={q} placeholder="Search name, reg number, email, phone or program…" className="input max-w-md" />
      </form>
      {rows.length === 0 ? (
        <Empty>No students found.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Course / program</th>
                <th>Contact</th>
                <th>Reading</th>
                <th>Quizzes</th>
                <th>Last seen</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, reads, quizzes }) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/admin/students/${s.id}`} className="font-semibold text-brand-700 hover:underline">
                      {s.fullName}
                    </Link>
                    <div className="text-xs text-slate-500">{s.regNo}</div>
                  </td>
                  <td>
                    {s.course}
                    <div className="text-xs text-slate-500">{s.program}</div>
                  </td>
                  <td className="text-xs">
                    {s.email}
                    <div>{s.phone}</div>
                  </td>
                  <td>{reads}</td>
                  <td>{quizzes}</td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(s.lastSeenAt ?? s.lastLoginAt)}</td>
                  <td>
                    <ActiveBadge active={s.active} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
