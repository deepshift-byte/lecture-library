"use client";

import { useRef, useState } from "react";
import { Loader2, Scissors } from "lucide-react";
import { countPdfPages, uploadPdf } from "./pdf-uploader";
import { Alert } from "./ui";

type Ch = { id: number; number: number; title: string; from: number | null; to: number | null; hasNotes: boolean };

/** Upload a course's full notes PDF once and split it into per-chapter notes by page range. */
export function SplitNotesUploader({ courseCode, chapters }: { courseCode: string; chapters: Ch[] }) {
  const file = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState(chapters.map((c) => ({ ...c, on: c.from !== null && c.to !== null })));
  const [pages, setPages] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [frac, setFrac] = useState(0);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const set = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const go = async () => {
    setErr("");
    setOk("");
    const f = file.current?.files?.[0];
    if (!f) return setErr("Choose the course notes PDF first.");
    const chosen = rows.filter((r) => r.on);
    if (!chosen.length) return setErr("Tick at least one chapter.");
    for (const r of chosen) if (!r.from || !r.to || r.to < r.from) return setErr(`Chapter ${r.number}: enter a valid page range.`);
    setBusy(true);
    try {
      await uploadPdf(
        f,
        chosen.map((r) => ({
          label: `Chapter ${r.number}`,
          from: r.from!,
          to: r.to!,
          meta: { kind: "notes" as const, title: `${courseCode} Chapter ${r.number}: ${r.title}`, chapterId: r.id },
        })),
        (m, p) => {
          setMsg(m);
          setFrac(p);
        },
      );
      setOk(`Done. Notes for ${chosen.length} chapter(s) are now available to students.`);
      setTimeout(() => location.reload(), 1200);
    } catch (e) {
      setErr((e as Error).message || "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          ref={file}
          type="file"
          accept="application/pdf"
          className="input"
          disabled={busy}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            setPages(f ? await countPdfPages(f).catch(() => null) : null);
          }}
        />
        {pages !== null && <span className="shrink-0 text-sm text-slate-500">{pages} pages in this PDF</span>}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Upload</th>
              <th>Chapter</th>
              <th>From page</th>
              <th>To page</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id}>
                <td>
                  <input type="checkbox" checked={r.on} onChange={(e) => set(i, { on: e.target.checked })} disabled={busy} className="h-4 w-4 accent-brand-600" />
                </td>
                <td>
                  <div className="font-medium text-slate-900">
                    {r.number}. {r.title}
                  </div>
                  {r.hasNotes && <div className="text-xs text-amber-700">Has notes already; uploading replaces them (old ones go to Trash).</div>}
                </td>
                <td>
                  <input type="number" min={1} className="input w-24" value={r.from ?? ""} onChange={(e) => set(i, { from: Number(e.target.value) || null })} disabled={busy} />
                </td>
                <td>
                  <input type="number" min={1} className="input w-24" value={r.to ?? ""} onChange={(e) => set(i, { to: Number(e.target.value) || null })} disabled={busy} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn-primary" onClick={go} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />} Split and upload notes
      </button>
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
