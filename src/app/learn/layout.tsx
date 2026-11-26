import Link from "next/link";
import { and, eq, isNull, sql } from "drizzle-orm";
import { Bell, BookOpen, ClipboardList, History, Home, Library, Megaphone, MessageSquare, PlayCircle, UserRound } from "lucide-react";
import { db, t } from "@/db";
import { Brand } from "@/components/brand";
import { AppNav } from "@/components/nav";
import { AutoRefresh } from "@/components/live";
import { logout } from "../actions/auth";
import { currentStudent } from "@/lib/session";

export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const s = await currentStudent();
  if (!s) return children; // pages themselves redirect; change-password renders standalone
  const [[{ unreadNotes }], [{ unreadMsgs }]] = await Promise.all([
    db
      .select({ unreadNotes: sql<number>`count(*)::int` })
      .from(t.notifications)
      .where(and(eq(t.notifications.studentId, s.id), isNull(t.notifications.readAt))),
    db
      .select({ unreadMsgs: sql<number>`count(*)::int` })
      .from(t.messages)
      .where(and(eq(t.messages.studentId, s.id), eq(t.messages.fromAdmin, true), isNull(t.messages.readAt))),
  ]);
  const items = [
    { href: "/learn", label: "Home", icon: <Home />, exact: true },
    { href: "/learn/notifications", label: "Notifications", icon: <Bell />, badge: unreadNotes },
    { href: "/learn/messages", label: "Messages", icon: <MessageSquare />, badge: unreadMsgs },
    { href: "/learn/announcements", label: "Announcements", icon: <Megaphone /> },
    { href: "/learn/courses", label: "Courses", icon: <BookOpen /> },
    { href: "/learn/videos", label: "Videos", icon: <PlayCircle /> },
    { href: "/learn/library", label: "Library", icon: <Library /> },
    { href: "/learn/quizzes", label: "My quizzes", icon: <ClipboardList /> },
    { href: "/learn/history", label: "Reading history", icon: <History /> },
    { href: "/learn/profile", label: "Profile", icon: <UserRound /> },
  ];
  return (
    <div className="min-h-dvh">
      <AutoRefresh seconds={60} />
      <AppNav
        items={items}
        brand={<Brand href="/learn" />}
        logout={logout}
        headerExtra={
          <Link href="/learn/notifications" className="btn-ghost btn-sm relative" aria-label={`Notifications${unreadNotes ? `, ${unreadNotes} unread` : ""}`}>
            <Bell className="h-5 w-5" />
            {unreadNotes > 0 && (
              <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-4 text-white">{unreadNotes > 99 ? "99+" : unreadNotes}</span>
            )}
          </Link>
        }
        user={
          <>
            <div className="font-semibold text-slate-700">{s.fullName}</div>
            {s.regNo}
          </>
        }
      />
      <main className="px-4 py-6 sm:px-6 lg:ml-64 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
