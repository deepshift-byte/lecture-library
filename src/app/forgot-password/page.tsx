import Link from "next/link";
import { AuthShell } from "@/components/brand";
import { ActionForm, SubmitButton } from "@/components/client";
import { forgotPassword } from "../actions/auth";

export const metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Send a reset request. The administrator will reset your password and contact you with a temporary one. You will choose a new password when you sign in."
    >
      <ActionForm action={forgotPassword} className="space-y-4" resetOnSuccess>
        <div>
          <label className="label" htmlFor="regNo">
            Registration number
          </label>
          <input id="regNo" name="regNo" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="contact">
            Phone number or email to contact you
          </label>
          <input id="contact" name="contact" className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="note">
            Message (optional)
          </label>
          <textarea id="note" name="note" rows={2} className="input" maxLength={500} />
        </div>
        <SubmitButton className="btn-primary w-full" pendingText="Sending…">
          Send reset request
        </SubmitButton>
      </ActionForm>
      <p className="mt-5 text-sm">
        <Link href="/" className="font-semibold text-brand-600 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
