"use client";
import { useActionState } from "react";
import { deleteAccount, type FormState } from "@/app/actions";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, { error: null });
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="text-[13px] text-ink-soft">
        Type DELETE to confirm
        <input name="confirm" autoComplete="off" className="mt-1 block w-40 rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-[14px]" />
      </label>
      <button type="submit" disabled={pending} className="rounded-md border border-negative px-4 py-2 text-[14px] text-negative hover:bg-negative-soft disabled:opacity-60">
        {pending ? "Deleting…" : "Delete my account"}
      </button>
      {state.error && (
        <p role="alert" className="w-full text-[13px] text-negative">
          {state.error}
        </p>
      )}
    </form>
  );
}
