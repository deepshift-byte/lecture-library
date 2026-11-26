"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, X } from "lucide-react";
import { StateMessage, type ActionState } from "./ui";

export function SubmitButton({ children, className = "btn-primary", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** A form bound to a server action that shows success / error messages. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  hideMessage,
}: {
  action: Action;
  children: React.ReactNode | ((state: ActionState) => React.ReactNode);
  className?: string;
  resetOnSuccess?: boolean;
  hideMessage?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {!hideMessage && (
        <div className="mb-3 empty:hidden">
          <StateMessage state={state} />
        </div>
      )}
      {typeof children === "function" ? children(state) : children}
    </form>
  );
}

/** Professional confirmation dialog before submitting a destructive or significant action. */
export function ConfirmAction({
  action,
  fields,
  label,
  title,
  message,
  confirmLabel = "Confirm",
  className = "btn-secondary btn-sm",
  danger,
  disabled,
}: {
  disabled?: boolean;
  action: Action;
  fields?: Record<string, string>;
  label: React.ReactNode;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  className?: string;
  danger?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state]);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} disabled={disabled}>
        {label}
      </button>
      {state && !open && (
        <div className="mt-2">
          <StateMessage state={state} />
        </div>
      )}
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/50"
      >
        <form action={formAction} className="p-5">
          {Object.entries(fields ?? {}).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Close">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2 text-sm text-slate-600">{message}</div>
          {state?.error && (
            <div className="mt-3">
              <StateMessage state={state} />
            </div>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <SubmitButton className={danger ? "btn-danger" : "btn-primary"}>{confirmLabel}</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Auto-submit a GET filter form when a select changes. */
export function AutoSubmitSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
