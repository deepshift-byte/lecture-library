import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { Download } from "lucide-react";
import { db, t } from "@/db";
import { requireStudent } from "@/lib/session";
import { recordVideoView } from "@/app/actions/student";
import { VideoPlayer } from "@/components/video-player";

export const dynamic = "force-dynamic";

export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireStudent();
  const id = Number((await params).id);
  const [v] = Number.isInteger(id) ? await db.select().from(t.videos).where(and(eq(t.videos.id, id), isNull(t.videos.deletedAt))) : [];
  if (!v) notFound();
  return (
    <>
      <Link href={`/learn/videos?c=${encodeURIComponent(v.category)}`} className="text-sm text-brand-600 hover:underline">
        ← {v.category}
      </Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold tracking-tight text-slate-900">{v.title}</h1>
      <div className="max-w-4xl">
        <VideoPlayer youtubeId={v.youtubeId} onFirstPlay={recordVideoView.bind(null, v.id)} watermark={s.regNo} />
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          {v.description ? <p className="text-sm text-slate-600">{v.description}</p> : <span />}
          <div className="flex gap-2">
            {v.chapterId && (
              <Link href={`/learn/chapters/${v.chapterId}`} className="btn-secondary btn-sm">
                Chapter notes & quiz
              </Link>
            )}
            {v.downloadUrl && (
              <a href={v.downloadUrl} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                <Download className="h-4 w-4" /> Download
              </a>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
