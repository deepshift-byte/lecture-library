import { desc } from "drizzle-orm";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements" };

const fmtDate = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export default async function AnnouncementsPage() {
  await requireStudent();
  const rows = await db.select().from(t.announcements).orderBy(desc(t.announcements.pinned), desc(t.announcements.createdAt)).limit(100);
  return (
    <>
      <PageHeader title="Announcements" description="Notices from your lecturer." />
      {rows.length === 0 ? (
        <Empty>No announcements yet.</Empty>
      ) : (
        <ul className="space-y-3">
          {rows.map((a) => (
            <li key={a.id} className="card p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-slate-900">{a.title}</h2>
                {a.pinned && <Badge color="amber">Pinned</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{fmtDate(a.createdAt)}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{a.body}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
