import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { saveDocumentMeta } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/client";
import { ChoiceField, Field } from "@/components/forms";
import { listLabels } from "@/lib/lists";
import { Progress } from "@/components/bits";
import { fmtDate, PageHeader } from "@/components/ui";
import { pct } from "@/lib/util";

export default async function AdminDoc({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const [d] = Number.isInteger(id) ? await db.select().from(t.documents).where(eq(t.documents.id, id)) : [];
  if (!d) notFound();
  const bookCats = await listLabels("book_category", d.category);
  const readers = await db
    .select({ p: t.readingProgress, s: t.students })
    .from(t.readingProgress)
    .innerJoin(t.students, eq(t.students.id, t.readingProgress.studentId))
    .where(eq(t.readingProgress.documentId, id))
    .orderBy(desc(t.readingProgress.lastReadAt));
  return (
    <>
      <Link href={d.kind === "book" ? "/admin/library" : "/admin/reading"} className="text-sm text-brand-600 hover:underline">
        ← Back
      </Link>
      <div className="mt-2">
        <PageHeader
          title={d.title}
          description={`${d.pageCount} pages · added ${fmtDate(d.createdAt)}${d.deletedAt ? " · in Trash" : ""}`}
          actions={
            <Link href={`/read/${d.id}`} className="btn-secondary">
              Preview
            </Link>
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold text-slate-900">Details</h2>
          <ActionForm action={saveDocumentMeta} className="space-y-3">
            <input type="hidden" name="id" value={d.id} />
            <Field name="title" label="Title" defaultValue={d.title} required />
            <Field name="author" label="Author" defaultValue={d.author ?? ""} />
            <ChoiceField name="category" label="Category" options={bookCats} defaultValue={d.category} emptyLabel="No category" />
            <Field name="description" label="Description" defaultValue={d.description ?? ""} />
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
          </ActionForm>
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Readers ({readers.length})</h2>
          {readers.length === 0 ? (
            <p className="text-sm text-slate-500">Nobody has opened this yet.</p>
          ) : (
            <ul className="space-y-3">
              {readers.map(({ p, s }) => (
                <li key={s.id} className="text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <Link href={`/admin/students/${s.id}`} className="font-medium hover:underline">
                      {s.fullName} <span className="text-slate-400">{s.regNo}</span>
                    </Link>
                    <span className="text-xs text-slate-500">
                      page {p.lastPage} · {Math.round(p.secondsSpent / 60)} min · {fmtDate(p.lastReadAt)}
                    </span>
                  </div>
                  <Progress className="mt-1" value={pct(p.maxPage, d.pageCount)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
