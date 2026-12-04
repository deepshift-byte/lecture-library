import { requireStudent } from "@/lib/session";
import { updateProfile } from "@/app/actions/student";
import { createRecoveryCode, studentChangePassword } from "@/app/actions/auth";
import { RecoveryCodeCard } from "@/components/recovery";
import { MAX_SELF_RESETS } from "@/lib/password";
import { ActionForm, SubmitButton } from "@/components/client";
import { ChoiceField, Field, PasswordChangeForm } from "@/components/forms";
import { listLabels } from "@/lib/lists";
import { Alert, fmtDate, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ recovered?: string; reset?: string }> }) {
  const { recovered, reset } = await searchParams;
  const s = await requireStudent();
  const programs = await listLabels("program", s.program);
  return (
    <>
      <PageHeader title="My profile" description={`Registration number: ${s.regNo}`} />
      {reset === "email" && (
        <div className="mb-6">
          <Alert kind="success">Your password has been reset with the code from your email. Use your new password the next time you sign in.</Alert>
        </div>
      )}
      {recovered && (
        <div className="mb-6">
          <Alert kind="success">
            Your password has been reset and that recovery code is now used up ({Math.min(Number(recovered) || 0, MAX_SELF_RESETS)} of {MAX_SELF_RESETS} self-service resets used).
            {s.selfResets < MAX_SELF_RESETS ? " Create a new recovery code below." : " Next time, the administrator will reset it for you."}
          </Alert>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <section id="recovery" className="card p-6 lg:col-span-2">
          <h2 className="mb-3 font-semibold text-slate-900">Password recovery code</h2>
          <RecoveryCodeCard action={createRecoveryCode} hasCode={!!s.recoveryCodeHash} createdAt={s.recoveryCodeCreatedAt ? fmtDate(s.recoveryCodeCreatedAt) : null} remaining={Math.max(0, MAX_SELF_RESETS - s.selfResets)} />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Personal details</h2>
          <ActionForm action={updateProfile} className="space-y-4">
            <Field name="fullName" label="Full name" defaultValue={s.fullName} required />
            <Field name="course" label="Course" defaultValue={s.course} required />
            <ChoiceField name="program" label="Program" options={programs} defaultValue={s.program} required />
            <Field name="email" label="Email" type="email" defaultValue={s.email} required />
            <Field name="phone" label="Telephone" type="tel" defaultValue={s.phone} required />
            <SubmitButton pendingText="Saving…">Save details</SubmitButton>
          </ActionForm>
        </section>
        <section className="card p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Change password</h2>
          <PasswordChangeForm action={studentChangePassword} />
        </section>
      </div>
    </>
  );
}
