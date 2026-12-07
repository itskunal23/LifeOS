"use client";
import { useState } from "react";
import { ArrowRight, Loader2, Lock } from "lucide-react";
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
  onDone?: (ok: boolean) => void;
}

/**
 * Every game action in the UI goes through this button: it shows the preview, asks for
 * confirmation on major and life decisions, and sends only intent to the server.
 */
export function ActionButton({ action, label, description, preview, level = "activity", blocked, hint, variant = "row", quiet, confirmTitle, confirmBody, className, onDone }: Props) {
  const { run, pending } = useAct();
  const [confirming, setConfirming] = useState(false);
  const needsConfirm = level === "major" || level === "life";
  const go = () => run(action, { quiet, onDone });
  const onClick = () => (needsConfirm ? setConfirming(true) : go());
  const disabled = !!blocked || pending;

  const dialog = needsConfirm && (
    <ConfirmDialog open={confirming} title={confirmTitle ?? label} body={confirmBody ?? description} preview={preview} onConfirm={go} onClose={() => setConfirming(false)} />
  );

  if (variant === "row") {
    return (
      <>
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-busy={pending}
          className={cn(
            "group flex w-full items-start gap-4 py-3.5 text-left transition-colors duration-(--dur-fast)",
            "disabled:cursor-not-allowed",
            !blocked && "hover:bg-sunken/60",
            "-mx-3 rounded-md px-3",
            className,
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className={cn("text-[15px] font-medium", blocked ? "text-muted" : "text-ink")}>{label}</span>
              {hint && <span className="truncate text-[12.5px] text-faint">{hint}</span>}
              {needsConfirm && !blocked && <span className="rounded-sm bg-caution-soft px-1.5 py-px text-[11px] font-medium text-caution">{level === "life" ? "Life decision" : "Big decision"}</span>}
            </div>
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
          <span aria-hidden className="mt-1 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent">
            {pending ? <Loader2 className="size-4 animate-spin" /> : !blocked && <ArrowRight className="size-4" />}
          </span>
        </button>
        {dialog}
      </>
    );
  }

  const styles = {
    pill: "rounded-full border border-line-strong px-3 py-1.5 text-[13px] text-ink hover:border-accent hover:text-accent",
    primary: "btn-steel rounded-lg px-4 py-2.5 text-sm ",
    ghost: "rounded-md px-3 py-2 text-sm text-ink-soft hover:bg-sunken",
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
