"use client";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { unlockFullGame, type FormState } from "@/app/actions";

/** The purchase button. Without payments connected it only works in development. */
export function UnlockForm({ returnTo, available, priceLabel }: { returnTo: string | null; available: boolean; priceLabel: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(unlockFullGame, { error: null });
  return (
    <form action={action} className="space-y-3">
      {returnTo && <input type="hidden" name="return" value={returnTo} />}
      <button type="submit" disabled={pending || !available} className="btn-steel inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-[15px] disabled:opacity-60 sm:w-auto">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {!available ? "Purchases open soon" : priceLabel ? `Unlock for ${priceLabel}` : "Unlock the full game"}
      </button>
      {available && process.env.NODE_ENV !== "production" && (
        <p className="text-[12.5px] text-caution">Development build: payments aren&apos;t connected, so this unlocks without charging.</p>
      )}
      {!available && <p className="text-[12.5px] text-muted">Payments aren&apos;t open yet. Your first term stays saved and free to play.</p>}
      {state.error && (
        <p role="alert" className="text-[13.5px] text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
