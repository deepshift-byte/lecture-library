import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { adminEditStudent, allowSelfResets, deleteStudent, resetStudentPassword, setStudentActive } from "@/app/actions/admin";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/client";
import { ChoiceField, Field } from "@/components/forms";
import { listLabels } from "@/lib/lists";
import { ScorePill, Progress } from "@/components/bits";
import { ActiveBadge, fmtDate, PageHeader } from "@/components/ui";
import { ContactLinks } from "../../../contact-links";
import { pct } from "@/lib/util";

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [s] = await db.select().from(t.students).where(eq(t.students.id, id));
  if (!s) notFound();
  const programs = await listLabels("program", s.program);
  const [reading, attempts, views] = await Promise.all([
    db
      .select({ p: t.readingProgress, title: t.documents.title, pageCount: t.documents.pageCount })
      .from(t.readingProgress)
      .innerJoin(t.documents, eq(t.documents.id, t.readingProgress.documentId))
      .where(eq(t.readingProgress.studentId, id))
      .orderBy(desc(t.readingProgress.lastReadAt)),
    db
      .select({ a: t.quizAttempts, title: t.chapters.title, number: t.chapters.number, code: t.courses.code })
      .from(t.quizAttempts)
      .innerJoin(t.chapters, eq(t.chapters.id, t.quizAttempts.chapterId))
      .innerJoin(t.courses, eq(t.courses.id, t.chapters.courseId))
      .where(sql`${t.quizAttempts.studentId} = ${id} and ${t.quizAttempts.submittedAt} is not null`)
      .orderBy(desc(t.quizAttempts.submittedAt))
      .limit(50),
    db
      .select({ v: t.videoViews, title: t.videos.title })
      .from(t.videoViews)
      .innerJoin(t.videos, eq(t.videos.id, t.videoViews.videoId))
      .where(eq(t.videoViews.studentId, id))
      .orderBy(desc(t.videoViews.lastWatchedAt)),
  ]);
  return (
    <>
      <Link href="/admin/students" className="text-sm text-brand-600 hover:underline">
        ← Students
      </Link>
      <div className="mt-2">
        <PageHeader
          title={s.fullName}
          description={
            <>
              {s.regNo} · joined {fmtDate(s.createdAt)} · last seen {fmtDate(s.lastSeenAt ?? s.lastLoginAt)} <ActiveBadge active={s.active} />
            </>
          }
          actions={
            <Link href={`/admin/messages/${s.id}`} className="btn-primary btn-sm">
              Message
            </Link>
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Details</h2>
          <ActionForm action={adminEditStudent} className="space-y-3">
            <input type="hidden" name="studentId" value={s.id} />
            <Field name="fullName" label="Full name" defaultValue={s.fullName} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="course" label="Course" defaultValue={s.course} />
              <ChoiceField name="program" label="Program" options={programs} defaultValue={s.program} required />
              <Field name="email" label="Email" defaultValue={s.email} />
              <Field name="phone" label="Phone" defaultValue={s.phone} />
            </div>
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
          </ActionForm>
          <div className="mt-4">
            <ContactLinks phone={s.phone} email={s.email} />
          </div>
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold text-slate-900">Account</h2>
          <div>
            <p className="mb-2 text-sm text-slate-600">Create a temporary password for this student. They must change it when they next sign in.</p>
            <ActionForm action={resetStudentPassword}>
              <input type="hidden" name="studentId" value={s.id} />
              <SubmitButton pendingText="Resetting…">Reset password</SubmitButton>
            </ActionForm>
          </div>
          <div className="text-sm text-slate-600">
            <p>
              Self-service resets used: <b>{Math.min(s.selfResets, 3)} of 3</b>
              {s.recoveryCodeHash ? " · has a recovery code" : " · no recovery code"}
            </p>
            {s.selfResets > 0 && (
              <ActionForm action={allowSelfResets} className="mt-2">
                <input type="hidden" name="studentId" value={s.id} />
                <SubmitButton className="btn-secondary btn-sm" pendingText="Saving…">
                  Give back all 3 self-service resets
                </SubmitButton>
              </ActionForm>
            )}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <ConfirmAction
              action={setStudentActive}
              fields={{ studentId: s.id, active: s.active ? "0" : "1" }}
              label={s.active ? "Disable account" : "Enable account"}
              title={s.active ? "Disable this account?" : "Enable this account?"}
              message={s.active ? "The student will be signed out and cannot sign in until you enable the account again." : "The student will be able to sign in again."}
              danger={s.active}
            />
            <ConfirmAction
              action={deleteStudent}
              fields={{ studentId: s.id }}
              label="Delete student"
              title="Delete this student permanently?"
              message="Their account, reading history and quiz results are removed. This cannot be undone."
              confirmLabel="Delete"
              danger
              className="btn-ghost btn-sm text-red-600"
            />
          </div>
        </section>
      </div>

      <section className="mt-6 card p-5">
        <h2 className="mb-3 font-semibold text-slate-900">Reading ({reading.length})</h2>
        {reading.length === 0 ? (
          <p className="text-sm text-slate-500">Has not opened anything yet.</p>
        ) : (
          <ul className="space-y-3">
            {reading.map(({ p, title, pageCount }) => (
              <li key={p.documentId} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{title}</span>
                  <span className="text-xs text-slate-500">
                    p.{p.lastPage}/{pageCount} · {Math.round(p.secondsSpent / 60)} min · {fmtDate(p.lastReadAt)}
                  </span>
                </div>
                <Progress className="mt-1" value={pct(p.maxPage, pageCount)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Quiz results ({attempts.length})</h2>
          {attempts.length === 0 ? (
            <p className="text-sm text-slate-500">No quizzes taken.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {attempts.map(({ a, title, number, code }) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    {code} Ch.{number} {title}
                    <span className="block text-xs text-slate-500">{fmtDate(a.submittedAt)}</span>
                  </span>
                  <ScorePill score={a.score ?? 0} total={a.total} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Videos watched ({views.length})</h2>
          {views.length === 0 ? (
            <p className="text-sm text-slate-500">No videos watched.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {views.map(({ v, title }) => (
                <li key={v.videoId} className="flex justify-between gap-3 py-2">
                  <span className="truncate">{title}</span>
                  <span className="shrink-0 text-xs text-slate-500">
                    {v.views}× · {fmtDate(v.lastWatchedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
