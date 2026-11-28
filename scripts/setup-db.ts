/**
 * Idempotent database setup, safe to run on every deploy:
 *   1. apply SQL migrations
 *   2. create the admin account if none exists
 *   3. seed courses, chapters, videos and question banks from /content (only what is missing)
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { createDb, databaseUrl } from "../src/db/client";
import * as t from "../src/db/schema";

type SeedChapter = { number: number; title: string; summary?: string; from?: number; to?: number; video?: string };
type SeedCourse = { code: string; name: string; description?: string; sortOrder?: number; chapters: SeedChapter[] };
type SeedQuestion = { text: string; options: string[]; answerIndex: number; explanation?: string };

async function main() {
  const db = createDb();
  console.log(`[setup] database: ${databaseUrl() ? "PostgreSQL (DATABASE_URL)" : "local PGlite"}`);
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  if (databaseUrl()) {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    await migrate(db, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder });
  }
  console.log("[setup] migrations applied");

  const [{ n: admins }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.admins);
  if (!admins) {
    const username = (process.env.ADMIN_USERNAME || "admin").toLowerCase();
    // A password chosen by the owner (set as an environment variable) is used as-is;
    // without one, a default is used and must be changed at the first sign-in.
    const chosen = process.env.ADMIN_INITIAL_PASSWORD;
    const password = chosen || "ChangeMe123";
    await db.insert(t.admins).values({ username, passwordHash: await bcrypt.hash(password, 10), mustChangePassword: !chosen });
    console.log(`[setup] created admin "${username}"${chosen ? "" : " with the default password (must change it at first sign-in)"}`);
  }

  const PLACEHOLDER_DESCRIPTION = "Chapters, notes and videos will be added by the lecturer.";
  const courses: SeedCourse[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content/courses.json"), "utf8"));
  for (const c of courses) {
    let [course] = await db.select().from(t.courses).where(eq(t.courses.code, c.code));
    if (!course) {
      [course] = await db.insert(t.courses).values({ code: c.code, name: c.name, description: c.description ?? null, sortOrder: c.sortOrder ?? 0 }).returning();
      console.log(`[setup] course ${c.code}`);
    } else if (c.description && course.description === PLACEHOLDER_DESCRIPTION) {
      // only replaces the original placeholder text, never a description the lecturer wrote
      [course] = await db.update(t.courses).set({ description: c.description }).where(eq(t.courses.id, course.id)).returning();
      console.log(`[setup] course ${c.code}: description filled in`);
    }
    for (const ch of c.chapters) {
      let [chapter] = await db
        .select()
        .from(t.chapters)
        .where(and(eq(t.chapters.courseId, course.id), eq(t.chapters.number, ch.number)));
      if (!chapter) {
        [chapter] = await db
          .insert(t.chapters)
          .values({ courseId: course.id, number: ch.number, title: ch.title, summary: ch.summary ?? null, notesFromPage: ch.from ?? null, notesToPage: ch.to ?? null })
          .returning();
        console.log(`[setup] ${c.code} ch.${ch.number}: ${ch.title}`);
        if (ch.video) {
          await db.insert(t.videos).values({
            title: `${c.code} Chapter ${ch.number}: ${ch.title}`,
            youtubeId: ch.video,
            category: c.name,
            courseId: course.id,
            chapterId: chapter.id,
            sortOrder: ch.number,
          });
        }
      } else {
        // Fill in placeholder chapters ("Chapter 4") without touching anything the lecturer edited.
        const patch: Partial<typeof t.chapters.$inferInsert> = {};
        if (chapter.title === `Chapter ${ch.number}` && ch.title !== chapter.title) patch.title = ch.title;
        if (!chapter.summary && ch.summary) patch.summary = ch.summary;
        if (chapter.notesFromPage == null && chapter.notesToPage == null && ch.from && ch.to) {
          patch.notesFromPage = ch.from;
          patch.notesToPage = ch.to;
        }
        if (Object.keys(patch).length) {
          [chapter] = await db.update(t.chapters).set(patch).where(eq(t.chapters.id, chapter.id)).returning();
          console.log(`[setup] ${c.code} ch.${ch.number}: updated ${Object.keys(patch).join(", ")}`);
        }
      }
      // Question bank: content/questions/<CODE>-<NN>.json, loaded only into an empty bank.
      const file = path.join(process.cwd(), "content/questions", `${c.code}-${String(ch.number).padStart(2, "0")}.json`);
      if (fs.existsSync(file)) {
        const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t.questions).where(eq(t.questions.chapterId, chapter.id));
        if (!n) {
          const qs: SeedQuestion[] = JSON.parse(fs.readFileSync(file, "utf8"));
          const valid = qs.filter((q) => q.text && Array.isArray(q.options) && q.options.length >= 2 && q.answerIndex >= 0 && q.answerIndex < q.options.length);
          if (valid.length) {
            await db.insert(t.questions).values(valid.map((q) => ({ chapterId: chapter.id, text: q.text, options: q.options, answerIndex: q.answerIndex, explanation: q.explanation ?? null })));
            console.log(`[setup] ${c.code} ch.${ch.number}: ${valid.length} questions`);
          }
        }
      }
    }
  }
  // Admin-managed lists: seed each list once from the values already in use, then leave it to the admin.
  const seeds: Record<string, { used: () => Promise<(string | null)[]>; extra: string[] }> = {
    video_category: { used: async () => (await db.selectDistinct({ v: t.videos.category }).from(t.videos)).map((r) => r.v), extra: ["Operating system"] },
    book_category: { used: async () => (await db.selectDistinct({ v: t.documents.category }).from(t.documents)).map((r) => r.v), extra: [] },
    program: { used: async () => (await db.selectDistinct({ v: t.students.program }).from(t.students)).map((r) => r.v), extra: [] },
  };
  for (const [kind, seed] of Object.entries(seeds)) {
    const flag = `lists_seeded_${kind}`;
    const [done] = await db.select().from(t.settings).where(eq(t.settings.key, flag));
    if (done) continue;
    const labels = [...new Set([...(await seed.used()), ...seed.extra].map((v) => (v ?? "").trim()).filter(Boolean))];
    if (labels.length) {
      await db
        .insert(t.listItems)
        .values(labels.map((label, i) => ({ kind, label, sortOrder: i + 1 })))
        .onConflictDoNothing();
    }
    await db.insert(t.settings).values({ key: flag, value: new Date().toISOString() }).onConflictDoNothing();
    console.log(`[setup] list ${kind}: ${labels.length ? labels.join(", ") : "(empty)"}`);
  }

  console.log("[setup] done");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
