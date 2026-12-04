"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Mail } from "lucide-react";
import { SubmitButton } from "./client";
import { Alert, type ActionState } from "./ui";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Lets a signed-in student create a recovery code. The code is shown once, here only. */
export function RecoveryCodeCard({ action, hasCode, createdAt, remaining }: { action: Action; hasCode: boolean; createdAt?: string | null; remaining: number }) {
  const [state, formAction] = useActionState(action, undefined);
  const [copied, setCopied] = useState(false);
  const code = typeof state?.data === "string" ? state.data : null;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        If you forget your password, you can reset it yourself on the “Forgot password” page with your registration number and a recovery code. Only you
        see the code, and it works once. You can reset your password this way up to 3 times; after that the administrator resets it for you.
      </p>
      <p className="text-sm font-medium text-slate-700">Self-service resets left: {remaining} of 3</p>
      {code ? (
        <div className="rounded-xl border-2 border-dashed border-brand-300 bg-brand-50 p-4 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Your recovery code</p>
          <p className="my-2 select-all font-mono text-2xl font-bold tracking-widest text-slate-900">{code}</p>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              navigator.clipboard?.writeText(code).then(() => setCopied(true), () => {});
            }}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
          <p className="mt-3 text-xs text-slate-600">
            Write it down or save it somewhere safe now. It will not be shown again. Do not share it: anyone with this code and your registration number
            can change your password.
          </p>
        </div>
      ) : remaining <= 0 ? (
        <Alert kind="info">You have used all 3 self-service resets. If you forget your password again, use “Forgot password” to ask the administrator.</Alert>
      ) : hasCode ? (
        <Alert kind="success">
          You have a recovery code{createdAt ? ` (created ${createdAt})` : ""}. If you have lost it, create a new one; the old one will stop working.
        </Alert>
      ) : (
        <Alert kind="warning">You do not have a recovery code yet. Create one now so you are never locked out.</Alert>
      )}
      {state?.error && <Alert kind="error">{state.error}</Alert>}
      {!code && remaining > 0 && (
        <form action={formAction}>
          <SubmitButton className={hasCode ? "btn-secondary" : "btn-primary"} pendingText="Creating…">
            <KeyRound className="h-4 w-4" /> {hasCode ? "Create a new code" : "Create my recovery code"}
          </SubmitButton>
        </form>
      )}
    </div>
  );
}

/**
 * Forgot password by email: step 1 emails a 6-digit code to the student's registered address,
 * step 2 sets the new password with that code. Opening the link in the email goes straight to step 2.
 */
export function EmailResetCard({ sendAction, resetAction, initialReg }: { sendAction: Action; resetAction: Action; initialReg?: string }) {
  // Remember which registration number a code went to, even if a later "send again" fails.
  const [sent, sendFormAction] = useActionState(async (prev: (ActionState & { sentReg?: string }) | undefined, fd: FormData) => {
    const r = await sendAction(undefined, fd);
    return { ...r, sentReg: r?.ok && typeof r.data === "string" ? r.data : prev?.sentReg };
  }, undefined);
  const [reset, resetFormAction] = useActionState(resetAction, undefined);
  const [haveCode, setHaveCode] = useState(Boolean(initialReg));
  const [regNo, setRegNo] = useState(initialReg ?? "");
  const step2 = haveCode || Boolean(sent?.sentReg);
  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
        <li>Enter your registration number and click “Email me a code”.</li>
        <li>Open the email we send to the address on your account and copy the 6-digit code.</li>
        <li>Enter the code and your new password below, then click “Reset my password”.</li>
      </ol>
      {!haveCode && (
        <form action={sendFormAction} className="space-y-3">
          {sent?.error && <Alert kind="error">{sent.error}</Alert>}
          {sent?.ok && <Alert kind="success">{sent.ok}</Alert>}
          <div>
            <label className="label" htmlFor="e-regNo">
              Registration number
            </label>
            <input id="e-regNo" name="regNo" className="input" required autoComplete="username" value={regNo} onChange={(e) => setRegNo(e.target.value)} />
          </div>
          <SubmitButton className={sent?.sentReg ? "btn-secondary w-full" : "btn-primary w-full"} pendingText="Sending…">
            <Mail className="h-4 w-4" /> {sent?.sentReg ? "Send a new code" : "Email me a code"}
          </SubmitButton>
          {!sent?.sentReg && (
            <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => setHaveCode(true)}>
              I already have a code from my email
            </button>
          )}
        </form>
      )}
      {step2 && (
        <form action={resetFormAction} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          {reset?.error && <Alert kind="error">{reset.error}</Alert>}
          {haveCode && (
            <div>
              <label className="label" htmlFor="c-regNo">
                Registration number
              </label>
              <input id="c-regNo" name="regNo" className="input" required autoComplete="username" value={regNo} onChange={(e) => setRegNo(e.target.value)} />
            </div>
          )}
          {!haveCode && <input type="hidden" name="regNo" value={sent?.sentReg ?? regNo} />}
          <div>
            <label className="label" htmlFor="e-code">
              6-digit code from your email
            </label>
            <input
              id="e-code"
              name="code"
              className="input font-mono text-lg tracking-[0.4em]"
              required
              inputMode="numeric"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              placeholder="000000"
              autoComplete="one-time-code"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="e-password">
                New password
              </label>
              <input id="e-password" name="password" type="password" className="input" required minLength={6} autoComplete="new-password" />
            </div>
            <div>
              <label className="label" htmlFor="e-confirm">
                Confirm new password
              </label>
              <input id="e-confirm" name="confirm" type="password" className="input" required minLength={6} autoComplete="new-password" />
            </div>
          </div>
          <SubmitButton className="btn-primary w-full" pendingText="Resetting…">
            Reset my password
          </SubmitButton>
          {haveCode && (
            <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => setHaveCode(false)}>
              I need a new code
            </button>
          )}
        </form>
      )}
    </div>
  );
}
