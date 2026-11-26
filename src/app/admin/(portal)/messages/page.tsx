import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { preview } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

const fmt = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export default async function AdminMessages({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const last = db
    .select({
      studentId: t.messages.studentId,
      lastAt: sql<Date>`max(${t.messages.createdAt})`.as("last_at"),
      unread: sql<number>`count(*) filter (where ${t.messages.fromAdmin} = false and ${t.messages.readAt} is null)::int`.as("unread"),
    })
    .from(t.messages)
    .groupBy(t.messages.studentId)
    .as("last");
  const rows = await db
    .select({ s: t.students, lastAt: last.lastAt, unread: last.unread })
    .from(last)
    .innerJoin(t.students, eq(t.students.id, last.studentId))
    .orderBy(desc(last.unread), desc(last.lastAt))
    .limit(300);
  const ids = rows.map((r) => r.s.id);
  const latest = ids.length
    ? await db
        .selectDistinctOn([t.messages.studentId], { studentId: t.messages.studentId, body: t.messages.body, fromAdmin: t.messages.fromAdmin })
        .from(t.messages)
        .where(sql`${t.messages.studentId} in ${ids}`)
        .orderBy(t.messages.studentId, desc(t.messages.createdAt))
    : [];
  const snippet = new Map(latest.map((l) => [l.studentId, (l.fromAdmin ? "You: " : "") + preview(l.body, 90)]));
  const shown = q ? rows.filter((r) => `${r.s.fullName} ${r.s.regNo}`.toLowerCase().includes(q.toLowerCase())) : rows;
  return (
    <>
      <PageHeader
        title="Messages"
        description="Private conversations with students. To start one, open a student's profile and choose Message."
        actions={
          <form className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Search name or reg. no." className="input w-56" />
          </form>
        }
      />
      {shown.length === 0 ? (
        <Empty>{q ? "No conversations match." : "No messages yet. Students can write to you from their Messages page."}</Empty>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {shown.map(({ s, lastAt, unread }) => (
            <li key={s.id}>
              <Link href={`/admin/messages/${s.id}`} className={`flex items-center gap-3 p-4 hover:bg-slate-50 ${unread ? "bg-brand-50/60" : ""}`}>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{s.fullName.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className={`truncate text-sm ${unread ? "font-semibold text-slate-900" : "text-slate-800"}`}>
                      {s.fullName} <span className="font-normal text-slate-400">· {s.regNo}</span>
                    </p>
                    <span className="shrink-0 text-xs text-slate-400">{fmt(new Date(lastAt))}</span>
                  </div>
                  <p className="truncate text-sm text-slate-500">{snippet.get(s.id)}</p>
                </div>
                {unread > 0 && <Badge color="red">{unread} new</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
