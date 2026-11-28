import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { adminChangePassword } from "@/app/actions/auth";
import { addListItem, removeListItem, renameListItem, resetPhoto, saveProfileSettings } from "@/app/actions/admin";
import { sql } from "drizzle-orm";
import { db, t } from "@/db";
import { LISTS, listItems, type ListKind } from "@/lib/lists";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, PasswordChangeForm } from "@/components/forms";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const a = await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Settings" />
      <section className="mb-6">
        <h2 className="mb-1 font-semibold text-slate-900">Lists</h2>
        <p className="mb-4 text-sm text-slate-500">
          Add, rename or remove the choices used across the platform. Renaming updates everything that uses the old name. Removing only takes it out of the
          choices; videos, books or students already using it keep it. Courses and chapters are managed under Courses.
        </p>
        <div className="grid gap-6 lg:grid-cols-3">
          {(Object.keys(LISTS) as ListKind[]).map((k) => (
            <ListCard key={k} kind={k} />
          ))}
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <h2 className="mb-1 font-semibold text-slate-900">Login page</h2>
          <p className="mb-4 text-sm text-slate-500">Your photo and the text students see before they sign in.</p>
          <div className="mb-4 flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.hasCustomPhoto ? "/api/lecturer-photo" : "/lecturer.jpg"} alt="" className="h-24 w-20 rounded-xl object-cover object-top" />
            {s.hasCustomPhoto && (
              <ActionForm action={resetPhoto}>
                <SubmitButton className="btn-ghost btn-sm">Use original photo</SubmitButton>
              </ActionForm>
            )}
          </div>
          <ActionForm action={saveProfileSettings} className="space-y-3">
            <div>
              <label className="label" htmlFor="photo">
                New photo (optional, JPG/PNG, under 1.5 MB)
              </label>
              <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="input" />
            </div>
            <Field name="lecturer_name" label="Name" defaultValue={s.lecturer_name} required />
            <Field name="lecturer_title" label="Title" defaultValue={s.lecturer_title} required />
            <div>
              <label className="label" htmlFor="lecturer_bio">
                About me
              </label>
              <textarea id="lecturer_bio" name="lecturer_bio" rows={6} className="input" defaultValue={s.lecturer_bio} required />
            </div>
            <div>
              <label className="label" htmlFor="access_notice">
                Access notice
              </label>
              <textarea id="access_notice" name="access_notice" rows={3} className="input" defaultValue={s.access_notice} required />
            </div>
            <SubmitButton pendingText="Saving…">Save login page</SubmitButton>
          </ActionForm>
        </section>
        <section className="card h-fit p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Admin username & password</h2>
          <PasswordChangeForm action={adminChangePassword} username={a.username} />
        </section>
      </div>
    </>
  );
}

async function usage(kind: ListKind): Promise<Map<string, number>> {
  const col = kind === "video_category" ? t.videos.category : kind === "book_category" ? t.documents.category : t.students.program;
  const table = kind === "video_category" ? t.videos : kind === "book_category" ? t.documents : t.students;
  const rows = await db.select({ v: col, n: sql<number>`count(*)::int` }).from(table).groupBy(col);
  return new Map(rows.filter((r) => r.v).map((r) => [r.v as string, r.n]));
}

async function ListCard({ kind }: { kind: ListKind }) {
  const [items, used] = await Promise.all([listItems(kind), usage(kind)]);
  const unit = kind === "program" ? "student" : kind === "video_category" ? "video" : "book";
  return (
    <div className="card p-5">
      <h3 className="font-semibold text-slate-900">{LISTS[kind].title}</h3>
      <p className="mb-3 text-xs text-slate-500">{LISTS[kind].help}</p>
      <ul className="mb-4 space-y-2">
        {items.length === 0 && <li className="text-sm text-slate-500">Nothing yet.</li>}
        {items.map((i) => {
          const n = used.get(i.label) ?? 0;
          return (
            <li key={i.id} className="rounded-lg border border-slate-200 p-2">
              <ActionForm action={renameListItem}>
                <input type="hidden" name="id" value={i.id} />
                <input name="label" defaultValue={i.label} className="input py-1.5" aria-label="Name" required maxLength={100} />
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <label htmlFor={`o${i.id}`}>Order</label>
                  <input id={`o${i.id}`} name="sortOrder" type="number" defaultValue={i.sortOrder} className="input py-1" style={{ width: "4.5rem" }} />
                  <SubmitButton className="btn-secondary btn-sm ml-auto" pendingText="Saving…">
                    Save
                  </SubmitButton>
                </div>
              </ActionForm>
              <div className="mt-1 flex items-center justify-between px-1 text-xs text-slate-500">
                <span>
                  Used by {n} {unit}
                  {n === 1 ? "" : "s"}
                </span>
                <ActionForm action={removeListItem} hideMessage>
                  <input type="hidden" name="id" value={i.id} />
                  <SubmitButton className="text-red-600 hover:underline" pendingText="Removing…">
                    Remove
                  </SubmitButton>
                </ActionForm>
              </div>
            </li>
          );
        })}
      </ul>
      <ActionForm action={addListItem} resetOnSuccess>
        <input type="hidden" name="kind" value={kind} />
        <div className="flex gap-2">
        <input name="label" className="input min-w-0 flex-1" placeholder="Add new…" required maxLength={100} aria-label={`New ${unit} option`} />
        <SubmitButton className="btn-primary btn-sm" pendingText="Adding…">
          Add
        </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
