"use client";
import { useEffect, useRef, useState } from "react";
import { ResultPanel } from "@/components/game/result-panel";
import { useResultStore } from "@/components/game/result-store";

/** Ids put off with "Decide later" this session; they stay listed under today instead. */
const later = new Set<string>();

/**
 * A life event pops up in the middle of the screen and waits for an answer, the way a phone
 * game interrupts you. The card is server-rendered and passed in. A new event id reopens it.
 * It opens only after hydration: shipped open, it would show before its buttons respond.
 */
export function EventPopup({ eventId, npcNames, children }: { eventId: string; npcNames: Record<string, string>; children: React.ReactNode }) {
  const [hidden, setHidden] = useState(() => later.has(eventId));
  return hidden ? null : (
    <PopupDialog
      key={eventId}
      npcNames={npcNames}
      onLater={() => {
        later.add(eventId);
        setHidden(true);
      }}
    >
      {children}
    </PopupDialog>
  );
}

function PopupDialog({ npcNames, onLater, children }: { npcNames: Record<string, string>; onLater: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const overlayMounted = useResultStore((s) => s.overlayMounted);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return overlayMounted();
  }, [overlayMounted]);

  return (
    <dialog
      ref={ref}
      aria-label="Something happened"
      className="popup"
      onCancel={(e) => {
        e.preventDefault();
        onLater();
      }}
    >
      <div className="max-h-[86dvh] overflow-y-auto overscroll-contain">
        {children}
        <button type="button" onClick={onLater} className="w-full border-t border-line py-3.5 text-[15px] font-medium text-muted hover:bg-surface active:bg-sunken">
          Decide later
        </button>
      </div>
      <ResultPanel npcNames={npcNames} inSheet />
    </dialog>
  );
}
