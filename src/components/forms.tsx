"use client";

import { ActionForm, SubmitButton } from "./client";
import { FieldError, type ActionState } from "./ui";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function Field({
  name,
  label,
  type = "text",
  state,
  ...rest
}: { name: string; label: string; type?: string; state?: ActionState } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} type={type} className="input" {...rest} />
      <FieldError state={state} name={name} />
    </div>
  );
}

export function LoginForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <Field name="regNo" label="Registration number" autoComplete="username" required placeholder="e.g. 2024/BCS/001" />
      <Field name="password" label="Password" type="password" autoComplete="current-password" required />
      <SubmitButton className="btn-primary w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </ActionForm>
  );
}

export function SignupForm({ action, courses, programs = [] }: { action: Action; courses: string[]; programs?: string[] }) {
  return (
    <ActionForm action={action} className="grid gap-4 sm:grid-cols-2">
      {(state) => (
        <>
          <Field state={state} name="regNo" label="Registration number" required autoComplete="username" />
          <Field state={state} name="fullName" label="Full name" required autoComplete="name" />
          <div>
            <label className="label" htmlFor="course">
              Course
            </label>
            <input id="course" name="course" className="input" list="course-list" required />
            <datalist id="course-list">
              {courses.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <FieldError state={state} name="course" />
          </div>
          <ChoiceField state={state} name="program" label="Program" options={programs} required placeholder="e.g. BCS, DCS, BIT" />
          <Field state={state} name="email" label="Email" type="email" required autoComplete="email" />
          <Field state={state} name="phone" label="Telephone number" type="tel" required autoComplete="tel" placeholder="+256 7…" />
          <Field state={state} name="password" label="Password" type="password" required minLength={6} autoComplete="new-password" />
          <Field state={state} name="confirm" label="Confirm password" type="password" required minLength={6} autoComplete="new-password" />
          <div className="sm:col-span-2">
            <SubmitButton className="btn-primary w-full" pendingText="Creating account…">
              Create account
            </SubmitButton>
          </div>
        </>
      )}
    </ActionForm>
  );
}

export function PasswordChangeForm({ action, needCurrent = true, username }: { action: Action; needCurrent?: boolean; username?: string }) {
  return (
    <ActionForm action={action} className="space-y-4" resetOnSuccess>
      {username !== undefined && <Field name="username" label="Admin username" defaultValue={username} required />}
      {needCurrent && <Field name="current" label="Current password" type="password" required autoComplete="current-password" />}
      <Field name="password" label="New password" type="password" required minLength={6} autoComplete="new-password" />
      <Field name="confirm" label="Confirm new password" type="password" required minLength={6} autoComplete="new-password" />
      <SubmitButton pendingText="Saving…">Change password</SubmitButton>
    </ActionForm>
  );
}

/** A dropdown of admin-managed choices; falls back to a text box when the list is empty. */
export function ChoiceField({
  name,
  label,
  options,
  defaultValue,
  required,
  placeholder,
  state,
  emptyLabel,
}: {
  name: string;
  label: string;
  options: string[];
  defaultValue?: string | null;
  required?: boolean;
  placeholder?: string;
  state?: ActionState;
  emptyLabel?: string;
}) {
  if (options.length === 0) return <Field state={state} name={name} label={label} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} />;
  return (
    <div>
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <select id={name} name={name} className="input" defaultValue={defaultValue ?? ""} required={required}>
        {(!required || !defaultValue) && <option value="">{emptyLabel ?? "Choose…"}</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <FieldError state={state} name={name} />
    </div>
  );
}
