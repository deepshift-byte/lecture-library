import { AuthShell } from "@/components/brand";
import { PasswordChangeForm } from "@/components/forms";
import { Alert } from "@/components/ui";
import { adminChangePassword } from "../../actions/auth";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Set admin password" };

export default async function AdminChangePassword() {
  const a = await requireAdmin({ allowPasswordChange: true });
  return (
    <AuthShell title="Set your admin password" subtitle="You are using the initial password. Choose your own before continuing.">
      <div className="mb-4">
        <Alert kind="warning">Keep this password private. Anyone with it can manage all content and student accounts.</Alert>
      </div>
      <PasswordChangeForm action={adminChangePassword} username={a.username} />
    </AuthShell>
  );
}
