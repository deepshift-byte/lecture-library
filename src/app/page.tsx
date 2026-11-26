import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/forms";
import { studentLogin } from "./actions/auth";
import { currentStudent } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (await currentStudent()) redirect("/learn");
  const s = await getSettings();
  return (
    <main className="flex min-h-dvh items-center bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Brand light />
        </div>
        <section className="card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Student sign in</h1>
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
          <div className="mt-6 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>{s.access_notice}</p>
          </div>
          <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
            <Link href="/admin/login" className="hover:underline">
              Administrator sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
