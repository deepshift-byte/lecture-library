import { eq } from "drizzle-orm";
import { db, t } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [row] = await db.select({ value: t.settings.value }).from(t.settings).where(eq(t.settings.key, "lecturer_photo"));
  if (!row) return new Response(null, { status: 404 });
  const [mime, b64] = row.value.split(";base64,");
  return new Response(Buffer.from(b64, "base64"), {
    headers: { "Content-Type": mime.replace("data:", ""), "Cache-Control": "public, max-age=300" },
  });
}
