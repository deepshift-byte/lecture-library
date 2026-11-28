"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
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
