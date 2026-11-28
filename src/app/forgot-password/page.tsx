import Link from "next/link";
import { AuthShell } from "@/components/brand";
import { ActionForm, SubmitButton } from "@/components/client";
import { forgotPassword, resetWithRecoveryCode } from "../actions/auth";

export const metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Reset it yourself now with your recovery code, or ask the administrator."
    >
      <section className="mb-6">
        <h2 className="mb-1 font-semibold text-slate-900">I have a recovery code</h2>
        <p className="mb-4 text-sm text-slate-500">You created it on your Profile page. Each code works once, and you can reset this way up to 3 times.</p>
        <ActionForm action={resetWithRecoveryCode} className="space-y-4">
          <div>
            <label className="label" htmlFor="r-regNo">
              Registration number
            </label>
            <input id="r-regNo" name="regNo" className="input" required autoComplete="username" />
          </div>
          <div>
            <label className="label" htmlFor="code">
              Recovery code
            </label>
            <input id="code" name="code" className="input font-mono uppercase tracking-widest" required placeholder="XXXX-XXXX-XXXX" autoComplete="one-time-code" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="password">
                New password
              </label>
              <input id="password" name="password" type="password" className="input" required minLength={6} autoComplete="new-password" />
            </div>
            <div>
              <label className="label" htmlFor="confirm">
                Confirm new password
              </label>
              <input id="confirm" name="confirm" type="password" className="input" required minLength={6} autoComplete="new-password" />
            </div>
          </div>
          <SubmitButton className="btn-primary w-full" pendingText="Resetting…">
            Reset my password
          </SubmitButton>
        </ActionForm>
      </section>
      <hr className="mb-6 border-slate-200" />
      <h2 className="mb-1 font-semibold text-slate-900">No code? Ask the administrator</h2>
      <p className="mb-4 text-sm text-slate-500">The administrator will reset your password and contact you with a temporary one. You will choose a new password when you sign in.</p>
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
