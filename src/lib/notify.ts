import "server-only";
import { sql } from "drizzle-orm";
import { db, t } from "@/db";

type Kind = "announcement" | "message" | "content" | "account";

/** Adds a notification for every active student. */
export async function notifyAll(kind: Kind, title: string, body: string | null, href: string | null) {
  await db.execute(sql`
    insert into ${t.notifications} (student_id, kind, title, body, href)
    select id, ${kind}, ${title}, ${body}, ${href} from ${t.students} where active = true`);
}

export async function notifyStudent(studentId: string, kind: Kind, title: string, body: string | null, href: string | null) {
  await db.insert(t.notifications).values({ studentId, kind, title, body, href });
}

export const preview = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
