"use client";
import { useState } from "react";
import { ChevronRight, Loader2, Lock } from "lucide-react";
import type { ActionInput } from "@/game-engine/actions";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { useAct } from "./game-context";
import { PreviewDetail, PreviewMeta, type PreviewData } from "./preview";

type Level = "quick" | "activity" | "major" | "life";

interface Props {
  action: ActionInput;
  label: string;
  description?: string;
  preview?: PreviewData;
  level?: Level;
  blocked?: string | null;
  /** extra context shown under the label, e.g. "at Dorsey Library" */
  hint?: string;
  variant?: "row" | "pill" | "primary" | "ghost";
  quiet?: boolean;
  confirmTitle?: string;
  confirmBody?: string;
  className?: string;
  /** show the "Big decision" tag; off where the card around it already says so */
  tagLevel?: boolean;
  /** a place to travel to first, so one tap gets you there and does it */
  via?: string | null;
  onDone?: (ok: boolean) => void;
}

/**
 * Every game action in the UI goes through this button: it shows the preview, asks for
 * confirmation on major and life decisions, and sends only intent to the server.
 */
export function ActionButton({ action, label, description, preview, level = "activity", blocked, hint, variant = "row", quiet, confirmTitle, confirmBody, className, tagLevel = true, via, onDone }: Props) {
  const { run, pending } = useAct();
  const [confirming, setConfirming] = useState(false);
  const needsConfirm = level === "major" || level === "life";
  const go = () =>
    via
      ? run({ type: "travel", to: via }, { quiet: true, onDone: (ok) => (ok ? run(action, { quiet, onDone }) : onDone?.(false)) })
      : run(action, { quiet, onDone });
  const onClick = () => (needsConfirm ? setConfirming(true) : go());
  const disabled = !!blocked || pending;

  const dialog = needsConfirm && (
    <ConfirmDialog open={confirming} title={confirmTitle ?? label} body={confirmBody ?? description} preview={preview} onConfirm={go} onClose={() => setConfirming(false)} />
  );

  if (variant === "row") {
    // One element per row, dialog included, so list dividers fall between rows and never under the last.
    return (
      <div>
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-busy={pending}
          className={cn(
            "group flex min-h-12 w-full items-start gap-4 py-3 text-left transition-[background-color,transform] duration-(--dur-fast) active:scale-[0.98]",
            "disabled:cursor-not-allowed",
            !blocked && "active:bg-sunken",
            className,
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className={cn("text-[15px] font-medium", blocked ? "text-muted" : "text-ink")}>{label}</span>
              {needsConfirm && tagLevel && !blocked && <span className="rounded-sm bg-caution-soft px-1.5 py-px text-[11px] font-medium text-caution">{level === "life" ? "Life decision" : "Big decision"}</span>}
            </div>
            {hint && <p className="mt-0.5 text-[13px] leading-snug text-muted">{hint}</p>}
            {description && <p className="mt-0.5 text-[13.5px] leading-snug text-muted">{description}</p>}
            {preview && <PreviewMeta p={preview} className="mt-1.5" />}
            {blocked ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-caution">
                <Lock aria-hidden className="size-3" />
                {blocked}
              </p>
            ) : (
              preview && (preview.benefits?.length || preview.risks?.length) ? (
                <div className="hidden group-hover:block group-focus-visible:block">
                  <PreviewDetail p={preview} />
                </div>
              ) : null
            )}
          </div>
          <span aria-hidden className="mt-0.5 shrink-0 transition-colors text-line-strong group-hover:text-muted">
            {pending ? <Loader2 className="size-4 animate-spin" /> : !blocked && <ChevronRight className="size-[18px]" strokeWidth={2.25} />}
          </span>
        </button>
        {dialog}
      </div>
    );
  }

  const styles = {
    pill: "rounded-full bg-accent-soft px-3.5 py-1.5 text-[13.5px] font-semibold text-accent hover:brightness-95 active:scale-95",
    primary: "btn-steel rounded-lg px-4 py-2.5 text-sm active:scale-[0.97]",
    ghost: "rounded-md px-3 py-2 text-sm font-medium text-accent hover:bg-accent-soft",
  }[variant];

  return (
    <>
      <button type="button" onClick={onClick} disabled={disabled} title={blocked ?? description} aria-busy={pending} className={cn("inline-flex items-center justify-center gap-2 transition disabled:cursor-not-allowed disabled:opacity-50", styles, className)}>
        {pending && <Loader2 aria-hidden className="size-3.5 animate-spin" />}
        {label}
      </button>
      {dialog}
    </>
  );
}
