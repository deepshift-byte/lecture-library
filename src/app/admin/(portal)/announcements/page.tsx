import { desc } from "drizzle-orm";
import { Pin } from "lucide-react";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/client";
import { deleteAnnouncement, postAnnouncement, togglePinAnnouncement } from "@/app/actions/comms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Announcements" };

const fmt = (d: Date) => d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export default async function AdminAnnouncements() {
  await requireAdmin();
  const rows = await db.select().from(t.announcements).orderBy(desc(t.announcements.pinned), desc(t.announcements.createdAt)).limit(200);
  return (
    <>
      <PageHeader title="Announcements" description="Post a notice to every student. It appears on their home page and in their notifications." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="card h-fit p-5">
          <h2 className="mb-4 font-semibold text-slate-900">New announcement</h2>
          <ActionForm action={postAnnouncement} resetOnSuccess className="space-y-4">
            <div>
              <label className="label" htmlFor="title">
                Title
              </label>
              <input id="title" name="title" required maxLength={200} className="input" placeholder="e.g. Quiz for Chapter 3 is open" />
            </div>
            <div>
              <label className="label" htmlFor="body">
                Message
              </label>
              <textarea id="body" name="body" required rows={6} maxLength={5000} className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="pinned" className="h-4 w-4" /> Pin to the top
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="notify" value="off" className="h-4 w-4" /> Post quietly (no notification)
            </label>
            <SubmitButton pendingText="Posting…">Post announcement</SubmitButton>
          </ActionForm>
        </section>
        <section>
          {rows.length === 0 ? (
            <Empty>No announcements yet.</Empty>
          ) : (
            <ul className="space-y-3">
              {rows.map((a) => (
                <li key={a.id} className="card p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{a.title}</h3>
                    {a.pinned && <Badge color="amber">Pinned</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{fmt(a.createdAt)}</p>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{a.body}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <ActionForm action={togglePinAnnouncement} hideMessage>
                      <input type="hidden" name="id" value={a.id} />
                      <SubmitButton className="btn-secondary btn-sm">
                        <Pin className="h-3.5 w-3.5" /> {a.pinned ? "Unpin" : "Pin"}
                      </SubmitButton>
                    </ActionForm>
                    <ConfirmAction
                      action={deleteAnnouncement}
                      fields={{ id: String(a.id) }}
                      label="Delete"
                      title="Delete this announcement?"
                      message="It will disappear for all students. Notifications already sent stay in their list."
                      confirmLabel="Delete"
                      danger
                      className="btn-ghost btn-sm text-red-600"
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
