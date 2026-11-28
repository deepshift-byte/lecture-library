import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";

/** The option lists the admin manages under Settings → Lists. */
export const LISTS = {
  video_category: { title: "Video categories", help: "Groups on the students' Videos page. Every video belongs to one category." },
  book_category: { title: "Book categories", help: "Shown with each book in the Library." },
  program: { title: "Programs", help: "Choices students pick from when they register or edit their profile." },
} as const;
export type ListKind = keyof typeof LISTS;
export const isListKind = (k: string): k is ListKind => k in LISTS;

export async function listItems(kind: ListKind) {
  return db
    .select({ id: t.listItems.id, label: t.listItems.label, sortOrder: t.listItems.sortOrder })
    .from(t.listItems)
    .where(eq(t.listItems.kind, kind))
    .orderBy(asc(t.listItems.sortOrder), asc(t.listItems.label));
}

/** Labels for a dropdown, keeping a current value that is no longer in the list. */
export async function listLabels(kind: ListKind, current?: string | null) {
  const labels = (await listItems(kind)).map((i) => i.label);
  if (current && !labels.includes(current)) labels.unshift(current);
  return labels;
}
