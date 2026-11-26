import Link from "next/link";
import { isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { saveCourse } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field } from "@/components/forms";
import { Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Courses" };

export default async function AdminCourses() {
  await requireAdmin();
  const rows = await db
    .select({
      c: t.courses,
      chapters: sql<number>`(select count(*)::int from ${t.chapters} ch where ch.course_id = "courses"."id" and ch.deleted_at is null)`,
      questions: sql<number>`(select count(*)::int from ${t.questions} q join ${t.chapters} ch on ch.id = q.chapter_id where ch.course_id = "courses"."id")`,
      attempts: sql<number>`(select count(*)::int from ${t.quizAttempts} a join ${t.chapters} ch on ch.id = a.chapter_id where ch.course_id = "courses"."id" and a.submitted_at is not null)`,
    })
    .from(t.courses)
    .where(isNull(t.courses.deletedAt))
    .orderBy(t.courses.sortOrder, t.courses.code);
  return (
    <>
      <PageHeader title="Courses & quizzes" description="Open a course to manage its chapters, notes, videos and question banks." />
      {rows.length === 0 && <Empty>No courses yet.</Empty>}
      <div className="grid gap-4 sm:grid-cols-2">
        {rows.map(({ c, chapters, questions, attempts }) => (
          <Link key={c.id} href={`/admin/courses/${c.id}`} className="card p-5 transition hover:border-brand-300">
            <div className="text-xs font-semibold text-brand-600">{c.code}</div>
            <div className="text-lg font-bold text-slate-900">{c.name}</div>
            <div className="mt-2 text-sm text-slate-500">
              {chapters} chapters · {questions} questions · {attempts} quiz attempts
            </div>
          </Link>
        ))}
      </div>
      <section className="card mt-8 max-w-xl p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Add a course</h2>
        <ActionForm action={saveCourse} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <Field name="code" label="Code" required placeholder="ITE6103" />
            <Field name="name" label="Name" required placeholder="Operating Systems" />
          </div>
          <Field name="description" label="Description (optional)" />
          <SubmitButton pendingText="Adding…">Add course</SubmitButton>
        </ActionForm>
      </section>
    </>
  );
}
