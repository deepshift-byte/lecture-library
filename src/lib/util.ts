export const normalizeReg = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "");

/** Extract the 11-character YouTube id from a URL or a bare id. */
export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12) || null;
    const v = u.searchParams.get("v");
    if (v && /^[\w-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(embed|shorts|live|v)\/([\w-]{11})/);
    return m?.[2] ?? null;
  } catch {
    return null;
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const QUIZ_SIZE = 30;
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
