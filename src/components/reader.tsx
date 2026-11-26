"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, EyeOff, Loader2, Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";

type Props = {
  docId: number;
  title: string;
  pageCount: number;
  startPage: number;
  watermark: string;
  backHref: string;
  /** false for the admin preview: nothing is recorded */
  track: boolean;
};

const imgUrl = (docId: number, n: number) => `/api/pages/${docId}/${n}`;

async function loadBitmap(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal, credentials: "same-origin" });
  if (!res.ok) throw new Error(String(res.status));
  return createImageBitmap(await res.blob());
}

/**
 * Protected in-app reader. Pages are images drawn onto a canvas (no selectable text, no "save image"),
 * every page is watermarked with the reader's identity, and the content is hidden whenever the window
 * loses focus, is printed, or is opened in a second tab.
 */
export function Reader({ docId, title, pageCount, startPage, watermark, backHref, track }: Props) {
  const [page, setPage] = useState(Math.min(Math.max(1, startPage), Math.max(1, pageCount)));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [elsewhere, setElsewhere] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [full, setFull] = useState(false);
  const [pageInput, setPageInput] = useState(String(page));
  /** "page" fits the whole page on screen; "width" fills the width (better for small print on phones) */
  const [fit, setFit] = useState<"page" | "width">("page");
  const [dims, setDims] = useState({ w: 1240, h: 1754 });
  const [area, setArea] = useState({ w: 0, h: 0 });
  const scroller = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const cache = useRef(new Map<number, Promise<ImageBitmap>>());
  const secs = useRef(0);
  const lastSaved = useRef({ page: 0 });

  const getPage = useCallback(
    (n: number) => {
      let p = cache.current.get(n);
      if (!p) {
        p = loadBitmap(imgUrl(docId, n));
        p.catch(() => cache.current.delete(n));
        cache.current.set(n, p);
        if (cache.current.size > 8) {
          const first = cache.current.keys().next().value as number;
          if (first !== n) cache.current.delete(first);
        }
      }
      return p;
    },
    [docId],
  );

  // draw current page
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setPageInput(String(page));
    getPage(page)
      .then((bmp) => {
        if (!alive || !canvas.current) return;
        const c = canvas.current;
        c.width = bmp.width;
        c.height = bmp.height;
        setDims({ w: bmp.width, h: bmp.height });
        const ctx = c.getContext("2d");
        ctx?.drawImage(bmp, 0, 0);
        setLoading(false);
        if (page < pageCount) getPage(page + 1).catch(() => {});
      })
      .catch(() => {
        if (alive) {
          setError("This page could not be loaded. Check your connection and try again.");
          setLoading(false);
        }
      });
    scroller.current?.scrollTo({ top: 0, left: 0 });
    return () => {
      alive = false;
    };
  }, [page, pageCount, getPage]);

  // measure the space available for the page
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("ll-reader-fit");
      if (saved === "page" || saved === "width") setFit(saved);
    } catch {}
  }, []);
  const chooseFit = (f: "page" | "width") => {
    setFit(f);
    setZoom(1);
    try {
      localStorage.setItem("ll-reader-fit", f);
    } catch {}
  };

  // progress + time tracking (refs so late events never send a stale page)
  const pageRef = useRef(page);
  pageRef.current = page;
  const save = useCallback(
    (beacon = false) => {
      if (!track) return;
      const p = pageRef.current;
      if (secs.current === 0 && lastSaved.current.page === p) return;
      const body = JSON.stringify({ docId, page: p, seconds: secs.current });
      secs.current = 0;
      lastSaved.current.page = p;
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/progress", new Blob([body], { type: "application/json" }));
      else fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    },
    [docId, track],
  );
  useEffect(() => {
    const id = setTimeout(() => save(), 1200);
    return () => clearTimeout(id);
  }, [page, save]);
  useEffect(() => {
    const tick = setInterval(() => {
      if (document.visibilityState === "visible" && document.hasFocus()) secs.current += 5;
    }, 5000);
    const flush = setInterval(() => save(), 60000);
    const onHide = () => document.visibilityState === "hidden" && save(true);
    const onPageHide = () => save(true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(tick);
      clearInterval(flush);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      save(true);
    };
  }, [save]);

  // protections: hide when focus is lost, block shortcuts / context menu / printing
  useEffect(() => {
    const hide = () => setHidden(true);
    const show = () => setHidden(false);
    const onVis = () => (document.visibilityState === "hidden" ? hide() : null);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "printscreen") {
        hide();
        navigator.clipboard?.writeText("Screenshots are not allowed on this platform.").catch(() => {});
        e.preventDefault();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ["p", "s", "c", "a", "u", "x"].includes(k)) e.preventDefault();
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c", "s", "3", "4", "5"].includes(k)) {
        e.preventDefault();
        hide();
      }
      if (k === "f12") e.preventDefault();
      if (k === "arrowright" || k === "pagedown") setPage((p) => Math.min(pageCount, p + 1));
      if (k === "arrowleft" || k === "pageup") setPage((p) => Math.max(1, p - 1));
    };
    const block = (e: Event) => e.preventDefault();
    window.addEventListener("blur", hide);
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("keydown", onKey);
    document.addEventListener("contextmenu", block);
    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("dragstart", block);
    window.addEventListener("beforeprint", hide);
    return () => {
      window.removeEventListener("blur", hide);
      window.removeEventListener("focus", show);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("dragstart", block);
      window.removeEventListener("beforeprint", hide);
    };
  }, [pageCount]);

  // one reader window at a time
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("ll-reader");
    const me = Math.random().toString(36).slice(2);
    ch.postMessage({ open: me });
    ch.onmessage = (e) => {
      if (e.data?.open && e.data.open !== me) setElsewhere(true);
    };
    return () => ch.close();
  }, []);

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const go = (n: number) => setPage(Math.min(pageCount, Math.max(1, n)));
  const pctDone = Math.round((page / Math.max(1, pageCount)) * 100);
  const marks = Array.from({ length: 10 }, (_, i) => i);
  const covered = hidden || elsewhere;
  const pad = 16;
  const availW = Math.max(200, area.w - pad * 2);
  const availH = Math.max(200, area.h - pad * 2);
  const baseW = fit === "page" ? Math.min(availW, availH * (dims.w / dims.h)) : Math.min(availW, 1000);
  const pageW = Math.round(baseW * zoom);
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return (touch.current = null);
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s0 = touch.current;
    touch.current = null;
    if (!s0 || zoom > 1) return;
    const dx = e.changedTouches[0].clientX - s0.x;
    const dy = e.changedTouches[0].clientY - s0.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(page + (dx < 0 ? 1 : -1));
  };

  return (
    <div ref={shell} className="protected flex h-dvh flex-col bg-slate-800" onContextMenu={(e) => e.preventDefault()}>
      <header className="flex shrink-0 items-center gap-1.5 bg-slate-900 px-3 py-2 text-white">
        <Link href={backHref} className="rounded p-1.5 hover:bg-white/10" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</h1>
        <button type="button" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))} className="rounded p-1.5 hover:bg-white/10" aria-label="Zoom out">
          <ZoomOut className="h-5 w-5" />
        </button>
        <div className="flex overflow-hidden rounded-lg bg-white/10 text-xs font-medium">
          <button type="button" onClick={() => chooseFit("page")} className={`px-2 py-1.5 ${fit === "page" ? "bg-white text-slate-900" : "hover:bg-white/10"}`}>
            Whole page
          </button>
          <button type="button" onClick={() => chooseFit("width")} className={`px-2 py-1.5 ${fit === "width" ? "bg-white text-slate-900" : "hover:bg-white/10"}`}>
            Fit width
          </button>
        </div>
        <span className="hidden w-10 text-center text-xs tabular-nums sm:block">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(1)))} className="rounded p-1.5 hover:bg-white/10" aria-label="Zoom in">
          <ZoomIn className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : shell.current?.requestFullscreen?.())}
          className="rounded p-1.5 hover:bg-white/10"
          aria-label={full ? "Exit full screen" : "Full screen"}
        >
          {full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
        </button>
      </header>
      <div className="h-1 shrink-0 bg-slate-700">
        <div className="h-1 bg-brand-500 transition-all" style={{ width: `${pctDone}%` }} />
      </div>

      <div ref={scroller} data-scroll className="relative min-h-0 flex-1 overflow-auto" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="flex min-h-full min-w-full items-start justify-center" style={{ padding: pad, width: pageW + pad * 2 > area.w ? pageW + pad * 2 : undefined }}>
          <div className={`relative shrink-0 bg-white shadow-xl transition ${covered ? "blur-2xl" : ""}`} style={{ width: pageW, aspectRatio: `${dims.w} / ${dims.h}` }}>
            <canvas ref={canvas} className="block h-full w-full" aria-label={`Page ${page} of ${pageCount}`} />
            <div className="watermark" aria-hidden>
              {marks.map((i) => (
                <span key={i}>{watermark}</span>
              ))}
            </div>
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-label="Loading page" />
              </div>
            )}
            {error && <div className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center text-sm text-red-700">{error}</div>}
          </div>
        </div>
        {covered && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-6">
            <div className="max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
              <EyeOff className="mx-auto h-8 w-8 text-brand-600" />
              {elsewhere ? (
                <>
                  <p className="mt-3 font-semibold text-slate-900">Opened in another window</p>
                  <p className="mt-1 text-sm text-slate-500">Books can be read in one window at a time.</p>
                  <button type="button" className="btn-primary mt-4" onClick={() => location.reload()}>
                    Continue reading here
                  </button>
                </>
              ) : (
                <>
                  <p className="mt-3 font-semibold text-slate-900">Reading paused</p>
                  <p className="mt-1 text-sm text-slate-500">The page is hidden while this window is not in focus. Screenshots and copying are not allowed.</p>
                  <button type="button" className="btn-primary mt-4" onClick={() => setHidden(false)}>
                    Continue reading
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="flex shrink-0 items-center justify-center gap-3 bg-slate-900 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-white">
        <button type="button" className="rounded-lg bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-40" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(Number(pageInput) || page);
          }}
          className="flex items-center gap-1 text-sm"
        >
          <input
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            aria-label="Page number"
            className="w-14 rounded bg-white/10 px-2 py-1 text-center tabular-nums"
          />
          <span className="text-white/60">/ {pageCount}</span>
        </form>
        <button type="button" className="rounded-lg bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-40" onClick={() => go(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          <ChevronRight className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
}
