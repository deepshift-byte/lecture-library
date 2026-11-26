import { and, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { currentStudent } from "@/lib/session";

export async function POST(req: Request) {
  const s = await currentStudent();
  if (!s) return new Response(null, { status: 401 });
  let body: { docId?: unknown; page?: unknown; seconds?: unknown };
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const docId = Number(body.docId);
  const page = Math.floor(Number(body.page));
  const seconds = Math.min(600, Math.max(0, Math.floor(Number(body.seconds) || 0)));
  if (!Number.isInteger(docId) || !Number.isInteger(page) || page < 1) return new Response(null, { status: 400 });
  const [d] = await db
    .select({ pageCount: t.documents.pageCount })
    .from(t.documents)
    .where(and(eq(t.documents.id, docId), isNull(t.documents.deletedAt)));
  if (!d) return new Response(null, { status: 404 });
  const p = Math.min(page, Math.max(1, d.pageCount));
  await db
    .insert(t.readingProgress)
    .values({ studentId: s.id, documentId: docId, lastPage: p, maxPage: p, secondsSpent: seconds })
    .onConflictDoUpdate({
      target: [t.readingProgress.studentId, t.readingProgress.documentId],
      set: {
        lastPage: p,
        maxPage: sql`greatest(${t.readingProgress.maxPage}, ${p})`,
        secondsSpent: sql`${t.readingProgress.secondsSpent} + ${seconds}`,
        lastReadAt: new Date(),
      },
    });
  return new Response(null, { status: 204 });
}
