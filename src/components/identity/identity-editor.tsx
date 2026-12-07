"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Loader2, Pencil } from "lucide-react";
import { updateIdentity } from "@/app/actions";
import { identitySchema, type IdentityInput } from "@/content/identity";
import { IdentityFields, type CountryOption } from "./identity-fields";

/** Edit nationality, cultural background and hometown from the profile. No time passes. */
export function IdentityEditor({ saveId, initial, countries }: { saveId: string; initial: IdentityInput; countries: CountryOption[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const save = () => {
    const parsed = identitySchema.safeParse(value);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your answers.");
    start(async () => {
      const res = await updateIdentity(saveId, parsed.data, crypto.randomUUID());
      if (res.ok) setOpen(false);
      else setError(res.reasons[0] ?? "Couldn't save that.");
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setValue(initial);
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-accent"
      >
        <Pencil aria-hidden className="size-3.5" /> Edit where you&apos;re from
      </button>
      <dialog ref={ref} onClose={() => setOpen(false)} aria-labelledby="identity-title" className="m-auto max-h-[92dvh] w-[min(94vw,32rem)] overflow-y-auto overscroll-contain sm:max-h-none sm:overflow-visible rounded-lg border border-line bg-raised p-0 text-ink shadow-raised backdrop:bg-black/40">
        {open && (
          <div className="p-6">
            <h2 id="identity-title" className="font-display text-[22px] font-semibold">
              Where you&apos;re from
            </h2>
            <p className="mb-5 mt-1 text-[13.5px] text-muted">All optional. Changing these updates your profile and nothing else.</p>
            <IdentityFields value={value} onChange={setValue} countries={countries} error={error ?? undefined} />
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-line bg-surface px-6 py-3">
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm text-muted hover:text-ink">
            Cancel
          </button>
          <button type="button" onClick={save} disabled={pending} className="btn-steel inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm disabled:opacity-60">
            {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
            Save
          </button>
        </div>
      </dialog>
    </>
  );
}
