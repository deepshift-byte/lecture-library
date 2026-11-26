import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, ClipboardCheck, Lock, PlayCircle } from "lucide-react";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/forms";
import { studentLogin } from "./actions/auth";
import { currentStudent } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await currentStudent()) redirect("/learn");
  const s = await getSettings();
  const photo = s.hasCustomPhoto ? "/api/lecturer-photo" : "/lecturer.jpg";
  return (
    <main className="min-h-dvh bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex justify-center lg:justify-start">
          <Brand light />
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
          <section className="overflow-hidden rounded-2xl bg-white/10 text-white ring-1 ring-white/20 backdrop-blur">
            <div className="flex flex-col items-center gap-5 p-6 sm:flex-row sm:items-start sm:p-8">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo}
                alt={s.lecturer_name}
                width={160}
                height={200}
                className="h-48 w-40 shrink-0 rounded-2xl object-cover object-top shadow-xl ring-4 ring-white/30"
                draggable={false}
              />
              <div className="text-center sm:text-left">
                <p className="text-xs font-semibold uppercase tracking-widest text-brand-100">Your lecturer</p>
                <h1 className="mt-1 text-2xl font-bold">{s.lecturer_name}</h1>
                <p className="mt-1 text-sm text-brand-100">{s.lecturer_title}</p>
                <p className="mt-4 text-sm leading-relaxed text-white/90">{s.lecturer_bio}</p>
              </div>
            </div>
            <div className="flex gap-3 border-t border-white/15 bg-black/10 p-5 text-sm sm:px-8">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden />
              <p className="leading-relaxed">{s.access_notice}</p>
            </div>
            <ul className="grid grid-cols-3 gap-2 p-5 text-center text-xs sm:px-8">
              <li className="rounded-xl bg-white/10 p-3">
                <PlayCircle className="mx-auto mb-1 h-5 w-5" aria-hidden />
                Lecture videos
              </li>
              <li className="rounded-xl bg-white/10 p-3">
                <BookOpen className="mx-auto mb-1 h-5 w-5" aria-hidden />
                Notes & books
              </li>
              <li className="rounded-xl bg-white/10 p-3">
                <ClipboardCheck className="mx-auto mb-1 h-5 w-5" aria-hidden />
                Chapter quizzes
              </li>
            </ul>
          </section>

          <section className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900">Student sign in</h2>
            <p className="mt-1 text-sm text-slate-500">Sign in with your registration number.</p>
            <div className="mt-6">
              <LoginForm action={studentLogin} />
            </div>
            <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
              <Link href="/register" className="font-semibold text-brand-600 hover:underline">
                New student? Create an account
              </Link>
              <Link href="/forgot-password" className="text-slate-500 hover:underline">
                Forgot password?
              </Link>
            </div>
            <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
              <Link href="/admin/login" className="hover:underline">
                Administrator sign in
              </Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
