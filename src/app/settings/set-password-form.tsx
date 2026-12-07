"use client";
import { useActionState } from "react";
import { setPassword, type FormState } from "@/app/actions";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, { error: null });
  const err = state.error ?? state.fieldErrors?.password?.[0];
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="text-[13px] text-ink-soft">
        New password
        <input name="password" type="password" autoComplete="new-password" className="mt-1 block w-56 rounded-md border border-line-strong bg-surface px-3 py-2 text-[14px]" />
      </label>
      <button type="submit" disabled={pending} className="btn-steel rounded-lg px-4 py-2 text-[14px] disabled:opacity-60">
        {pending ? "Saving..." : "Set password"}
      </button>
      {err && (
        <p role="alert" className="w-full text-[13px] text-negative">
          {err}
        </p>
      )}
    </form>
  );
}
