import Link from "next/link";
import { BookOpen, PlayCircle } from "lucide-react";
import { pct } from "@/lib/util";

export function Progress({ value, className = "" }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${v >= 100 ? "bg-emerald-500" : "bg-brand-500"}`} style={{ width: `${v}%` }} />
    </div>
  );
}

export function VideoCard({ id, title, thumb, meta }: { id: number; title: string; thumb: string; meta?: React.ReactNode }) {
  return (
    <Link href={`/learn/videos/${id}`} className="card group block overflow-hidden transition hover:border-brand-300 hover:shadow-md">
      <div className="relative aspect-video bg-slate-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
        <span className="absolute inset-0 flex items-center justify-center bg-black/10 opacity-90 transition group-hover:bg-black/25">
          <PlayCircle className="h-12 w-12 text-white drop-shadow" />
        </span>
      </div>
      <div className="p-3">
        <div className="line-clamp-2 text-sm font-semibold text-slate-900">{title}</div>
        {meta && <div className="mt-1 text-xs text-slate-500">{meta}</div>}
      </div>
    </Link>
  );
}

export function BookCover({ title, author, kind }: { title: string; author?: string | null; kind: "notes" | "book" }) {
  const hue = [...title].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div
      className="flex aspect-[3/4] flex-col justify-between rounded-lg p-3 text-white shadow-md"
      style={{ background: `linear-gradient(150deg, hsl(${hue} 55% 38%), hsl(${(hue + 40) % 360} 60% 22%))` }}
    >
      <BookOpen className="h-5 w-5 opacity-70" />
      <div>
        <div className="line-clamp-4 text-sm font-bold leading-snug">{title}</div>
        {author && <div className="mt-1 line-clamp-1 text-[11px] opacity-80">{author}</div>}
        <div className="mt-2 text-[10px] uppercase tracking-wider opacity-70">{kind === "book" ? "Book" : "Notes"}</div>
      </div>
    </div>
  );
}

export function ScorePill({ score, total }: { score: number; total: number }) {
  const p = pct(score, total);
  const c = p >= 70 ? "bg-emerald-100 text-emerald-800" : p >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
  return (
    <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${c}`}>
      {score}/{total} · {p}%
    </span>
  );
}
