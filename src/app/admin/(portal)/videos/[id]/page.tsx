import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { VideoPlayer } from "@/components/video-player";
import { PageHeader } from "@/components/ui";
import { VideoForm } from "../../../video-form";

export default async function EditVideo({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const [v] = Number.isInteger(id) ? await db.select().from(t.videos).where(eq(t.videos.id, id)) : [];
  if (!v) notFound();
  return (
    <>
      <Link href="/admin/videos" className="text-sm text-brand-600 hover:underline">
        ← Videos
      </Link>
      <div className="mt-2">
        <PageHeader title="Edit video" description={v.deletedAt ? "This video is in Trash. Restore it from Trash to show it to students." : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <VideoForm v={v} />
        </div>
        <div>
          <VideoPlayer youtubeId={v.youtubeId} />
        </div>
      </div>
    </>
  );
}
