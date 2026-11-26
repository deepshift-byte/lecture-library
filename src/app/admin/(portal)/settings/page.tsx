import { requireAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { adminChangePassword } from "@/app/actions/auth";
import { resetPhoto, saveProfileSettings } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/client";
import { Field, PasswordChangeForm } from "@/components/forms";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const a = await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <h2 className="mb-1 font-semibold text-slate-900">Login page</h2>
          <p className="mb-4 text-sm text-slate-500">Your photo and the text students see before they sign in.</p>
          <div className="mb-4 flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.hasCustomPhoto ? "/api/lecturer-photo" : "/lecturer.jpg"} alt="" className="h-24 w-20 rounded-xl object-cover object-top" />
            {s.hasCustomPhoto && (
              <ActionForm action={resetPhoto}>
                <SubmitButton className="btn-ghost btn-sm">Use original photo</SubmitButton>
              </ActionForm>
            )}
          </div>
          <ActionForm action={saveProfileSettings} className="space-y-3">
            <div>
              <label className="label" htmlFor="photo">
                New photo (optional, JPG/PNG, under 1.5 MB)
              </label>
              <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="input" />
            </div>
            <Field name="lecturer_name" label="Name" defaultValue={s.lecturer_name} required />
            <Field name="lecturer_title" label="Title" defaultValue={s.lecturer_title} required />
            <div>
              <label className="label" htmlFor="lecturer_bio">
                About me
              </label>
              <textarea id="lecturer_bio" name="lecturer_bio" rows={6} className="input" defaultValue={s.lecturer_bio} required />
            </div>
            <div>
              <label className="label" htmlFor="access_notice">
                Access notice
              </label>
              <textarea id="access_notice" name="access_notice" rows={3} className="input" defaultValue={s.access_notice} required />
            </div>
            <SubmitButton pendingText="Saving…">Save login page</SubmitButton>
          </ActionForm>
        </section>
        <section className="card h-fit p-6">
          <h2 className="mb-4 font-semibold text-slate-900">Admin username & password</h2>
          <PasswordChangeForm action={adminChangePassword} username={a.username} />
        </section>
      </div>
    </>
  );
}
