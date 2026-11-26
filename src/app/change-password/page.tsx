import { AuthShell } from "@/components/brand";
import { PasswordChangeForm } from "@/components/forms";
import { studentChangePassword } from "../actions/auth";
import { requireStudent } from "@/lib/session";

export const metadata = { title: "Choose a new password" };

export default async function StudentChangePassword() {
  const s = await requireStudent({ allowPasswordChange: true });
  return (
    <AuthShell title="Choose a new password" subtitle={s.mustChangePassword ? "Your password was reset by the administrator. Choose a new one to continue." : undefined}>
      <PasswordChangeForm action={studentChangePassword} needCurrent={!s.mustChangePassword} />
    </AuthShell>
  );
}
