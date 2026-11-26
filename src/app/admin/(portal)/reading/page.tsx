import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { Empty, PageHeader } from "@/components/ui";
import { docStats } from "../../doc-stats";

export const metadata = { title: "Reading stats" };

export default async function Reading({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requireAdmin();
  const k = (await searchParams).kind;
  const kind = k === "book" || k === "notes" ? k : undefined;
  const rows = (await docStats(kind)).filter((r) => r.ready);
  return (
    <>
      <PageHeader title="Reading statistics" description="How many students open each book and notes, how far they get, and who is reading this week." />
      <div className="mb-4 flex gap-2">
        {[
          [undefined, "All"],
          ["book", "Books"],
          ["notes", "Notes"],
        ].map(([v, l]) => (
          <Link key={l} href={v ? `/admin/reading?kind=${v}` : "/admin/reading"} className={kind === v ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
            {l}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? (
        <Empty>Nothing to show yet.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Readers</th>
                <th>Active (7 days)</th>
                <th>Finished</th>
                <th>Avg. progress</th>
                <th>Total time</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/admin/library/${r.id}`} className="font-semibold text-brand-700 hover:underline">
                      {r.title}
                    </Link>
                  </td>
                  <td>{r.kind === "book" ? "Book" : "Notes"}</td>
                  <td className="font-semibold">{r.readers}</td>
                  <td>{r.active7}</td>
                  <td>{r.finished}</td>
                  <td>{r.avgProgress != null ? `${r.avgProgress}%` : "—"}</td>
                  <td className="whitespace-nowrap">{r.minutes >= 60 ? `${(r.minutes / 60).toFixed(1)} h` : `${r.minutes} min`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
