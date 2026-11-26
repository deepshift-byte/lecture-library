import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { currentAdmin } from "@/lib/session";

/** Admin upload of one rendered page image (the browser converts the PDF to images). */
export async function PUT(req: Request, { params }: { params: Promise<{ docId: string; n: string }> }) {
  const a = await currentAdmin();
  if (!a || a.mustChangePassword) return new Response("Forbidden", { status: 403 });
  const { docId, n } = await params;
  const id = Number(docId);
  const page = Number(n);
  if (!Number.isInteger(id) || !Number.isInteger(page) || page < 1 || page > 5000) return new Response("Bad request", { status: 400 });
  const mime = req.headers.get("content-type") || "image/jpeg";
  if (!["image/jpeg", "image/webp", "image/png"].includes(mime)) return new Response("Unsupported type", { status: 415 });
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > 4_000_000) return new Response("Bad size", { status: 413 });
  const w = Number(req.headers.get("x-width")) || null;
  const h = Number(req.headers.get("x-height")) || null;
  const [d] = await db.select({ id: t.documents.id }).from(t.documents).where(eq(t.documents.id, id));
  if (!d) return new Response("Not found", { status: 404 });
  await db
    .insert(t.documentPages)
    .values({ documentId: id, pageNo: page, mime, width: w, height: h, image: buf })
    .onConflictDoUpdate({ target: [t.documentPages.documentId, t.documentPages.pageNo], set: { mime, width: w, height: h, image: buf } });
  return new Response(null, { status: 204 });
}
