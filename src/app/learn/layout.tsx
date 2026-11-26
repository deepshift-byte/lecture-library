import { BookOpen, ClipboardList, History, Home, Library, PlayCircle, UserRound } from "lucide-react";
import { Brand } from "@/components/brand";
import { AppNav } from "@/components/nav";
import { logout } from "../actions/auth";
import { currentStudent } from "@/lib/session";

export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const s = await currentStudent();
  if (!s) return children; // pages themselves redirect; change-password renders standalone
  const items = [
    { href: "/learn", label: "Home", icon: <Home />, exact: true },
    { href: "/learn/courses", label: "Courses", icon: <BookOpen /> },
    { href: "/learn/videos", label: "Videos", icon: <PlayCircle /> },
    { href: "/learn/library", label: "Library", icon: <Library /> },
    { href: "/learn/quizzes", label: "My quizzes", icon: <ClipboardList /> },
    { href: "/learn/history", label: "Reading history", icon: <History /> },
    { href: "/learn/profile", label: "Profile", icon: <UserRound /> },
  ];
  return (
    <div className="min-h-dvh">
      <AppNav
        items={items}
        brand={<Brand href="/learn" />}
        logout={logout}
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
