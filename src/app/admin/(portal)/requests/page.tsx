import Link from "next/link";
import { desc, eq, ne } from "drizzle-orm";
import { db, t } from "@/db";
import { requireAdmin } from "@/lib/session";
import { rejectResetRequest, resetStudentPassword } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/client";
import { Alert, Badge, Empty, fmtDate, PageHeader } from "@/components/ui";
import { ContactLinks } from "../../contact-links";

export const metadata = { title: "Password requests" };

export default async function Requests() {
  await requireAdmin();
  const pending = await db
    .select({ r: t.passwordResetRequests, s: t.students })
    .from(t.passwordResetRequests)
    .leftJoin(t.students, eq(t.students.regNo, t.passwordResetRequests.regNo))
    .where(eq(t.passwordResetRequests.status, "pending"))
    .orderBy(desc(t.passwordResetRequests.createdAt));
  const past = await db
    .select()
    .from(t.passwordResetRequests)
    .where(ne(t.passwordResetRequests.status, "pending"))
    .orderBy(desc(t.passwordResetRequests.createdAt))
    .limit(30);
  const contactLooksLikeEmail = (c: string) => c.includes("@");
  return (
    <>
      <PageHeader title="Forgotten password requests" description="Reset the password, then send the temporary password to the student by call, WhatsApp or email." />
      {pending.length === 0 ? (
        <Empty>No pending requests.</Empty>
      ) : (
        <div className="space-y-4">
          {pending.map(({ r, s }) => (
            <div key={r.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">
                    {s ? (
                      <Link href={`/admin/students/${s.id}`} className="hover:underline">
                        {s.fullName}
                      </Link>
                    ) : (
                      "Unknown student"
                    )}{" "}
                    <span className="text-slate-500">{r.regNo}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Requested {fmtDate(r.createdAt)} · contact given: <b>{r.contact}</b>
                  </div>
                  {r.note && <p className="mt-2 text-sm text-slate-600">“{r.note}”</p>}
                </div>
                <ContactLinks phone={contactLooksLikeEmail(r.contact) ? s?.phone : r.contact} email={contactLooksLikeEmail(r.contact) ? r.contact : s?.email} />
              </div>
              {!s && (
                <div className="mt-3">
                  <Alert kind="warning">No account has this registration number. The student may need to register instead.</Alert>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {s && (
                  <ActionForm action={resetStudentPassword}>
                    <input type="hidden" name="studentId" value={s.id} />
                    <SubmitButton pendingText="Resetting…">Reset password</SubmitButton>
                  </ActionForm>
                )}
                <ActionForm action={rejectResetRequest}>
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton className="btn-secondary">Dismiss</SubmitButton>
                </ActionForm>
              </div>
            </div>
          ))}
        </div>
      )}
      {past.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Recently handled</h2>
          <div className="card divide-y divide-slate-100 text-sm">
            {past.map((r) => (
              <div key={r.id} className="flex justify-between gap-3 p-3">
                <span>
                  {r.regNo} <span className="text-slate-400">· {r.contact}</span>
                </span>
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Badge color={r.status === "resolved" ? "green" : "slate"}>{r.status === "resolved" ? "Reset" : "Dismissed"}</Badge>
                  {fmtDate(r.resolvedAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
