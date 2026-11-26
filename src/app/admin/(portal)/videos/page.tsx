import Link from "next/link";
import { sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { liveVideos, ytThumb } from "@/lib/content";
import { trashItem } from "@/app/actions/admin";
import { ConfirmAction } from "@/components/client";
import { Badge, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Videos" };

export default async function AdminVideos() {
  await requireAdmin();
  const [list, views] = await Promise.all([
    liveVideos(),
    db
      .select({ id: t.videoViews.videoId, students: sql<number>`count(*)::int`, plays: sql<number>`sum(${t.videoViews.views})::int` })
      .from(t.videoViews)
      .groupBy(t.videoViews.videoId),
  ]);
  const vmap = new Map(views.map((v) => [v.id, v]));
  return (
    <>
      <PageHeader
        title="Videos"
        description="Add, edit, delete and restore lecture videos. Deleted videos go to Trash."
        actions={
          <Link href="/admin/videos/new" className="btn-primary">
            <Plus className="h-4 w-4" /> Add video
          </Link>
        }
      />
      {list.length === 0 && <Empty>No videos yet.</Empty>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Video</th>
              <th>Category</th>
              <th>Watched by</th>
              <th>Download</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map(({ video: v, courseCode, chapterNumber }) => (
              <tr key={v.id}>
                <td>
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ytThumb(v.youtubeId)} alt="" className="hidden h-12 w-20 rounded object-cover sm:block" />
                    <div>
                      <Link href={`/admin/videos/${v.id}`} className="font-semibold text-brand-700 hover:underline">
                        {v.title}
                      </Link>
                      <div className="text-xs text-slate-500">{courseCode ? `${courseCode}${chapterNumber ? ` · Chapter ${chapterNumber}` : ""}` : "Not linked to a chapter"}</div>
                    </div>
                  </div>
                </td>
                <td>{v.category}</td>
                <td className="whitespace-nowrap text-xs">
                  {vmap.get(v.id)?.students ?? 0} students · {vmap.get(v.id)?.plays ?? 0} plays
                </td>
                <td>{v.downloadUrl ? <Badge color="green">yes</Badge> : <Badge>no</Badge>}</td>
                <td className="text-right">
                  <ConfirmAction
                    action={trashItem}
                    fields={{ kind: "video", id: String(v.id) }}
                    label="Delete"
                    title="Move this video to Trash?"
                    message="Students will no longer see it. You can restore it from Trash."
                    danger
                    className="btn-ghost btn-sm text-red-600"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
