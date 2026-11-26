import { ActionForm, SubmitButton } from "./client";
import { AutoRefresh, ScrollToEnd } from "./live";
import type { ActionState } from "./ui";

export type ChatMessage = { id: number; mine: boolean; body: string; createdAt: Date; readAt: Date | null };

const when = (d: Date) =>
  d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kampala" });

export function Chat({
  messages,
  action,
  hidden,
  empty,
  placeholder = "Type your message…",
}: {
  messages: ChatMessage[];
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  hidden?: Record<string, string>;
  empty: React.ReactNode;
  placeholder?: string;
}) {
  return (
    <div className="card flex h-[calc(100dvh-14rem)] min-h-[24rem] flex-col overflow-hidden">
      <AutoRefresh seconds={15} onMount />
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
        {messages.length === 0 && <div className="py-10 text-center text-sm text-slate-500">{empty}</div>}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${m.mine ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-white text-slate-800 ring-1 ring-slate-200"}`}>
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-1 text-[11px] ${m.mine ? "text-white/70" : "text-slate-400"}`}>
                {when(m.createdAt)}
                {m.mine && (m.readAt ? " · Seen" : " · Sent")}
              </p>
            </div>
          </div>
        ))}
        <ScrollToEnd dep={messages.length} />
      </div>
      <ActionForm action={action} resetOnSuccess className="border-t border-slate-200 bg-white p-3">
        {Object.entries(hidden ?? {}).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <div className="flex items-end gap-2">
          <textarea name="body" rows={2} maxLength={2000} required placeholder={placeholder} className="input min-h-[2.75rem] flex-1 resize-none" />
          <SubmitButton pendingText="Sending…">Send</SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
