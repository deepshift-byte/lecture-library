import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { BookOpen, ClipboardCheck, Download, PlayCircle, RotateCcw } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { chapterWithCourse } from "@/lib/content";
import { recordVideoView, startQuiz } from "@/app/actions/student";
import { VideoPlayer } from "@/components/video-player";
import { SubmitButton } from "@/components/client";
import { ScorePill } from "@/components/bits";
import { Alert, fmtDate } from "@/components/ui";
import { QUIZ_SIZE } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function ChapterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const s = await requireStudent();
  const id = Number((await params).id);
  const row = Number.isInteger(id) ? await chapterWithCourse(id) : null;
  if (!row) notFound();
  const { chapter: ch, course } = row;
  const [videos, notes, qCount, attempts, siblings] = await Promise.all([
    db
      .select()
      .from(t.videos)
      .where(and(eq(t.videos.chapterId, ch.id), isNull(t.videos.deletedAt)))
      .orderBy(asc(t.videos.sortOrder), asc(t.videos.id)),
    db
      .select({ id: t.documents.id, title: t.documents.title, pageCount: t.documents.pageCount })
      .from(t.documents)
      .where(and(eq(t.documents.chapterId, ch.id), eq(t.documents.kind, "notes"), isNull(t.documents.deletedAt), eq(t.documents.ready, true))),
    db.select({ n: sql<number>`count(*)::int` }).from(t.questions).where(eq(t.questions.chapterId, ch.id)),
    db
      .select()
      .from(t.quizAttempts)
      .where(and(eq(t.quizAttempts.chapterId, ch.id), eq(t.quizAttempts.studentId, s.id), isNotNull(t.quizAttempts.submittedAt)))
      .orderBy(desc(t.quizAttempts.submittedAt))
      .limit(10),
    db
      .select({ id: t.chapters.id, number: t.chapters.number })
      .from(t.chapters)
      .where(and(eq(t.chapters.courseId, course.id), isNull(t.chapters.deletedAt)))
      .orderBy(asc(t.chapters.number)),
  ]);
  const sel = Number((await searchParams).v);
  const video = videos.find((v) => v.id === sel) ?? videos[0];
  const bank = qCount[0]?.n ?? 0;
  const idx = siblings.findIndex((x) => x.id === ch.id);
  const prev = siblings[idx - 1];
  const next = siblings[idx + 1];
  const progress = notes.length
    ? await db
        .select()
        .from(t.readingProgress)
        .where(and(eq(t.readingProgress.studentId, s.id), eq(t.readingProgress.documentId, notes[0].id)))
    : [];

  return (
    <>
      <Link href={`/learn/courses/${course.id}`} className="text-sm text-brand-600 hover:underline">
        ← {course.code} {course.name}
      </Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
        Chapter {ch.number}: {ch.title}
      </h1>
      {ch.summary && <p className="mt-1 max-w-3xl text-sm text-slate-500">{ch.summary}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section>
          {video ? (
            <>
              <VideoPlayer youtubeId={video.youtubeId} onFirstPlay={recordVideoView.bind(null, video.id)} watermark={s.regNo} />
              <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{video.title}</h2>
                  {video.description && <p className="mt-1 text-sm text-slate-500">{video.description}</p>}
                </div>
                {video.downloadUrl && (
                  <a href={video.downloadUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                    <Download className="h-4 w-4" /> Download video
                  </a>
                )}
              </div>
              {videos.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {videos.map((v, i) => (
                    <Link key={v.id} href={`?v=${v.id}`} className={v.id === video.id ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
                      <PlayCircle className="h-4 w-4" /> Part {i + 1}
                    </Link>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-200 text-sm text-slate-500">The lecture video for this chapter has not been added yet.</div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <BookOpen className="h-5 w-5 text-brand-600" /> Chapter notes
            </div>
            {notes.length ? (
              <>
                <p className="mt-1 text-sm text-slate-500">
                  {notes[0].pageCount} pages{progress[0] ? ` · you stopped on page ${progress[0].lastPage}` : ""}
                </p>
                <Link href={`/read/${notes[0].id}`} className="btn-primary mt-3 w-full">
                  {progress[0] ? "Continue reading" : "Read notes"}
                </Link>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-500">Notes for this chapter will appear here.</p>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ClipboardCheck className="h-5 w-5 text-brand-600" /> Chapter quiz
            </div>
            {bank ? (
              <>
                <p className="mt-1 text-sm text-slate-500">
                  {Math.min(QUIZ_SIZE, bank)} random questions from a bank of {bank}. Retake as often as you like; results are instant.
                </p>
                <form action={startQuiz} className="mt-3">
                  <input type="hidden" name="chapterId" value={ch.id} />
                  <SubmitButton className="btn-primary w-full" pendingText="Preparing…">
                    {attempts.length ? (
                      <>
                        <RotateCcw className="h-4 w-4" /> Take the quiz again
                      </>
                    ) : (
                      "Start quiz"
                    )}
                  </SubmitButton>
                </form>
                {attempts.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {attempts.map((a) => (
                      <li key={a.id}>
                        <Link href={`/learn/attempt/${a.id}`} className="flex items-center justify-between gap-2 rounded-lg p-1.5 text-xs text-slate-500 hover:bg-slate-50">
                          {fmtDate(a.submittedAt)}
                          <ScorePill score={a.score ?? 0} total={a.total} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <div className="mt-2">
                <Alert>The quiz for this chapter is being prepared.</Alert>
              </div>
            )}
          </div>

          <div className="flex justify-between gap-2">
            {prev ? (
              <Link href={`/learn/chapters/${prev.id}`} className="btn-secondary btn-sm">
                ← Chapter {prev.number}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/learn/chapters/${next.id}`} className="btn-secondary btn-sm">
                Chapter {next.number} →
              </Link>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
