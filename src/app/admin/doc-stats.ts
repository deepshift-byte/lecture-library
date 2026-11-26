import "server-only";
import { sql } from "drizzle-orm";
import { db, t } from "@/db";

/** Per-document reading statistics. */
export async function docStats(kind?: "book" | "notes") {
  return db
    .select({
      id: t.documents.id,
      title: t.documents.title,
      kind: t.documents.kind,
      author: t.documents.author,
      category: t.documents.category,
      pageCount: t.documents.pageCount,
      ready: t.documents.ready,
      createdAt: t.documents.createdAt,
      readers: sql<number>`count(${t.readingProgress.studentId})::int`,
      active7: sql<number>`count(*) filter (where ${t.readingProgress.lastReadAt} > now() - interval '7 days')::int`,
      finished: sql<number>`count(*) filter (where ${t.readingProgress.maxPage} >= ${t.documents.pageCount} and ${t.documents.pageCount} > 0)::int`,
      avgProgress: sql<number | null>`round(avg(${t.readingProgress.maxPage} * 100.0 / nullif(${t.documents.pageCount},0)))::int`,
      minutes: sql<number>`coalesce(sum(${t.readingProgress.secondsSpent}),0)::int / 60`,
    })
    .from(t.documents)
    .leftJoin(t.readingProgress, sql`${t.readingProgress.documentId} = ${t.documents.id}`)
    .where(sql`${t.documents.deletedAt} is null ${kind ? sql`and ${t.documents.kind} = ${kind}` : sql``}`)
    .groupBy(t.documents.id)
    .orderBy(sql`count(${t.readingProgress.studentId}) desc`, t.documents.title);
}
