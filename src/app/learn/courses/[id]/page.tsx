import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { BookOpen, ChevronRight, ClipboardCheck, PlayCircle } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { courseChapters } from "@/lib/content";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireStudent();
  const id = Number((await params).id);
  const [c] = Number.isInteger(id) ? await db.select().from(t.courses).where(and(eq(t.courses.id, id), isNull(t.courses.deletedAt))) : [];
  if (!c) notFound();
  const chapters = await courseChapters(c.id, s.id);
  return (
    <>
      <Link href="/learn/courses" className="text-sm text-brand-600 hover:underline">
        ← All courses
      </Link>
      <div className="mt-2">
        <PageHeader title={c.name} description={c.code + (c.description ? ` · ${c.description}` : "")} />
      </div>
      {chapters.length === 0 && <Empty>No chapters yet.</Empty>}
      <div className="space-y-3">
        {chapters.map((ch) => (
          <Link key={ch.id} href={`/learn/chapters/${ch.id}`} className="card flex items-center gap-4 p-4 transition hover:border-brand-300">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">{ch.number}</div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900">{ch.title}</div>
              <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                <span className={`flex items-center gap-1 ${ch.videos ? "" : "opacity-40"}`}>
                  <PlayCircle className="h-3.5 w-3.5" /> {ch.videos ? `${ch.videos} video${ch.videos > 1 ? "s" : ""}` : "No video yet"}
                </span>
                <span className={`flex items-center gap-1 ${ch.notesId ? "" : "opacity-40"}`}>
                  <BookOpen className="h-3.5 w-3.5" /> {ch.notesId ? "Notes" : "Notes coming"}
                </span>
                <span className={`flex items-center gap-1 ${ch.questions ? "" : "opacity-40"}`}>
                  <ClipboardCheck className="h-3.5 w-3.5" /> {ch.questions ? `${ch.questions} questions` : "No quiz yet"}
                </span>
              </div>
            </div>
            {ch.best !== null && <Badge color={ch.best >= 70 ? "green" : ch.best >= 50 ? "amber" : "red"}>Best {ch.best}%</Badge>}
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
          </Link>
        ))}
      </div>
    </>
  );
}
