import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { Chat } from "@/components/chat";
import { sendAdminMessage } from "@/app/actions/comms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conversation" };

export default async function AdminConversation({ params }: { params: Promise<{ studentId: string }> }) {
  await requireAdmin();
  const id = (await params).studentId;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [s] = await db.select().from(t.students).where(eq(t.students.id, id));
  if (!s) notFound();
  const rows = await db.select().from(t.messages).where(eq(t.messages.studentId, id)).orderBy(asc(t.messages.createdAt)).limit(500);
  await db
    .update(t.messages)
    .set({ readAt: new Date() })
    .where(and(eq(t.messages.studentId, id), eq(t.messages.fromAdmin, false), isNull(t.messages.readAt)));
  return (
    <>
      <Link href="/admin/messages" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="h-4 w-4" /> All conversations
      </Link>
      <PageHeader
        title={s.fullName}
        description={
          <>
            {s.regNo} · {s.program} ·{" "}
            <Link href={`/admin/students/${s.id}`} className="text-brand-600 hover:underline">
              View profile
            </Link>
          </>
        }
      />
      <Chat
        messages={rows.map((m) => ({ id: m.id, mine: m.fromAdmin, body: m.body, createdAt: m.createdAt, readAt: m.readAt }))}
        action={sendAdminMessage}
        hidden={{ studentId: s.id }}
        empty="No messages yet. Write the first one below; the student will get a notification."
        placeholder={`Message ${s.fullName.split(" ")[0]}…`}
      />
    </>
  );
}
