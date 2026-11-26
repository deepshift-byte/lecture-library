import Link from "next/link";
import { requireStudent } from "@/lib/session";
import { liveCourses } from "@/lib/content";
import { Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Courses" };

export default async function Courses() {
  await requireStudent();
  const courses = await liveCourses();
  return (
    <>
      <PageHeader title="Courses" description="Each chapter has its lecture video, notes and a quiz." />
      {courses.length === 0 && <Empty>No courses yet.</Empty>}
      <div className="grid gap-4 sm:grid-cols-2">
        {courses.map((c) => (
          <Link key={c.id} href={`/learn/courses/${c.id}`} className="card p-5 transition hover:border-brand-300 hover:shadow-md">
            <div className="text-xs font-semibold text-brand-600">{c.code}</div>
            <div className="mt-1 text-lg font-bold text-slate-900">{c.name}</div>
            {c.description && <p className="mt-1 text-sm text-slate-500">{c.description}</p>}
          </Link>
        ))}
      </div>
    </>
  );
}
