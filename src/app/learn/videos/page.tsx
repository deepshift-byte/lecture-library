import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { liveVideos, ytThumb } from "@/lib/content";
import { VideoCard } from "@/components/bits";
import { Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Videos" };

export default async function Videos({ searchParams }: { searchParams: Promise<{ c?: string; q?: string }> }) {
  await requireStudent();
  const { c, q } = await searchParams;
  const all = await liveVideos();
  const categories = [...new Set(all.map((v) => v.video.category))];
  const needle = (q ?? "").trim().toLowerCase();
  const list = all.filter((v) => (!c || v.video.category === c) && (!needle || v.video.title.toLowerCase().includes(needle)));
  const groups = new Map<string, typeof list>();
  for (const v of list) groups.set(v.video.category, [...(groups.get(v.video.category) ?? []), v]);
  return (
    <>
      <PageHeader title="Lecture videos" description="Watch as many times as you need." />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          <Link href="/learn/videos" className={!c ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
            All
          </Link>
          {categories.map((cat) => (
            <Link key={cat} href={`/learn/videos?c=${encodeURIComponent(cat)}`} className={c === cat ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>
              {cat}
            </Link>
          ))}
        </div>
        <form className="sm:ml-auto">
          {c && <input type="hidden" name="c" value={c} />}
          <input name="q" defaultValue={q} placeholder="Search videos…" className="input sm:w-56" />
        </form>
      </div>
      {list.length === 0 && <Empty>No videos found.</Empty>}
      {[...groups].map(([cat, vids]) => (
        <section key={cat} className="mb-8">
          <h2 className="mb-3 text-lg font-bold text-slate-900">{cat}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {vids.map(({ video, chapterNumber }) => (
              <VideoCard
                key={video.id}
                id={video.id}
                title={video.title}
                thumb={ytThumb(video.youtubeId)}
                meta={chapterNumber ? `Chapter ${chapterNumber}${video.downloadUrl ? " · downloadable" : ""}` : video.downloadUrl ? "Downloadable" : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
