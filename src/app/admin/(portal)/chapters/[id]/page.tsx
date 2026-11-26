import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { chapterWithCourse } from "@/lib/content";
import { deleteQuestion, importQuestions, saveChapter, saveQuestion, trashItem } from "@/app/actions/admin";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/client";
import { Field } from "@/components/forms";
import { PdfUploader } from "@/components/pdf-uploader";
import { PageHeader, StatCard } from "@/components/ui";

const LETTERS = "ABCDEF";

function QuestionFields({ q }: { q?: { text: string; options: string[]; answerIndex: number; explanation: string | null } }) {
  return (
    <>
      <div>
        <label className="label">Question</label>
        <textarea name="text" rows={2} className="input" defaultValue={q?.text} required />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            <label className="label">Option {LETTERS[i]}</label>
            <input name={`opt${i}`} className="input" defaultValue={q?.options[i] ?? ""} required={i < 2} />
          </div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
        <div>
          <label className="label">Correct option</label>
          <select name="answer" className="input" defaultValue={LETTERS[q?.answerIndex ?? 0]}>
            {[0, 1, 2, 3].map((i) => (
              <option key={i}>{LETTERS[i]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Explanation (shown after marking)</label>
          <input name="explanation" className="input" defaultValue={q?.explanation ?? ""} />
        </div>
      </div>
    </>
  );
}

export default async function AdminChapter({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const row = Number.isInteger(id) ? await chapterWithCourse(id) : null;
  if (!row) notFound();
  const { chapter: ch, course } = row;
  const [questions, notes, videos, stats] = await Promise.all([
    db.select().from(t.questions).where(eq(t.questions.chapterId, ch.id)).orderBy(asc(t.questions.id)),
    db
      .select()
      .from(t.documents)
      .where(and(eq(t.documents.chapterId, ch.id), eq(t.documents.kind, "notes"), isNull(t.documents.deletedAt), eq(t.documents.ready, true))),
    db
      .select()
      .from(t.videos)
      .where(and(eq(t.videos.chapterId, ch.id), isNull(t.videos.deletedAt))),
    db
      .select({
        attempts: sql<number>`count(*)::int`,
        students: sql<number>`count(distinct ${t.quizAttempts.studentId})::int`,
        avg: sql<number | null>`round(avg(${t.quizAttempts.score} * 100.0 / nullif(${t.quizAttempts.total},0)))::int`,
      })
      .from(t.quizAttempts)
      .where(sql`${t.quizAttempts.chapterId} = ${ch.id} and ${t.quizAttempts.submittedAt} is not null`),
  ]);
  const s = stats[0];
  return (
    <>
      <Link href={`/admin/courses/${course.id}`} className="text-sm text-brand-600 hover:underline">
        ← {course.code} {course.name}
      </Link>
      <div className="mt-2">
        <PageHeader
          title={`Chapter ${ch.number}: ${ch.title}`}
          actions={
            <ConfirmAction
              action={trashItem}
              fields={{ kind: "chapter", id: String(ch.id), back: `/admin/courses/${course.id}` }}
              label="Delete chapter"
              title="Move this chapter to Trash?"
              message="Students will no longer see it, its notes or its quiz. You can restore it from Trash."
              danger
            />
          }
        />
      </div>

      <div className="mb-6 grid grid-cols-3 gap-3">
        <StatCard label="Questions in bank" value={questions.length} />
        <StatCard label="Quiz attempts" value={s?.attempts ?? 0} hint={`${s?.students ?? 0} students`} />
        <StatCard label="Average score" value={s?.avg != null ? `${s.avg}%` : "—"} />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-1 font-semibold text-slate-900">Notes</h2>
          {notes[0] ? (
            <p className="mb-3 text-sm text-slate-500">
              {notes[0].title} · {notes[0].pageCount} pages ·{" "}
              <Link href={`/read/${notes[0].id}`} className="font-semibold text-brand-600 hover:underline">
                Preview
              </Link>
            </p>
          ) : (
            <p className="mb-3 text-sm text-slate-500">No notes yet. Upload this chapter&apos;s PDF, or split the full course PDF from the course page.</p>
          )}
          <PdfUploader label={notes[0] ? "Replace notes" : "Upload notes"} meta={{ kind: "notes", title: `${course.code} Chapter ${ch.number}: ${ch.title}`, chapterId: ch.id }} />
        </section>
        <section className="card p-5">
          <h2 className="mb-1 font-semibold text-slate-900">Videos</h2>
          {videos.length ? (
            <ul className="mb-3 space-y-1 text-sm">
              {videos.map((v) => (
                <li key={v.id}>
                  <Link href={`/admin/videos/${v.id}`} className="text-brand-700 hover:underline">
                    {v.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-sm text-slate-500">No video linked to this chapter.</p>
          )}
          <Link href={`/admin/videos/new?chapter=${ch.id}`} className="btn-secondary btn-sm">
            Add video to this chapter
          </Link>
        </section>
      </div>

      <section className="card mb-6 p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Chapter details</h2>
        <ActionForm action={saveChapter} className="space-y-3">
          <input type="hidden" name="id" value={ch.id} />
          <input type="hidden" name="courseId" value={course.id} />
          <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
            <Field name="number" label="Number" type="number" defaultValue={ch.number} required />
            <Field name="title" label="Title" defaultValue={ch.title} required />
          </div>
          <Field name="summary" label="Summary" defaultValue={ch.summary ?? ""} />
          <div className="grid max-w-sm grid-cols-2 gap-3">
            <Field name="notesFromPage" label="Notes from page" type="number" defaultValue={ch.notesFromPage ?? ""} />
            <Field name="notesToPage" label="Notes to page" type="number" defaultValue={ch.notesToPage ?? ""} />
          </div>
          <SubmitButton pendingText="Saving…">Save chapter</SubmitButton>
        </ActionForm>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-slate-900">Question bank ({questions.length})</h2>
          <span className="text-xs text-slate-500">Each quiz draws up to 30 random questions with shuffled options.</span>
        </div>
        <details className="mb-4 rounded-xl border border-dashed border-slate-300 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-600">+ Add a question</summary>
          <ActionForm action={saveQuestion} className="mt-3 space-y-3" resetOnSuccess>
            <input type="hidden" name="chapterId" value={ch.id} />
            <QuestionFields />
            <SubmitButton pendingText="Adding…">Add question</SubmitButton>
          </ActionForm>
        </details>
        <details className="mb-4 rounded-xl border border-dashed border-slate-300 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-600">Import questions (JSON)</summary>
          <ActionForm action={importQuestions} className="mt-3 space-y-3">
            <input type="hidden" name="chapterId" value={ch.id} />
            <textarea
              name="json"
              rows={6}
              className="input font-mono text-xs"
              placeholder='[{"text":"What is…?","options":["A","B","C","D"],"answerIndex":0,"explanation":"Because…"}]'
              required
            />
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" name="replace" value="1" className="accent-brand-600" /> Replace the whole bank (otherwise questions are added)
            </label>
            <SubmitButton pendingText="Importing…">Import</SubmitButton>
          </ActionForm>
        </details>
        <ol className="space-y-2">
          {questions.map((q, i) => (
            <li key={q.id}>
              <details className="rounded-lg border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm">
                  <span className="font-semibold text-slate-500">{i + 1}.</span> {q.text}{" "}
                  <span className="text-xs text-emerald-700">({LETTERS[q.answerIndex]}. {q.options[q.answerIndex]})</span>
                </summary>
                <ActionForm action={saveQuestion} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="chapterId" value={ch.id} />
                  <QuestionFields q={q} />
                  <div className="flex gap-2">
                    <SubmitButton pendingText="Saving…">Save</SubmitButton>
                  </div>
                </ActionForm>
                <div className="mt-2">
                  <ConfirmAction
                    action={deleteQuestion}
                    fields={{ id: String(q.id), chapterId: String(ch.id) }}
                    label="Delete question"
                    title="Delete this question?"
                    message="It is removed from the bank. Past results keep their scores."
                    danger
                    className="btn-ghost btn-sm text-red-600"
                  />
                </div>
              </details>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
