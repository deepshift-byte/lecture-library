"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { abandonDocument, createDocument, finalizeDocument } from "@/app/actions/admin";
import { Alert } from "./ui";

export type UploadTarget = {
  /** label shown in progress, e.g. "Chapter 3" */
  label: string;
  meta: Parameters<typeof createDocument>[0];
  /** 1-based inclusive page range in the PDF; omitted = whole file */
  from?: number;
  to?: number;
};

const PAGE_WIDTH = 1240;
const QUALITY = 0.8;

type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: { canvasContext: CanvasRenderingContext2D; viewport: unknown; background?: string }): { promise: Promise<void> };
  cleanup(): void;
};

async function openPdf(file: File): Promise<PdfDoc> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return (await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise) as unknown as PdfDoc;
}

async function renderPage(pdf: PdfDoc, n: number): Promise<{ blob: Blob; w: number; h: number }> {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: PAGE_WIDTH / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", QUALITY));
  return { blob, w: canvas.width, h: canvas.height };
}

async function put(docId: number, n: number, page: { blob: Blob; w: number; h: number }) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(`/api/admin/documents/${docId}/pages/${n}`, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg", "X-Width": String(page.w), "X-Height": String(page.h) },
      body: page.blob,
    }).catch(() => null);
    if (r?.ok) return;
    await new Promise((res) => setTimeout(res, 800 * (attempt + 1)));
  }
  throw new Error(`Page ${n} failed to upload. Check your connection and try again.`);
}

/** Converts a PDF to page images in the browser and uploads them (the original PDF is never stored). */
export async function uploadPdf(file: File, targets: UploadTarget[], onProgress: (msg: string, frac: number) => void) {
  const pdf = await openPdf(file);
  try {
    const plan = targets.map((tg) => {
      const from = Math.max(1, tg.from ?? 1);
      const to = Math.min(pdf.numPages, tg.to ?? pdf.numPages);
      if (to < from) throw new Error(`${tg.label}: page range ${from}–${to} is not valid for a ${pdf.numPages}-page PDF.`);
      return { ...tg, from, to };
    });
    const total = plan.reduce((s, p) => s + (p.to - p.from + 1), 0);
    let doneCount = 0;
    for (const tg of plan) {
      const { id } = await createDocument(tg.meta);
      try {
        const count = tg.to - tg.from + 1;
        // render the next page while the current one uploads
        let next = renderPage(pdf, tg.from);
        for (let i = 0; i < count; i++) {
          const current = await next;
          if (i + 1 < count) next = renderPage(pdf, tg.from + i + 1);
          await put(id, i + 1, current);
          doneCount++;
          onProgress(`${tg.label}: page ${i + 1} of ${count}`, doneCount / total);
        }
        await finalizeDocument(id, count);
      } catch (e) {
        await abandonDocument(id).catch(() => {});
        throw e;
      }
    }
    return { pages: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}

export async function countPdfPages(file: File) {
  const pdf = await openPdf(file);
  const n = pdf.numPages;
  await pdf.destroy();
  return n;
}

/** Simple single-document uploader (a book, or one chapter's notes). */
export function PdfUploader({
  meta,
  label = "Upload PDF",
  onDone,
  needsTitle,
  categories = [],
}: {
  meta: UploadTarget["meta"];
  label?: string;
  onDone?: () => void;
  needsTitle?: boolean;
  categories?: string[];
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [frac, setFrac] = useState(0);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [title, setTitle] = useState(meta.title);
  const [author, setAuthor] = useState(meta.author ?? "");
  const [category, setCategory] = useState(meta.category ?? "");
  const [description, setDescription] = useState(meta.description ?? "");

  const go = async () => {
    const f = file.current?.files?.[0];
    setErr("");
    setOk("");
    if (!f) return setErr("Choose a PDF file first.");
    if (f.type && f.type !== "application/pdf") return setErr("The file must be a PDF.");
    if (needsTitle && !title.trim()) return setErr("Enter a title.");
    setBusy(true);
    try {
      await uploadPdf(f, [{ label: "Uploading", meta: { ...meta, title: title.trim() || f.name.replace(/\.pdf$/i, ""), author: author || null, category: category || null, description: description || null } }], (m, p) => {
        setMsg(m);
        setFrac(p);
      });
      setOk("Upload complete. Students can now read it.");
      if (file.current) file.current.value = "";
      onDone?.();
      setTimeout(() => location.reload(), 900);
    } catch (e) {
      setErr((e as Error).message || "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {needsTitle && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Title</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
          </div>
          <div>
            <label className="label">Author</label>
            <input className="input" value={author} onChange={(e) => setAuthor(e.target.value)} disabled={busy} />
          </div>
          <div>
            <label className="label">Category</label>
            {categories.length ? (
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy}>
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy} placeholder="e.g. Careers, Personal growth" />
            )}
          </div>
          <div>
            <label className="label">Short description</label>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} disabled={busy} />
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input ref={file} type="file" accept="application/pdf" className="input" disabled={busy} />
        <button type="button" className="btn-primary shrink-0" onClick={go} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />} {label}
        </button>
      </div>
      {busy && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-brand-500 transition-all" style={{ width: `${Math.round(frac * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500">{msg || "Opening PDF…"} · keep this tab open until it finishes.</p>
        </div>
      )}
      {err && <Alert kind="error">{err}</Alert>}
      {ok && <Alert kind="success">{ok}</Alert>}
    </div>
  );
}
