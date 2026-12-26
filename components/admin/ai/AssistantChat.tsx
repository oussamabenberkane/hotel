"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { answer, QUESTIONS, type Reply } from "@/lib/ai/assistant";
import { sim } from "@/lib/ai/engine";

type Message = { id: number; question: string; reply: Reply | null };

export function AssistantChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const waiting = messages.some((m) => m.reply === null);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (messages.length > 0) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages]);

  function ask(question: string) {
    const text = question.trim();
    if (!text || waiting) return;
    const id = messages.length;
    setMessages((list) => [...list, { id, question: text, reply: null }]);
    setDraft("");
    timers.current.push(
      setTimeout(() => {
        const reply = answer(text, sim.getSnapshot());
        setMessages((list) => list.map((m) => (m.id === id ? { ...m, reply } : m)));
      }, 650),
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
              {QUESTIONS.map((q) => (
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
        {messages.map((m) => (
          <div key={m.id} className="mx-auto max-w-2xl space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-[var(--a-navy)] px-4 py-2.5 text-white">
              {m.question}
            </p>
            {m.reply === null ? (
              <div className="a-skel h-5 w-48">
                <span className="sr-only">Recherche en cours</span>
              </div>
            ) : (
              <div>
                <p className="font-medium">{m.reply.text}</p>
                {m.reply.rows && m.reply.rows.length > 0 ? (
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
                {m.reply.link ? (
                  <Link href={m.reply.link.href} className="a-btn a-btn-secondary a-btn-sm mt-3">
                    {m.reply.link.label}
                  </Link>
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
