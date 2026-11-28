import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { trashItem } from "@/app/actions/admin";
import { ConfirmAction } from "@/components/client";
import { PdfUploader } from "@/components/pdf-uploader";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { docStats } from "../../doc-stats";
import { listLabels } from "@/lib/lists";

export const metadata = { title: "Library" };

export default async function AdminLibrary() {
  await requireAdmin();
  const books = await docStats("book");
  const bookCats = await listLabels("book_category");
  return (
    <>
      <PageHeader title="Library" description="Self-help books for your students. Chapter notes are managed from each course." />
      <section className="card mb-6 p-5">
        <h2 className="mb-1 font-semibold text-slate-900">Add a book</h2>
        <p className="mb-4 text-sm text-slate-500">
          Choose a PDF. Your browser converts each page to an image and uploads it; the PDF itself is never stored, so students cannot download it. Large books take a few minutes.
        </p>
        <PdfUploader needsTitle label="Upload book" meta={{ kind: "book", title: "" }} categories={bookCats} />
      </section>
      {books.length === 0 ? (
        <Empty>No books yet.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Book</th>
                <th>Pages</th>
                <th>Readers</th>
                <th>Active (7 days)</th>
                <th>Finished</th>
                <th>Avg. progress</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link href={`/admin/library/${b.id}`} className="font-semibold text-brand-700 hover:underline">
                      {b.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {b.author}
                      {b.category ? ` · ${b.category}` : ""}
                    </div>
                    {!b.ready && <Badge color="amber">upload incomplete</Badge>}
                  </td>
                  <td>{b.pageCount}</td>
                  <td className="font-semibold">{b.readers}</td>
                  <td>{b.active7}</td>
                  <td>{b.finished}</td>
                  <td>{b.avgProgress != null ? `${b.avgProgress}%` : "—"}</td>
                  <td className="whitespace-nowrap text-right">
                    <Link href={`/read/${b.id}`} className="btn-ghost btn-sm">
                      Preview
                    </Link>
                    <ConfirmAction
                      action={trashItem}
                      fields={{ kind: "document", id: String(b.id) }}
                      label="Delete"
                      title="Move this book to Trash?"
                      message="Students will no longer see it. Reading history is kept and comes back if you restore it."
                      danger
                      className="btn-ghost btn-sm text-red-600"
                    />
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
