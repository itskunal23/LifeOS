"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { ResultPanel } from "@/components/game/result-panel";
import { useResultStore } from "@/components/game/result-store";
import { isTab, SHEET_TITLE, type SheetKey } from "@/lib/sheets";

/**
 * A slide-up modal over the game (Skip ahead). Closing drops the `sheet` param, so Back and
 * reloads behave. It carries its own result panel, because the page's sits under the modal's
 * top layer. Server HTML ships it open, so a linked sheet shows at first paint.
 */
export function Sheet({ title, closeHref, npcNames, children }: { title: string; closeHref: string; npcNames: Record<string, string>; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const overlayMounted = useResultStore((s) => s.overlayMounted);
  const setOpening = useResultStore((s) => s.setOpening);
  const close = () => router.replace(closeHref, { scroll: false });

  useEffect(() => {
    const d = ref.current;
    if (d && !d.matches(":modal")) {
      if (d.open) d.close();
      d.showModal();
      d.querySelector<HTMLElement>("[data-sheet-title]")?.focus();
    }
    setOpening(null);
    return overlayMounted();
  }, [overlayMounted, setOpening]);

  return (
    <dialog
      ref={ref}
      open
      aria-labelledby="sheet-title"
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-9 rounded-full bg-line-strong" />
        <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-2">
          <h1 id="sheet-title" data-sheet-title tabIndex={-1} className="font-hand text-[24px] font-bold">
            {title}
          </h1>
          <button type="button" onClick={close} className="-mr-1 flex size-11 items-center justify-center rounded-full text-muted hover:text-ink" aria-label={`Close ${title}`}>
            <span className="flex size-8 items-center justify-center rounded-full border-2 border-outline bg-surface text-ink">
              <X aria-hidden className="size-4" strokeWidth={2.5} />
            </span>
          </button>
        </header>
        <div className="@container overflow-y-auto overscroll-contain px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3">{children}</div>
      </div>
      <ResultPanel npcNames={npcNames} inSheet />
    </dialog>
  );
}

/** A tab's content in place of Today, under its title. */
export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="screen-title" className="screen-in @container pt-1">
      <h1 id="screen-title" className="mb-4 font-hand text-[30px] font-bold leading-none">
        {title}
      </h1>
      {children}
    </section>
  );
}

/** Placeholder rows over the content while a tapped tab loads, so the tap answers at once. */
export function TabLoading() {
  const opening = useResultStore((s) => s.opening);
  const setOpening = useResultStore((s) => s.setOpening);
  const sheet = useSearchParams().get("sheet");
  // The URL changes when the new tab's content commits: the placeholder's job is done.
  useEffect(() => setOpening(null), [sheet, setOpening]);
  if (!opening) return null;
  return (
    <div aria-busy="true" aria-label="Loading" className="absolute inset-0 z-10 bg-bg px-4 pt-1">
      {opening.title && <p className="mb-4 font-hand text-[30px] font-bold leading-none">{opening.title}</p>}
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse card" style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
    </div>
  );
}

/** A link to a tab or sheet that answers on tap: the tab lights up and a placeholder shows. */
export function SheetLink({ sheet, href, className, children, ...rest }: { sheet: SheetKey | null; href: string; className?: string; children: React.ReactNode } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const setOpening = useResultStore((s) => s.setOpening);
  const current = useSearchParams().get("sheet");
  return (
    <Link
      href={href}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || current === sheet || (sheet && !isTab(sheet))) return;
        setOpening({ key: sheet ?? "today", title: sheet ? SHEET_TITLE[sheet] : "" });
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
