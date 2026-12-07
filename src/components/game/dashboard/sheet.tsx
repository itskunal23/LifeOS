"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { ResultPanel } from "@/components/game/result-panel";
import { useResultStore } from "@/components/game/result-store";
import { SHEET_TITLE, type SheetKey } from "@/lib/sheets";


/** Opens a native modal <dialog> once mounted. Server HTML ships it open, so a linked sheet shows at first paint. */
function useModal(ref: React.RefObject<HTMLDialogElement | null>, focusTitle: boolean) {
  useEffect(() => {
    const d = ref.current;
    if (d && !d.matches(":modal")) {
      if (d.open) d.close();
      d.showModal();
      if (focusTitle) d.querySelector<HTMLElement>("[data-sheet-title]")?.focus();
    }
  }, [ref, focusTitle]);
}

function SheetFrame({ title, onClose, children, dialogRef, loading }: { title: string; onClose: () => void; children: React.ReactNode; dialogRef: React.RefObject<HTMLDialogElement | null>; loading?: boolean }) {
  // The loading shell briefly overlaps the real sheet, so it takes its own name and id.
  const titleId = loading ? "sheet-title-loading" : "sheet-title";
  return (
    <dialog
      ref={dialogRef}
      open
      aria-labelledby={loading ? undefined : titleId}
      aria-label={loading ? "Loading" : undefined}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dialogRef.current && onClose()}
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-9 rounded-full bg-line-strong" />
        <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-2">
          <h1 id={titleId} data-sheet-title tabIndex={-1} className="text-[22px] font-bold tracking-tight">
            {title}
          </h1>
          <button type="button" onClick={onClose} className="-mr-1 flex size-8 items-center justify-center rounded-full bg-sunken text-muted hover:text-ink" aria-label={`Close ${title}`}>
            <X aria-hidden className="size-4" strokeWidth={2.5} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/**
 * A slide-up panel over the dashboard with its content from the server. Closing drops the
 * `sheet` param, so Back and reloads behave. It carries its own result panel, because the
 * dashboard's sits under the modal's top layer.
 */
export function Sheet({ title, closeHref, npcNames, children }: { title: string; closeHref: string; npcNames: Record<string, string>; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const overlayMounted = useResultStore((s) => s.overlayMounted);
  const setOpening = useResultStore((s) => s.setOpening);
  useModal(ref, true);
  useEffect(() => {
    setOpening(null); // the real sheet has arrived: drop the instant shell
    return overlayMounted();
  }, [overlayMounted, setOpening]);

  return (
    <SheetFrame title={title} dialogRef={ref} onClose={() => router.replace(closeHref, { scroll: false })}>
      <div className="@container overflow-y-auto overscroll-contain px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-3">{children}</div>
      <ResultPanel npcNames={npcNames} inSheet />
    </SheetFrame>
  );
}

/** The sheet you just tapped, shown at once with placeholder rows while its content loads. */
export function SheetShell() {
  const opening = useResultStore((s) => s.opening);
  return opening ? <ShellDialog key={opening.key} title={opening.title} /> : null;
}

function ShellDialog({ title }: { title: string }) {
  const setOpening = useResultStore((s) => s.setOpening);
  const ref = useRef<HTMLDialogElement>(null);
  useModal(ref, false);
  return (
    <SheetFrame title={title} dialogRef={ref} loading onClose={() => setOpening(null)}>
      <div aria-busy="true" aria-label="Loading" className="space-y-3 px-5 pb-10 pt-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-raised" style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
    </SheetFrame>
  );
}

/** A link that opens its sheet instantly: the shell appears on tap and the content follows. */
export function SheetLink({ sheet, href, className, children, ...rest }: { sheet: SheetKey; href: string; className?: string; children: React.ReactNode } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const setOpening = useResultStore((s) => s.setOpening);
  const current = useSearchParams().get("sheet");
  return (
    <Link
      href={href}
      scroll={false}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || current === sheet) return;
        setOpening({ key: sheet, title: SHEET_TITLE[sheet] });
      }}
      {...rest}
    >
      {children}
    </Link>
  );
}
