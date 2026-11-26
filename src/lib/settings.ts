import "server-only";
import { inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";

export const DEFAULTS = {
  lecturer_name: "Eng. Peter Byamugisha",
  lecturer_title: "Lecturer, Computer Science · Kampala International University",
  lecturer_bio:
    "I am a telecom engineer, AI strategist and IT lecturer with over 9 years of experience in AI, telecommunications and information security. I teach Systems Analysis and Design, Principles of Electronics, Data and Wireless Communications at KIU, where I am also a PhD researcher in AI and natural language processing. I chair Uganda's National AI Standards Subcommittee (UNBS), lead Uganda's delegation to the ISO/IEC AI committee, and am Founder & CEO of Deep Shift AI. I have trained more than 1,500 professionals in AI, and I wrote “Graduating into the Age of AI” for students like you.",
  access_notice:
    "This platform is for my students only. Use it to catch up on lectures you missed, revise the notes chapter by chapter, and test your understanding with quizzes as many times as you need.",
};
export type SettingKey = keyof typeof DEFAULTS;

export async function getSettings(): Promise<typeof DEFAULTS & { hasCustomPhoto: boolean }> {
  try {
    const rows = await db
      .select({ key: t.settings.key, value: t.settings.value })
      .from(t.settings)
      .where(inArray(t.settings.key, [...Object.keys(DEFAULTS), "lecturer_photo"]));
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    const out = { ...DEFAULTS, hasCustomPhoto: !!map.lecturer_photo };
    for (const k of Object.keys(DEFAULTS) as SettingKey[]) if (map[k]) out[k] = map[k];
    return out;
  } catch {
    return { ...DEFAULTS, hasCustomPhoto: false };
  }
}

export async function setSetting(key: string, value: string) {
  await db
    .insert(t.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: t.settings.key, set: { value, updatedAt: sql`now()` } });
}
