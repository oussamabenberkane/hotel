"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ALERT_QUESTION, answer, QUESTIONS, type Reply } from "@/lib/ai/assistant";
import { sim } from "@/lib/ai/engine";
import { useSim } from "./useSim";

type Message = { id: number; question: string; reply: Reply | null; written: boolean };

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Writes a sentence word by word. Screen readers get it whole, once. */
function Writing({ text, onDone }: { text: string; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const words = text.split(" ");
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const total = text.split(" ").length;
    let n = 0;
    const timer = setInterval(() => {
      n = calm() ? total : n + 1;
      setShown(n);
      if (n >= total) {
        clearInterval(timer);
        done.current();
      }
    }, 45);
    return () => clearInterval(timer);
  }, [text]);
  return (
    <p className="font-medium">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.slice(0, shown).join(" ")}
        {/* The rest keeps its place, so the page does not jump. */}
        <span className="invisible"> {words.slice(shown).join(" ")}</span>
      </span>
    </p>
  );
}

export function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const waiting = messages.some((m) => !m.written);
  const alert = useSim().incidents.some((i) => i.status !== "close" && i.kind !== "absence");
  const starters = alert ? [ALERT_QUESTION, ...QUESTIONS.slice(0, 7)] : QUESTIONS;

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (messages.length > 0)
      end.current?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
  }, [messages]);

  function ask(question: string) {
    const text = question.trim();
    if (!text || waiting) return;
    const id = messages.length;
    setMessages((list) => [...list, { id, question: text, reply: null, written: false }]);
    setDraft("");
    timers.current.push(
      setTimeout(
        () => {
          const reply = answer(text, sim.getSnapshot(), {
            turn: id,
            workerId: messages.findLast((m) => m.reply?.workerId)?.reply?.workerId,
          });
          setMessages((list) => list.map((m) => (m.id === id ? { ...m, reply } : m)));
        },
        500 + Math.min(700, text.length * 12),
      ),
    );
  }

  return (
    <div className="a-panel flex min-h-[36rem] flex-col">
      <div className="flex-1 space-y-6 p-5 sm:p-7" role="log" aria-label="Conversation">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-2xl py-8">
            <h2 className="font-display text-accent-800 text-xl font-semibold">
              Que voulez-vous savoir ?
            </h2>
            <p className="text-ink-muted mt-1">
              Posez une question sur l’équipe, les bassins, le ménage ou les prix. Dans cette
              démonstration, les réponses sont préparées à l’avance et suivent la journée simulée.
            </p>
            <ul className="mt-5 grid gap-2 sm:grid-cols-2">
              {starters.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    className="h-full w-full cursor-pointer rounded-xl border border-[var(--a-line)] px-4 py-3 text-left font-medium transition-colors hover:border-[var(--a-primary)] hover:bg-[#f1f9fc]"
                    onClick={() => ask(q)}
                  >
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {messages.map((m, index) => (
          <div key={m.id} className="mx-auto max-w-2xl space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[var(--a-navy)] px-4 py-2.5 text-white">
              {m.question}
            </p>
            {m.reply === null ? (
              <p className="text-ink-muted animate-pulse text-sm motion-reduce:animate-none">
                Je regarde la journée en cours…
              </p>
            ) : (
              <div>
                {m.written ? (
                  <p className="font-medium">{m.reply.text}</p>
                ) : (
                  <Writing
                    text={m.reply.text}
                    onDone={() =>
                      setMessages((list) =>
                        list.map((x) => (x.id === m.id ? { ...x, written: true } : x)),
                      )
                    }
                  />
                )}
                {m.written && m.reply.rows && m.reply.rows.length > 0 ? (
                  <dl className="mt-3 divide-y divide-[var(--a-line-soft)] rounded-xl border border-[var(--a-line)]">
                    {m.reply.rows.map((r) => (
                      <div
                        key={r.label}
                        className="grid gap-x-4 px-4 py-2.5 text-sm sm:grid-cols-[13rem_minmax(0,1fr)]"
                      >
                        <dt className="font-semibold">{r.label}</dt>
                        <dd className="text-ink-muted">{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {m.written && m.reply.link ? (
                  <Link href={m.reply.link.href} className="a-btn a-btn-secondary a-btn-sm mt-3">
                    {m.reply.link.label}
                  </Link>
                ) : null}
                {m.written && index === messages.length - 1 && m.reply.next ? (
                  <div
                    className="mt-4 flex flex-wrap gap-2"
                    role="group"
                    aria-label="Pour continuer"
                  >
                    {m.reply.next.map((q) => (
                      <button
                        key={q}
                        type="button"
                        className="min-h-10 cursor-pointer rounded-full border border-[var(--a-line)] px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-[var(--a-primary)] hover:bg-[#f1f9fc]"
                        onClick={() => ask(q)}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form
        className="sticky bottom-0 flex gap-2 rounded-b-2xl border-t border-[var(--a-line)] bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          ask(draft);
        }}
      >
        <label htmlFor="ai-question" className="sr-only">
          Votre question
        </label>
        <input
          id="ai-question"
          className="a-input"
          placeholder="Où est Walid ?"
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="submit"
          className="a-btn a-btn-primary"
          disabled={waiting || draft.trim() === ""}
        >
          Demander
        </button>
      </form>
    </div>
  );
}
