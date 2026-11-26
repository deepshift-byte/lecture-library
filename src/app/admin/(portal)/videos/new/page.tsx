import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/ui";
import { VideoForm } from "../../../video-form";

export const metadata = { title: "Add video" };

export default async function NewVideo({ searchParams }: { searchParams: Promise<{ chapter?: string }> }) {
  await requireAdmin();
  const chapter = Number((await searchParams).chapter) || undefined;
  return (
    <>
      <Link href="/admin/videos" className="text-sm text-brand-600 hover:underline">
        ← Videos
      </Link>
      <div className="mt-2">
        <PageHeader title="Add a video" description="Paste the YouTube link. Tip: set the video to Unlisted on YouTube so it does not appear in YouTube search." />
      </div>
      <div className="card max-w-2xl p-6">
        <VideoForm chapterId={chapter} />
      </div>
    </>
  );
}
