import Link from "next/link";
import { isNull } from "drizzle-orm";
import { AuthShell } from "@/components/brand";
import { SignupForm } from "@/components/forms";
import { signup } from "../actions/auth";
import { db, t } from "@/db";

export const metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function Register() {
  const courses = await db.select({ name: t.courses.name, code: t.courses.code }).from(t.courses).where(isNull(t.courses.deletedAt));
  return (
    <AuthShell wide title="Create your student account" subtitle="Use your university registration number. You will sign in with it.">
      <SignupForm action={signup} courses={courses.map((c) => `${c.name} (${c.code})`)} />
      <p className="mt-5 text-sm text-slate-500">
        Already registered?{" "}
        <Link href="/" className="font-semibold text-brand-600 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
