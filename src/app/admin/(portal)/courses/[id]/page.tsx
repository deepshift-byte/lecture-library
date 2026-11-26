import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { courseChapters } from "@/lib/content";
import { saveChapter, saveCourse, trashItem } from "@/app/actions/admin";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/client";
import { Field } from "@/components/forms";
import { SplitNotesUploader } from "@/components/split-uploader";
import { Badge, PageHeader } from "@/components/ui";

export default async function AdminCourse({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const [c] = Number.isInteger(id) ? await db.select().from(t.courses).where(and(eq(t.courses.id, id), isNull(t.courses.deletedAt))) : [];
  if (!c) notFound();
  const chapters = await courseChapters(c.id);
  const ranges = await db
    .select({ id: t.chapters.id, from: t.chapters.notesFromPage, to: t.chapters.notesToPage })
    .from(t.chapters)
    .where(eq(t.chapters.courseId, c.id));
  const r = new Map(ranges.map((x) => [x.id, x]));
  const nextNo = Math.max(0, ...chapters.map((ch) => ch.number)) + 1;
  return (
    <>
      <Link href="/admin/courses" className="text-sm text-brand-600 hover:underline">
        ← Courses
      </Link>
      <div className="mt-2">
        <PageHeader
          title={`${c.code} · ${c.name}`}
          actions={
            <ConfirmAction
              action={trashItem}
              fields={{ kind: "course", id: String(c.id), back: "/admin/courses" }}
              label="Delete course"
              title="Move this course to Trash?"
              message="Students will no longer see it. You can restore it from Trash."
              danger
            />
          }
        />
      </div>

      <section className="card mb-6 p-5">
        <h2 className="mb-3 font-semibold text-slate-900">Chapters</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Chapter</th>
                <th>Video</th>
                <th>Notes</th>
                <th>Question bank</th>
              </tr>
            </thead>
            <tbody>
              {chapters.map((ch) => (
                <tr key={ch.id}>
                  <td>{ch.number}</td>
                  <td>
                    <Link href={`/admin/chapters/${ch.id}`} className="font-semibold text-brand-700 hover:underline">
                      {ch.title}
                    </Link>
                  </td>
                  <td>{ch.videos ? <Badge color="green">{ch.videos}</Badge> : <Badge>none</Badge>}</td>
                  <td>{ch.notesId ? <Badge color="green">uploaded</Badge> : <Badge color="amber">missing</Badge>}</td>
                  <td>{ch.questions >= 100 ? <Badge color="green">{ch.questions}</Badge> : <Badge color={ch.questions ? "amber" : "slate"}>{ch.questions}</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-600">+ Add a chapter</summary>
          <ActionForm action={saveChapter} className="mt-3 max-w-xl space-y-3">
            <input type="hidden" name="courseId" value={c.id} />
            <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
              <Field name="number" label="Number" type="number" min={1} defaultValue={nextNo} required />
              <Field name="title" label="Title" required />
            </div>
            <Field name="summary" label="Short summary (optional)" />
            <SubmitButton pendingText="Adding…">Add chapter</SubmitButton>
          </ActionForm>
        </details>
      </section>

      <section className="card mb-6 p-5">
        <h2 className="font-semibold text-slate-900">Upload the course notes and split them per chapter</h2>
        <p className="mb-4 mt-1 text-sm text-slate-500">
          Choose the full notes PDF, check the page range of each chapter, and upload. Each chapter gets its own notes in the protected reader. The PDF itself is never stored or offered for
          download; students only see page images.
        </p>
        <SplitNotesUploader
          courseCode={c.code}
          chapters={chapters.map((ch) => ({ id: ch.id, number: ch.number, title: ch.title, from: r.get(ch.id)?.from ?? null, to: r.get(ch.id)?.to ?? null, hasNotes: !!ch.notesId }))}
        />
      </section>

      <section className="card max-w-xl p-5">
        <h2 className="mb-4 font-semibold text-slate-900">Course details</h2>
        <ActionForm action={saveCourse} className="space-y-3">
          <input type="hidden" name="id" value={c.id} />
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <Field name="code" label="Code" defaultValue={c.code} required />
            <Field name="name" label="Name" defaultValue={c.name} required />
          </div>
          <Field name="description" label="Description" defaultValue={c.description ?? ""} />
          <Field name="sortOrder" label="Display order" type="number" defaultValue={c.sortOrder} />
          <SubmitButton pendingText="Saving…">Save course</SubmitButton>
        </ActionForm>
      </section>
    </>
  );
}
