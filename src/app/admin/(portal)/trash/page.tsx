import { desc, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { purgeItem, restoreItem } from "@/app/actions/admin";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/client";
import { Empty, fmtDate, PageHeader } from "@/components/ui";

export const metadata = { title: "Trash" };

export default async function Trash() {
  await requireAdmin();
  const [courses, chapters, videos, docs] = await Promise.all([
    db.select({ id: t.courses.id, title: t.courses.name, at: t.courses.deletedAt }).from(t.courses).where(isNotNull(t.courses.deletedAt)).orderBy(desc(t.courses.deletedAt)),
    db.select({ id: t.chapters.id, title: t.chapters.title, at: t.chapters.deletedAt }).from(t.chapters).where(isNotNull(t.chapters.deletedAt)).orderBy(desc(t.chapters.deletedAt)),
    db.select({ id: t.videos.id, title: t.videos.title, at: t.videos.deletedAt }).from(t.videos).where(isNotNull(t.videos.deletedAt)).orderBy(desc(t.videos.deletedAt)),
    db
      .select({ id: t.documents.id, title: t.documents.title, kind: t.documents.kind, at: t.documents.deletedAt })
      .from(t.documents)
      .where(isNotNull(t.documents.deletedAt))
      .orderBy(desc(t.documents.deletedAt)),
  ]);
  const items = [
    ...courses.map((x) => ({ ...x, kind: "course", label: "Course" })),
    ...chapters.map((x) => ({ ...x, kind: "chapter", label: "Chapter" })),
    ...videos.map((x) => ({ ...x, kind: "video", label: "Video" })),
    ...docs.map((x) => ({ ...x, kind: "document", label: x.kind === "book" ? "Book" : "Notes" })),
  ].sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
  return (
    <>
      <PageHeader title="Trash" description="Deleted items stay here until you restore them or delete them permanently." />
      {items.length === 0 ? (
        <Empty>Trash is empty.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Type</th>
                <th>Deleted</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={`${i.kind}-${i.id}`}>
                  <td className="font-medium">{i.title}</td>
                  <td>{i.label}</td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(i.at)}</td>
                  <td>
                    <div className="flex justify-end gap-2">
                      <ActionForm action={restoreItem} hideMessage>
                        <input type="hidden" name="kind" value={i.kind} />
                        <input type="hidden" name="id" value={i.id} />
                        <SubmitButton className="btn-secondary btn-sm">Restore</SubmitButton>
                      </ActionForm>
                      <ConfirmAction
                        action={purgeItem}
                        fields={{ kind: i.kind, id: String(i.id) }}
                        label="Delete forever"
                        title="Delete permanently?"
                        message="This cannot be undone."
                        confirmLabel="Delete"
                        danger
                        className="btn-ghost btn-sm text-red-600"
                      />
                    </div>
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
