"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./icons";

type Msg = { role: "user" | "assistant"; content: string; error?: boolean };

const STUDENT_PROMPTS = ["When's my next class?", "What's due this week?", "Any new notices today?", "When am I free tomorrow?"];
const STAFF_PROMPTS = ["Summarise this week's notices", "How many students are in each batch?", "Did any Sheets sync have problems?", "What's on the calendar this month?"];

/** "Ask UniPortal": a floating chat panel on every signed-in page. */
export function Assistant({ staff, firstName }: { staff: boolean; firstName: string | null }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [announce, setAnnounce] = useState("");
  const panelId = useId();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    const history: Msg[] = [...messages.filter((m) => !m.error), { role: "user" as const, content: q }].slice(-19);
    setMessages([...messages, { role: "user", content: q }, { role: "assistant", content: "" }] as Msg[]);
    setInput("");
    setBusy(true);
    setAnnounce("");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let answer = "";
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Sorry, something went wrong." }));
        throw new Error(err.error ?? "Sorry, something went wrong.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        const text = answer;
        setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: text }]);
      }
      setAnnounce("Answer ready.");
    } catch (e) {
      if (ctrl.signal.aborted) return;
      const text = e instanceof Error ? e.message : "Sorry, something went wrong.";
      setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: text, error: true }]);
      setAnnounce(text);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  const prompts = staff ? STAFF_PROMPTS : STUDENT_PROMPTS;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`assistant-fab fixed bottom-4 right-4 z-40 flex size-12 items-center justify-center gap-2 rounded-full bg-accent text-sm sm:bottom-5 sm:right-5 sm:w-auto sm:pl-4 sm:pr-5 font-semibold text-on-accent shadow-[var(--shadow-lift)] hover:bg-accent-hover ${open ? "max-sm:hidden" : ""}`}
      >
        <Icon name={open ? "close" : "sparkle"} className="size-5" />
        <span className="sr-only sm:not-sr-only">{open ? "Close" : "Ask UniPortal"}</span>
      </button>

      <section
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        hidden={!open}
        className="assistant-panel fixed inset-x-3 bottom-3 top-[5.25rem] z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-drawer)] sm:inset-x-auto sm:bottom-20 sm:right-5 sm:top-auto sm:h-[min(36rem,calc(100dvh-7.5rem))] sm:w-[26rem]"
      >
        <header className="flex items-center gap-3 bg-night px-4 py-3 text-on-night">
          <span className="grid size-8 place-items-center rounded-lg bg-accent" aria-hidden="true"><Icon name="sparkle" className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-semibold leading-tight">Ask UniPortal</h2>
            <p className="text-xs text-night-muted">Answers from your timetable, deadlines and notices</p>
          </div>
          {messages.length > 0 && (
            <button type="button" onClick={() => { abortRef.current?.abort(); setMessages([]); setBusy(false); inputRef.current?.focus(); }} className="rounded-md px-2 py-1 text-xs font-medium text-night-ink hover:bg-night-raised hover:text-on-night">
              New chat
            </button>
          )}
          <button type="button" onClick={() => { setOpen(false); buttonRef.current?.focus(); }} aria-label="Close Ask UniPortal" className="grid size-8 pointer-coarse:size-11 place-items-center rounded-md text-night-ink hover:bg-night-raised hover:text-on-night">
            <Icon name="close" className="size-4" />
          </button>
        </header>

        <div ref={logRef} role="log" aria-label="Conversation" aria-busy={busy} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div>
              <p className="text-sm text-ink-soft">Hi{firstName ? ` ${firstName}` : ""}! Ask me about your classes, free time, deadlines or notices.</p>
              <ul className="mt-3 grid gap-2" aria-label="Suggested questions">
                {prompts.map((p) => (
                  <li key={p}>
                    <button type="button" onClick={() => ask(p)} className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-left text-sm hover:border-accent hover:text-accent">{p}</button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                <p className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "rounded-br-md bg-accent text-on-accent" : m.error ? "rounded-bl-md border border-danger-line bg-danger-soft text-danger" : "rounded-bl-md bg-sunken text-ink"}`}>
                  <span className="sr-only">{m.role === "user" ? "You: " : "UniPortal: "}</span>
                  {m.content || <span className="typing" aria-label="Thinking"><span /><span /><span /></span>}
                </p>
              </div>
            ))
          )}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{announce}</p>

        <form
          onSubmit={(e) => { e.preventDefault(); ask(input); }}
          className="flex items-end gap-2 border-t border-line p-3"
        >
          <label htmlFor={`${panelId}-q`} className="sr-only">Your question</label>
          <textarea
            id={`${panelId}-q`}
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input); } }}
            rows={1}
            maxLength={2000}
            placeholder="Ask about your day…"
            className="field max-h-32 min-h-10 flex-1 resize-none"
          />
          <button className="btn size-10 shrink-0 !p-0 pointer-coarse:size-11" disabled={busy || !input.trim()} aria-label="Send">
            <Icon name="send" className="size-4" />
          </button>
        </form>
        <p className="px-3 pb-2 text-xs text-muted">AI answers can be wrong. Check anything important on the page itself.</p>
      </section>
    </>
  );
}
