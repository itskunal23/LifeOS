"use client";
import { useState, useTransition } from "react";
import { removeSave } from "@/app/actions";
import { ConfirmDialog } from "@/components/game/confirm-dialog";

export function DeleteSaveButton({ saveId, name }: { saveId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={pending} className="text-[12.5px] text-muted hover:text-negative">
        {pending ? "Deleting…" : "Delete"}
      </button>
      {error && <span className="text-[12px] text-negative">{error}</span>}
      <ConfirmDialog
        open={open}
        title={`Delete ${name}'s life?`}
        body="Their story, relationships and progress will be permanently erased."
        confirmLabel="Delete forever"
        onClose={() => setOpen(false)}
        onConfirm={() =>
          start(async () => {
            const res = await removeSave(saveId);
            if ("error" in res) setError(res.error);
          })
        }
      />
    </>
  );
}
