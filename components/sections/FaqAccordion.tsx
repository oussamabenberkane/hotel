"use client";

import { useState } from "react";
import type { FaqItem } from "@/content/faq";
import { ChevronDownIcon } from "@/components/ui/icons";

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="divide-sand-200 border-sand-200 divide-y border-y">
      {items.map((item) => {
        const open = openId === item.id;
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-button-${item.id}`;
        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
                className="text-accent-800 hover:text-primary-600 flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-base font-semibold transition-colors duration-200 sm:text-lg"
              >
                {item.question}
                <ChevronDownIcon
                  className={`text-primary-600 size-6 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
                    open ? "rotate-180" : ""
                  }`}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={`grid transition-[grid-template-rows] duration-300 motion-reduce:transition-none ${
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden" inert={!open}>
                <p className="text-ink-muted pb-5">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
