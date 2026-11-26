import { eq, sql } from "drizzle-orm";
import { and, isNull } from "drizzle-orm";
import { BarChart3, BookOpen, KeyRound, LayoutDashboard, Library, Megaphone, MessageSquare, PlayCircle, Settings, Trash2, Users } from "lucide-react";
import { AutoRefresh } from "@/components/live";
import { db, t } from "@/db";
import { Brand } from "@/components/brand";
import { AppNav } from "@/components/nav";
import { logout } from "@/app/actions/auth";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.passwordResetRequests).where(eq(t.passwordResetRequests.status, "pending"));
  const [{ m }] = await db
    .select({ m: sql<number>`count(distinct ${t.messages.studentId})::int` })
    .from(t.messages)
    .where(and(eq(t.messages.fromAdmin, false), isNull(t.messages.readAt)));
  const items = [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard />, exact: true },
    { href: "/admin/students", label: "Students", icon: <Users /> },
    { href: "/admin/messages", label: "Messages", icon: <MessageSquare />, badge: m },
    { href: "/admin/announcements", label: "Announcements", icon: <Megaphone /> },
    { href: "/admin/requests", label: "Password requests", icon: <KeyRound />, badge: n },
    { href: "/admin/courses", label: "Courses & quizzes", icon: <BookOpen /> },
    { href: "/admin/videos", label: "Videos", icon: <PlayCircle /> },
    { href: "/admin/library", label: "Library", icon: <Library /> },
    { href: "/admin/reading", label: "Reading stats", icon: <BarChart3 /> },
    { href: "/admin/trash", label: "Trash", icon: <Trash2 /> },
    { href: "/admin/settings", label: "Settings", icon: <Settings /> },
  ];
  return (
    <div className="min-h-dvh">
      <AutoRefresh seconds={60} />
      <AppNav
        items={items}
        brand={<Brand href="/admin" />}
        logout={logout}
        user={
          <>
            <div className="font-semibold text-slate-700">Administrator</div>
            {a.username}
          </>
        }
      />
      <main className="px-4 py-6 sm:px-6 lg:ml-64 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
