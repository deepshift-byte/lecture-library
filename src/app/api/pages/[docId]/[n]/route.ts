import { and, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { viewer } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Serves one page image of a book / notes, only to signed-in students or the admin. */
export async function GET(req: Request, { params }: { params: Promise<{ docId: string; n: string }> }) {
  const v = await viewer();
  if (!v) return new Response("Sign in required", { status: 401 });
  // Block hot-linking from other sites and direct opening in a new tab.
  const dest = req.headers.get("sec-fetch-dest");
  if (dest === "document" || dest === "iframe") return new Response("Open this book from the reader.", { status: 403 });
  const { docId, n } = await params;
  const id = Number(docId);
  const page = Number(n);
  if (!Number.isInteger(id) || !Number.isInteger(page)) return new Response("Not found", { status: 404 });
  if (v.kind === "student") {
    const [d] = await db
      .select({ id: t.documents.id })
      .from(t.documents)
      .where(and(eq(t.documents.id, id), isNull(t.documents.deletedAt), eq(t.documents.ready, true)));
    if (!d) return new Response("Not found", { status: 404 });
  }
  const [p] = await db
    .select({ image: t.documentPages.image, mime: t.documentPages.mime })
    .from(t.documentPages)
    .where(and(eq(t.documentPages.documentId, id), eq(t.documentPages.pageNo, page)));
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.image), {
    headers: {
      "Content-Type": p.mime,
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Robots-Tag": "noindex",
    },
  });
}
