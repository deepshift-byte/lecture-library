import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentStudent } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Opens a notification: marks it read, then goes to what it points at. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await currentStudent();
  const base = new URL(req.url);
  if (!s) return Response.redirect(new URL("/", base), 303);
  const id = Number((await params).id);
  const [n] = Number.isInteger(id)
    ? await db
        .update(t.notifications)
        .set({ readAt: new Date() })
        .where(and(eq(t.notifications.id, id), eq(t.notifications.studentId, s.id)))
        .returning({ href: t.notifications.href })
    : [];
  const href = n?.href && n.href.startsWith("/") && !n.href.startsWith("//") ? n.href : "/learn/notifications";
  return Response.redirect(new URL(href, base), 303);
}
