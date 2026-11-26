import Link from "next/link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { BookCover, Progress } from "@/components/bits";
import { Empty, PageHeader } from "@/components/ui";
import { pct } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Library" };

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const s = await requireStudent();
  const { tab = "books", q } = await searchParams;
  const kind = tab === "notes" ? "notes" : "book";
  const docs = await db
    .select({ d: t.documents, code: t.courses.code, chapter: t.chapters.number, lastPage: t.readingProgress.lastPage, maxPage: t.readingProgress.maxPage })
    .from(t.documents)
    .leftJoin(t.courses, eq(t.courses.id, t.documents.courseId))
    .leftJoin(t.chapters, eq(t.chapters.id, t.documents.chapterId))
    .leftJoin(t.readingProgress, and(eq(t.readingProgress.documentId, t.documents.id), eq(t.readingProgress.studentId, s.id)))
    .where(and(eq(t.documents.kind, kind), isNull(t.documents.deletedAt), eq(t.documents.ready, true)))
    .orderBy(asc(t.courses.code), asc(t.chapters.number), asc(t.documents.title));
  const needle = (q ?? "").trim().toLowerCase();
  const list = docs.filter((x) => !needle || x.d.title.toLowerCase().includes(needle) || (x.d.author ?? "").toLowerCase().includes(needle));
  return (
    <>
      <PageHeader title="Library" description="Books and notes open in the platform's reader, and it remembers where you stopped." />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2">
          <Link href="/learn/library?tab=books" className={kind === "book" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
            Self-help books
          </Link>
          <Link href="/learn/library?tab=notes" className={kind === "notes" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
            Class notes
          </Link>
        </div>
        <form className="sm:ml-auto">
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={q} placeholder="Search…" className="input sm:w-56" />
        </form>
      </div>
      {list.length === 0 && <Empty>Nothing here yet.</Empty>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {list.map(({ d, code, chapter, lastPage, maxPage }) => (
          <Link key={d.id} href={`/read/${d.id}`} className="group">
            <div className="transition group-hover:-translate-y-0.5">
              <BookCover title={d.title} author={d.author ?? (code ? `${code}${chapter ? ` · Chapter ${chapter}` : ""}` : null)} kind={d.kind} />
            </div>
            <div className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">{d.title}</div>
            <div className="text-xs text-slate-500">{lastPage ? `Page ${lastPage} of ${d.pageCount}` : `${d.pageCount} pages`}</div>
            {maxPage ? <Progress className="mt-1" value={pct(maxPage, d.pageCount)} /> : null}
          </Link>
        ))}
      </div>
    </>
  );
}
