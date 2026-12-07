"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Long text cut to a few lines, with "More" to read the rest. Keeps the choices on screen. */
export function ClampedText({ text, lines = 3, className }: { text: string; lines?: 3 | 4; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !open) setOverflows(el.scrollHeight > el.clientHeight + 1);
  }, [text, open]);
  return (
    <div className={className}>
      <p ref={ref} className={cn("whitespace-pre-line", !open && (lines === 3 ? "line-clamp-3" : "line-clamp-4"))}>
        {text}
      </p>
      {overflows && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="-my-1 py-1 text-[14px] font-medium text-accent">
          {open ? "Less" : "More"}
        </button>
      )}
    </div>
  );
}
