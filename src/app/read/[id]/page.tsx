import { notFound, redirect } from "next/navigation";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { viewer } from "@/lib/session";
import { Reader } from "@/components/reader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reader" };

export default async function ReadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ p?: string }> }) {
  const v = await viewer();
  if (!v) redirect("/");
  if (v.kind === "student" && v.student.mustChangePassword) redirect("/change-password");
  const id = Number((await params).id);
  const [d] = Number.isInteger(id)
    ? await db
        .select()
        .from(t.documents)
        .where(and(eq(t.documents.id, id), v.kind === "student" ? isNull(t.documents.deletedAt) : undefined))
    : [];
  if (!d || (v.kind === "student" && !d.ready)) notFound();
  let start = Number((await searchParams).p) || 1;
  let watermark = "ADMIN PREVIEW";
  if (v.kind === "student") {
    const s = v.student;
    watermark = `${s.fullName} · ${s.regNo}`;
    const [p] = await db
      .select()
      .from(t.readingProgress)
      .where(and(eq(t.readingProgress.studentId, s.id), eq(t.readingProgress.documentId, d.id)));
    if (p) {
      start = p.lastPage;
      await db
        .update(t.readingProgress)
        .set({ openCount: sql`${t.readingProgress.openCount} + 1`, lastReadAt: new Date() })
        .where(and(eq(t.readingProgress.studentId, s.id), eq(t.readingProgress.documentId, d.id)));
    } else {
      await db.insert(t.readingProgress).values({ studentId: s.id, documentId: d.id }).onConflictDoNothing();
    }
  }
  const back = v.kind === "admin" ? "/admin/library" : d.chapterId ? `/learn/chapters/${d.chapterId}` : "/learn/library";
  return <Reader docId={d.id} title={d.title} pageCount={d.pageCount} startPage={start} watermark={watermark} backHref={back} track={v.kind === "student"} />;
}
