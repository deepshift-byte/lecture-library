"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";

/* Minimal typing of the YouTube IFrame API that we use. */
type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getVolume(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve();
  apiPromise ??= new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return apiPromise;
}

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return `${h ? `${h}:` : ""}${h ? String(m).padStart(2, "0") : m}:${String(sec).padStart(2, "0")}`;
};

/**
 * Plays a YouTube video inside the platform with our own controls. A transparent layer covers the
 * YouTube frame so its title / logo links (which open youtube.com) cannot be clicked.
 */
export function VideoPlayer({ youtubeId, onFirstPlay, watermark }: { youtubeId: string; onFirstPlay?: () => void; watermark?: string }) {
  const shell = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const played = useRef(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [rate, setRate] = useState(1);
  const [full, setFull] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadApi().then(() => {
      if (cancelled || !host.current || !window.YT) return;
      const el = document.createElement("div");
      host.current.innerHTML = "";
      host.current.appendChild(el);
      player.current = new window.YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        videoId: youtubeId,
        width: "100%",
        height: "100%",
        playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, cc_load_policy: 0 },
        events: {
          onReady: () => {
            setReady(true);
            setDuration(player.current?.getDuration() ?? 0);
          },
          onStateChange: (e: { data: number }) => {
            setPlaying(e.data === 1);
            setEnded(e.data === 0);
            if (e.data === 1) {
              setDuration(player.current?.getDuration() ?? 0);
              if (!played.current) {
                played.current = true;
                onFirstPlay?.();
              }
            }
          },
        },
      });
    });
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  useEffect(() => {
    const id = setInterval(() => {
      const p = player.current;
      if (p && typeof p.getCurrentTime === "function") setTime(p.getCurrentTime());
    }, 400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("webkitfullscreenchange", onFs);
    };
  }, []);

  const toggle = useCallback(() => {
    const p = player.current;
    if (!p || !ready) return;
    if (ended) {
      p.seekTo(0, true);
      p.playVideo();
    } else if (p.getPlayerState() === 1) p.pauseVideo();
    else p.playVideo();
  }, [ready, ended]);

  const seekBy = (d: number) => {
    const p = player.current;
    if (!p) return;
    const to = Math.max(0, Math.min(p.getDuration(), p.getCurrentTime() + d));
    p.seekTo(to, true);
    setTime(to);
  };

  const toggleFull = async () => {
    const el = shell.current as (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (el.requestFullscreen) {
      await el.requestFullscreen();
      try {
        await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.("landscape");
      } catch {}
    } else el.webkitRequestFullscreen?.();
  };

  const poke = () => {
    setShowControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowControls(false), 2800);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); seekBy(10); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); seekBy(-10); }
    else if (e.key === "f") toggleFull();
    else if (e.key === "m") muteToggle();
    poke();
  };

  const muteToggle = () => {
    const p = player.current;
    if (!p) return;
    if (p.isMuted()) {
      p.unMute();
      setMuted(false);
    } else {
      p.mute();
      setMuted(true);
    }
  };

  const visible = showControls || !playing;

  return (
    <div
      ref={shell}
      tabIndex={0}
      onKeyDown={onKey}
      onMouseMove={poke}
      onTouchStart={poke}
      onContextMenu={(e) => e.preventDefault()}
      className="yt-shell group relative w-full select-none overflow-hidden rounded-xl bg-black outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <div className={`relative w-full ${full ? "h-full" : "aspect-video"}`}>
        <div ref={host} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
        {/* click shield: blocks YouTube's own links; click toggles play */}
        <button type="button" aria-label={playing ? "Pause" : "Play"} onClick={toggle} onDoubleClick={toggleFull} className="absolute inset-0 z-10 cursor-pointer bg-transparent" />
        {watermark && <div className="pointer-events-none absolute right-3 top-3 z-10 text-[11px] font-semibold text-white/40">{watermark}</div>}
        {!ready && (
          <div className="absolute inset-0 z-20 flex items-center justify-center text-white/80">
            <Loader2 className="h-8 w-8 animate-spin" aria-label="Loading video" />
          </div>
        )}
        {ready && !playing && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <span className="rounded-full bg-black/60 p-4 text-white">{ended ? <RotateCcw className="h-9 w-9" /> : <Play className="h-9 w-9" />}</span>
          </div>
        )}
      </div>
      <div
        className={`z-20 flex flex-col gap-1 bg-gradient-to-t from-black/90 to-black/40 px-3 pb-2 pt-1 text-white transition-opacity ${
          full ? "absolute inset-x-0 bottom-0" : "absolute inset-x-0 bottom-0"
        } ${visible ? "opacity-100" : "opacity-0"}`}
      >
        <input
          type="range"
          aria-label="Seek"
          min={0}
          max={Math.max(1, duration)}
          step={1}
          value={Math.min(time, duration || 0)}
          onChange={(e) => {
            const v = Number(e.target.value);
            player.current?.seekTo(v, true);
            setTime(v);
          }}
          className="h-1 w-full cursor-pointer accent-brand-500"
        />
        <div className="flex items-center gap-2 text-xs sm:gap-3">
          <button type="button" onClick={toggle} className="rounded p-1 hover:bg-white/15" aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>
          <button type="button" onClick={() => seekBy(-10)} className="hidden rounded px-1 py-0.5 hover:bg-white/15 sm:block" aria-label="Back 10 seconds">
            −10s
          </button>
          <button type="button" onClick={() => seekBy(10)} className="hidden rounded px-1 py-0.5 hover:bg-white/15 sm:block" aria-label="Forward 10 seconds">
            +10s
          </button>
          <span className="tabular-nums">
            {fmt(time)} / {fmt(duration)}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={muteToggle} className="rounded p-1 hover:bg-white/15" aria-label={muted ? "Unmute" : "Mute"}>
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                setVolume(v);
                player.current?.setVolume(v);
                if (v > 0 && muted) {
                  player.current?.unMute();
                  setMuted(false);
                }
              }}
              className="hidden w-20 accent-white sm:block"
            />
            <select
              aria-label="Playback speed"
              value={rate}
              onChange={(e) => {
                const r = Number(e.target.value);
                setRate(r);
                player.current?.setPlaybackRate(r);
              }}
              className="rounded bg-white/10 px-1 py-0.5 text-xs text-white [&>option]:text-slate-900"
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
            <button type="button" onClick={toggleFull} className="rounded p-1 hover:bg-white/15" aria-label={full ? "Exit full screen" : "Full screen"}>
              {full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
