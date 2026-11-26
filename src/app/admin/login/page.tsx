import Link from "next/link";
import { AuthShell } from "@/components/brand";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field } from "@/components/forms";
import { adminLogin } from "../../actions/auth";

export const metadata = { title: "Administrator sign in" };

export default function AdminLogin() {
  return (
    <AuthShell title="Administrator sign in">
      <ActionForm action={adminLogin} className="space-y-4">
        <Field name="username" label="Username" required autoComplete="username" />
        <Field name="password" label="Password" type="password" required autoComplete="current-password" />
        <SubmitButton className="btn-primary w-full" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      <p className="mt-5 text-sm">
        <Link href="/" className="text-slate-500 hover:underline">
          Student sign in
        </Link>
      </p>
    </AuthShell>
  );
}
