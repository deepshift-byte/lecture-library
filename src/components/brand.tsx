import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { SITE_NAME } from "@/lib/site";

export function Brand({ href = "/", light }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`flex items-center gap-2 font-bold tracking-tight ${light ? "text-white" : "text-brand-900"}`}>
      <span className={`rounded-lg p-1.5 ${light ? "bg-white/15" : "bg-brand-600 text-white"}`}>
        <GraduationCap className="h-5 w-5" aria-hidden />
      </span>
      {SITE_NAME}
    </Link>
  );
}

export function AuthShell({ title, subtitle, children, wide }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-10">
      <div className="mb-6">
        <Brand light />
      </div>
      <div className={`card w-full ${wide ? "max-w-2xl" : "max-w-md"} p-6 sm:p-8`}>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
