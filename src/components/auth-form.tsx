"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { saveProgress, signIn, signUp, type FormState } from "@/app/actions";

const ACTIONS = { signin: signIn, signup: signUp, save: saveProgress };
const SUBMIT = { signin: "Sign in", signup: "Create account", save: "Save my progress" };

export function AuthForm({ mode, next }: { mode: "signin" | "signup" | "save"; next?: string }) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(ACTIONS[mode], { error: null });
  const fe = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <label className="block">
        <span className="text-[13px] text-ink-soft">Email</span>
        <input name="email" type="email" autoComplete="email" required className="mt-1 block min-h-12 w-full rounded-xl border border-line-strong bg-raised px-3.5 text-[16px] outline-none focus:border-accent" aria-invalid={!!fe.email} aria-describedby={fe.email ? "email-err" : undefined} />
        {fe.email && (
          <span id="email-err" className="mt-1 block text-[12.5px] text-negative">
            {fe.email[0]}
          </span>
        )}
      </label>
      <label className="block">
        <span className="text-[13px] text-ink-soft">Password</span>
        <input
          name="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          required
          minLength={8}
          className="mt-1 block min-h-12 w-full rounded-xl border border-line-strong bg-raised px-3.5 text-[16px] outline-none focus:border-accent"
          aria-invalid={!!fe.password}
          aria-describedby={fe.password ? "pw-err" : undefined}
        />
        {fe.password && (
          <span id="pw-err" className="mt-1 block text-[12.5px] text-negative">
            {fe.password[0]}
          </span>
        )}
      </label>
      {state.error && (
        <p role="alert" className="text-[13.5px] text-negative">
          {state.error}
        </p>
      )}
      {fe._confirm && (
        <p role="status" className="text-[13.5px] text-positive">
          {fe._confirm[0]}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-steel flex h-12 w-full items-center justify-center gap-2 rounded-full text-[16px] disabled:opacity-60">
        {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
        {SUBMIT[mode]}
      </button>
      {mode !== "save" && <p className="text-center text-[13.5px] text-muted">
        {mode === "signin" ? (
          <>
            New here?{" "}
            <Link href="/signup" className="inline-block py-2 text-accent hover:underline">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already playing?{" "}
            <Link href="/signin" className="inline-block py-2 text-accent hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>}
    </form>
  );
}
