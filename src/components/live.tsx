"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Re-fetches the server page every few seconds while the tab is visible (new messages, badges). */
export function AutoRefresh({ seconds = 20, onMount }: { seconds?: number; onMount?: boolean }) {
  const router = useRouter();
  useEffect(() => {
    // badges in the menu are rendered alongside the page; refresh once so they reflect what this page marked as read
    if (onMount) router.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}

/** Keeps a chat scrolled to the newest message. */
export function ScrollToEnd({ dep }: { dep: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "end" });
  }, [dep]);
  return <div ref={ref} />;
}
