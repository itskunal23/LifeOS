"use client";
import { useEffect, useRef } from "react";
import { PreviewDetail, PreviewMeta, type PreviewData } from "./preview";

/** Native <dialog>: focus trapping, Escape and inert background come for free. */
export function ConfirmDialog({
  open,
  title,
  body,
  preview,
  confirmLabel = "Commit to this",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body?: string;
  preview?: PreviewData;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto max-h-[92dvh] w-[min(92vw,28rem)] overflow-y-auto overscroll-contain rounded-lg border border-line bg-raised p-0 text-ink shadow-raised backdrop:bg-black/40"
    >
      <div className="p-6">
        <p className="eyebrow">A big decision</p>
        <h2 className="mt-2 font-serif text-2xl leading-tight">{title}</h2>
        {body && <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">{body}</p>}
        {preview && (
          <div className="mt-4 border-t border-line pt-4">
            <PreviewMeta p={preview} />
            <PreviewDetail p={preview} />
            <p className="mt-3 text-[12px] text-faint">Outcomes aren&apos;t guaranteed, and this can&apos;t be undone.</p>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-3">
        <button type="button" onClick={onClose} className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">
          Not yet
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className="btn-steel rounded-lg px-4 py-2 text-sm "
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
