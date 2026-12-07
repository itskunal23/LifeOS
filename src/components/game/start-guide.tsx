"use client";
import { useSyncExternalStore } from "react";
import { X } from "lucide-react";

const STEPS = [
  { title: "Answer anything waiting on you", body: "Decisions show up at the top of this screen. Some expire if you leave them too long." },
  { title: "Pick something to do", body: "Each option shows how much time, energy and money it costs. Select one to do it." },
  { title: "End the day", body: "When you're tired or out of things to do, use the button at the bottom of this screen. The next morning starts." },
];

const key = (saveId: string) => `lifeos:guide-dismissed:${saveId}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** First-days guide for a new life. Dismissal is remembered per save in this browser. */
export function StartGuide({ saveId, firstName }: { saveId: string; firstName: string }) {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key(saveId)) === "1",
    () => true,
  );
  if (dismissed) return null;

  const close = () => {
    localStorage.setItem(key(saveId), "1");
    listeners.forEach((fn) => fn());
  };

  return (
    <section aria-labelledby="guide" className="steel-rim relative rounded-2xl p-5 shadow-raised md:p-6">
      <button type="button" onClick={close} aria-label="Close the guide" className="absolute right-3 top-3 rounded-md p-1.5 text-muted hover:bg-sunken hover:text-ink">
        <X aria-hidden className="size-4" />
      </button>
      <h2 id="guide" className="pr-8 font-display text-[19px] font-semibold">
        Welcome, {firstName}. Here&apos;s how to play.
      </h2>
      <ol className="mt-4 grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span aria-hidden className="btn-steel inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[13px]">
              {i + 1}
            </span>
            <div>
              <p className="text-[14.5px] font-medium">{s.title}</p>
              <p className="mt-0.5 text-[13.5px] leading-snug text-muted">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t border-line pt-3 text-[13px] text-muted">
        The tabs take you around: Explore for places in the city, Career for classes and work, Connect for people and messages, and My Life for your story so far.
      </p>
      <button type="button" onClick={close} className="btn-steel mt-4 rounded-lg px-4 py-2 text-[14px]">
        Got it
      </button>
    </section>
  );
}
