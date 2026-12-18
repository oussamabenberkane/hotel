"use client";

import { useState } from "react";
import type { FaqItem } from "@/content/faq";
import { ChevronDownIcon } from "@/components/ui/icons";

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="divide-y divide-white/15 border-y border-white/15">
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
                className="text-foam hover:text-coral-300 flex w-full cursor-pointer items-center justify-between gap-4 py-5 text-left text-base font-semibold transition-colors duration-200 sm:text-lg"
              >
                {item.question}
                <ChevronDownIcon
                  className={`text-coral-400 size-6 shrink-0 transition-transform duration-300 motion-reduce:transition-none ${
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
                <p className="text-mist max-w-prose pb-6">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
