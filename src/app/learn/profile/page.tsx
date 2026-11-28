import { requireStudent } from "@/lib/session";
import { updateProfile } from "@/app/actions/student";
import { studentChangePassword } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/client";
import { ChoiceField, Field, PasswordChangeForm } from "@/components/forms";
import { listLabels } from "@/lib/lists";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile" };

export default async function Profile() {
  const s = await requireStudent();
  const programs = await listLabels("program", s.program);
  return (
    <>
      <PageHeader title="My profile" description={`Registration number: ${s.regNo}`} />
      <div className="grid gap-6 lg:grid-cols-2">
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
