import { and, asc, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { Chat } from "@/components/chat";
import { sendStudentMessage } from "@/app/actions/comms";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages" };

export default async function MessagesPage() {
  const s = await requireStudent();
  const rows = await db.select().from(t.messages).where(eq(t.messages.studentId, s.id)).orderBy(asc(t.messages.createdAt)).limit(500);
  const now = new Date();
  await db
    .update(t.messages)
    .set({ readAt: now })
    .where(and(eq(t.messages.studentId, s.id), eq(t.messages.fromAdmin, true), isNull(t.messages.readAt)));
  await db
    .update(t.notifications)
    .set({ readAt: now })
    .where(and(eq(t.notifications.studentId, s.id), eq(t.notifications.kind, "message"), isNull(t.notifications.readAt)));
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Messages" description={`Private conversation with ${settings.lecturer_name || "your lecturer"}. Only you and the lecturer can see it.`} />
      <Chat
        messages={rows.map((m) => ({ id: m.id, mine: !m.fromAdmin, body: m.body, createdAt: m.createdAt, readAt: m.readAt }))}
        action={sendStudentMessage}
        empty="No messages yet. Ask a question about a lecture, a quiz or your account."
      />
    </>
  );
}
