import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { readingList } from "@/lib/content";
import { Progress } from "@/components/bits";
import { Empty, fmtDate, PageHeader } from "@/components/ui";
import { pct } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reading history" };

const dur = (s: number) => (s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

export default async function History() {
  const s = await requireStudent();
  const rows = await readingList(s.id, 200);
  return (
    <>
      <PageHeader title="Reading history" description="Everything you have opened, most recent first. Tap to continue where you stopped." />
      {rows.length === 0 && <Empty>You have not opened any book or notes yet.</Empty>}
      <div className="space-y-3">
        {rows.map(({ p, d }) => (
          <Link key={d.id} href={`/read/${d.id}`} className="card block p-4 transition hover:border-brand-300">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="font-semibold text-slate-900">{d.title}</div>
              <div className="text-xs text-slate-500">Last read {fmtDate(p.lastReadAt)}</div>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {d.kind === "book" ? "Book" : "Notes"} · stopped on page {p.lastPage} of {d.pageCount} · furthest page {p.maxPage} · {dur(p.secondsSpent)} reading · opened {p.openCount}×
            </div>
            <Progress className="mt-2" value={pct(p.maxPage, d.pageCount)} />
          </Link>
        ))}
      </div>
    </>
  );
}
