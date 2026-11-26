import "server-only";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { ActionState } from "@/components/ui";

export class UserError extends Error {}

/** Wrap a server action: user-facing errors become messages; unexpected errors are logged, not leaked. */
export function guarded(fn: (fd: FormData) => Promise<ActionState | void>) {
  return async (_prev: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      return (await fn(fd)) ?? { ok: "Saved." };
    } catch (e) {
      if (isRedirectError(e)) throw e;
      if (e instanceof UserError) return { error: e.message };
      const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
      if (code === "23505") return { error: "That already exists." };
      console.error(e);
      return { error: "Something went wrong. Please try again." };
    }
  };
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optStr = (fd: FormData, k: string) => str(fd, k) || null;
export const int = (fd: FormData, k: string) => {
  const n = Number.parseInt(str(fd, k), 10);
  return Number.isFinite(n) ? n : null;
};
