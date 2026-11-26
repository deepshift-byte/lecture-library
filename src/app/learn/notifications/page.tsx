import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Bell, BookOpen, Megaphone, MessageSquare, UserRound } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { Empty, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { markAllNotificationsRead } from "@/app/actions/comms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

const ICON = { announcement: Megaphone, message: MessageSquare, content: BookOpen, account: UserRound };
const fmt = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export default async function NotificationsPage() {
  const s = await requireStudent();
  const rows = await db.select().from(t.notifications).where(eq(t.notifications.studentId, s.id)).orderBy(desc(t.notifications.createdAt)).limit(100);
  const unread = rows.some((r) => !r.readAt);
  return (
    <>
      <PageHeader
        title="Notifications"
        description="Announcements, replies from your lecturer and new material."
        actions={
          unread && (
            <form action={markAllNotificationsRead}>
              <SubmitButton className="btn-secondary btn-sm">Mark all as read</SubmitButton>
            </form>
          )
        }
      />
      {rows.length === 0 ? (
        <Empty>
          <Bell className="mx-auto mb-2 h-6 w-6 text-slate-400" />
          You have no notifications yet.
        </Empty>
      ) : (
        <ul className="card divide-y divide-slate-100 overflow-hidden">
          {rows.map((n) => {
            const Icon = ICON[n.kind] ?? Bell;
            return (
              <li key={n.id}>
                <Link href={`/learn/n/${n.id}`} className={`flex gap-3 p-4 transition hover:bg-slate-50 ${n.readAt ? "" : "bg-brand-50/60"}`}>
                  <div className={`mt-0.5 rounded-full p-2 ${n.readAt ? "bg-slate-100 text-slate-500" : "bg-brand-600 text-white"}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`text-sm ${n.readAt ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                      <span className="shrink-0 text-xs text-slate-400">{fmt(n.createdAt)}</span>
                    </div>
                    {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{n.body}</p>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
