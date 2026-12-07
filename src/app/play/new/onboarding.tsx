"use client";
import { useState, useTransition } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { createLife } from "@/app/actions";
import { newLifeSchema, type NewLifeForm } from "@/server/schemas";
import { cn } from "@/lib/utils";
import { CHILDHOOD } from "@/content/childhood";
import { EMPTY_IDENTITY, ETHNICITY_LABEL, countryName, flagEmoji, hometownLabel } from "@/content/identity";
import { IdentityFields, type CountryOption } from "@/components/identity/identity-fields";

interface Option {
  key: string;
  name: string;
  description?: string;
}
interface Props {
  backgrounds: (Option & { money: string; locked: boolean })[];
  interests: Option[];
  majors: Option[];
  goals: Option[];
  countries: CountryOption[];
  universities: { seed: string; offers: { type: "public" | "private" | "tech"; name: string; kind: string; pitch: string; identity: string; tuition: string }[] };
}

const STEPS = ["You", "Where you're from", "Your offers", "What you care about", "How you grew up", "Ready"] as const;

export function Onboarding({ backgrounds, interests, majors, goals, universities, countries }: Props) {
  const [step, setStep] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useForm<NewLifeForm>({
    resolver: zodResolver(newLifeSchema),
    defaultValues: { firstName: "", lastName: "", pronouns: "they", background: "", interests: [], tendencies: {}, intendedMajor: null, goals: [], university: { seed: universities.seed } as NewLifeForm["university"], childhood: {} as NewLifeForm["childhood"], identity: EMPTY_IDENTITY },
    mode: "onTouched",
  });
  const { register, control, trigger, formState, handleSubmit, setValue } = form;
  const values = useWatch({ control }) as NewLifeForm;
  const fieldsFor: (keyof NewLifeForm)[][] = [["firstName", "lastName", "pronouns"], ["identity", "background"], ["university"], ["interests", "intendedMajor", "goals"], ["childhood"], []];

  const next = async () => {
    if (step === 1 && !values.background) {
      form.setError("background", { message: "Choose where you're coming from." });
      return;
    }
    if (step === 4 && CHILDHOOD.some((m) => !values.childhood?.[m.key])) {
      form.setError("childhood", { message: "Answer all four moments to continue." });
      return;
    }
    if (step === 2 && !values.university?.type) {
      form.setError("university", { message: "Pick the school you want to go to." });
      return;
    }
    if (await trigger(fieldsFor[step])) setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const submit = handleSubmit((data) =>
    start(async () => {
      setServerError(null);
      const res = await createLife(data);
      if (res && "error" in res) setServerError(res.error);
    }),
  );

  const toggle = (field: "interests" | "goals", key: string, max: number) => {
    const cur = values[field];
    setValue(field, cur.includes(key) ? cur.filter((k) => k !== key) : cur.length >= max ? cur : [...cur, key], { shouldValidate: true });
  };

  const err = (k: keyof NewLifeForm) => formState.errors[k]?.message as string | undefined;

  return (
    <form
      // Enter in a text field on an earlier step moves on rather than creating the life.
      onSubmit={(e) => (step < STEPS.length - 1 ? (e.preventDefault(), void next()) : submit(e))}
      className="mx-auto max-w-[640px]"
      noValidate
    >
      <ol className="mb-10 flex gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-accent" : "bg-sunken")} aria-current={i === step ? "step" : undefined}>
            <span className="sr-only">{s}</span>
          </li>
        ))}
      </ol>
      <p className="eyebrow">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>

      {step === 0 && (
        <section className="mt-3 space-y-6">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">Who are you?</h1>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["firstName", "lastName"] as const).map((f) => (
              <label key={f} className="block">
                <span className="text-[13px] text-ink-soft">{f === "firstName" ? "First name" : "Last name"}</span>
                <input {...register(f)} autoComplete="off" className="mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2.5 text-[16px] outline-none focus:border-accent" aria-invalid={!!err(f)} />
                {err(f) && <span className="mt-1 block text-[12.5px] text-negative">{err(f)}</span>}
              </label>
            ))}
          </div>
          <fieldset>
            <legend className="text-[13px] text-ink-soft">Pronouns</legend>
            <div className="mt-2 flex gap-2">
              {(["she", "he", "they"] as const).map((p) => (
                <label key={p} className={cn("cursor-pointer rounded-full border px-4 py-1.5 text-[14px]", values.pronouns === p ? "border-accent bg-accent-soft text-accent" : "border-line text-muted")}>
                  <input type="radio" value={p} {...register("pronouns")} className="sr-only" />
                  {p === "she" ? "she/her" : p === "he" ? "he/him" : "they/them"}
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      {step === 1 && (
        <section className="mt-3 space-y-4">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">Where are you coming from?</h1>
          <p className="text-[14.5px] text-muted">Tell us as much or as little as you like. All of it is optional, and none of it changes how the game plays.</p>
          <Controller
            control={control}
            name="identity"
            render={({ field, fieldState }) => (
              <IdentityFields
                value={field.value ?? EMPTY_IDENTITY}
                onChange={field.onChange}
                countries={countries}
                error={fieldState.error?.message ?? Object.values((fieldState.error ?? {}) as Record<string, { message?: string }>).find((e) => e?.message)?.message}
              />
            )}
          />
          <h2 className="pt-4 font-display text-[20px] font-semibold">How you&apos;re starting out</h2>
          <p className="text-[14.5px] text-muted">This shapes your money, your support, and a few things you&apos;re already good at.</p>
          <div role="radiogroup" className="space-y-2">
            {backgrounds.map((b) => (
              <label
                key={b.key}
                className={cn(
                  "block rounded-lg border p-4",
                  b.locked ? "cursor-not-allowed border-dashed border-line opacity-70" : "cursor-pointer",
                  !b.locked && (values.background === b.key ? "border-accent bg-accent-soft/40" : "border-line hover:border-line-strong"),
                )}
              >
                <input type="radio" value={b.key} disabled={b.locked} {...register("background")} className="sr-only" />
                <span className="flex items-center gap-2 text-[16px] font-medium">
                  {b.name}
                  {b.locked && <span className="rounded-sm bg-sunken px-1.5 py-px text-[10.5px] font-medium uppercase tracking-wider text-muted">Full game</span>}
                </span>
                <span className="mt-0.5 block text-[14px] text-muted">{b.description}</span>
                <span className="mt-1 block font-mono text-[12px] text-ink-soft">{b.money}</span>
              </label>
            ))}
          </div>
          {err("background") && <p className="text-[12.5px] text-negative">{err("background")}</p>}
        </section>
      )}

      {step === 2 && (
        <section className="mt-3 space-y-4">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">Three schools said yes.</h1>
          <p className="text-[14.5px] text-muted">Pick the one you&apos;ll go to. It decides your tuition and the kind of campus you live on. Your loan covers the fees either way.</p>
          <div role="radiogroup" className="space-y-2">
            {universities.offers.map((u) => (
              <label key={u.type} className={cn("block cursor-pointer rounded-xl border p-4", values.university?.type === u.type ? "border-accent bg-accent-soft/40" : "border-line hover:border-line-strong")}>
                <input type="radio" className="sr-only" checked={values.university?.type === u.type} onChange={() => setValue("university", { seed: universities.seed, type: u.type }, { shouldValidate: true })} />
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-display text-[17px] font-semibold">{u.name}</span>
                  <span className="text-[12.5px] text-muted">{u.kind}</span>
                </span>
                <span className="mt-1 block text-[14px] text-ink-soft">{u.pitch}</span>
                <span className="mt-1.5 block text-[12.5px] text-muted">
                  {u.identity}. {u.tuition}.
                </span>
              </label>
            ))}
          </div>
          {err("university") && <p className="text-[12.5px] text-negative">{err("university")}</p>}
        </section>
      )}

      {step === 3 && (
        <section className="mt-3 space-y-8">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">What pulls you in?</h1>
          <fieldset>
            <legend className="text-[13px] text-ink-soft">Interests (pick up to three). You&apos;ll learn faster in these.</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {interests.map((i) => (
                <button key={i.key} type="button" aria-pressed={values.interests.includes(i.key)} onClick={() => toggle("interests", i.key, 3)} className={cn("rounded-full border px-3.5 py-1.5 text-[14px]", values.interests.includes(i.key) ? "border-accent bg-accent-soft text-accent" : "border-line text-ink-soft hover:border-line-strong")}>
                  {i.name}
                </button>
              ))}
            </div>
            {err("interests") && <p className="mt-1 text-[12.5px] text-negative">{err("interests")}</p>}
          </fieldset>
          <label className="block">
            <span className="text-[13px] text-ink-soft">What do you think you&apos;ll study? You can change your mind.</span>
            <Controller
              control={control}
              name="intendedMajor"
              render={({ field }) => (
                <select value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value || null)} className="mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2.5 text-[15px]">
                  <option value="">Not sure yet</option>
                  {majors.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
            />
          </label>
          <fieldset>
            <legend className="text-[13px] text-ink-soft">Anything you&apos;re aiming for? Optional, pick up to two.</legend>
            <div className="mt-2 space-y-1.5">
              {goals.map((g) => (
                <label key={g.key} className="flex cursor-pointer items-start gap-3 text-[14px]">
                  <input type="checkbox" checked={values.goals.includes(g.key)} onChange={() => toggle("goals", g.key, 2)} className="mt-1 accent-[var(--accent)]" />
                  <span>
                    {g.name} <span className="text-muted">({g.description})</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      {step === 4 && (
        <section className="mt-3 space-y-6">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">How you grew up</h1>
          <p className="text-[14.5px] text-muted">Four moments from before college. What you did shapes your personality and what you&apos;re good at, and some of it will come back.</p>
          {CHILDHOOD.map((m) => {
            const picked = m.options.find((o) => o.key === values.childhood?.[m.key]);
            return (
              <fieldset key={m.key} className="rounded-xl border border-line p-4">
                <legend className="px-1 font-display text-[15px] font-semibold">{m.title}</legend>
                <p className="text-[14.5px] leading-relaxed text-ink-soft">{m.prompt}</p>
                <div className="mt-3 grid gap-2">
                  {m.options.map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      aria-pressed={picked?.key === o.key}
                      onClick={() => setValue("childhood", { ...values.childhood, [m.key]: o.key }, { shouldValidate: false })}
                      className={cn("rounded-lg border px-3 py-2 text-left text-[14px]", picked?.key === o.key ? "border-accent bg-accent-soft text-ink" : "border-line text-ink-soft hover:border-line-strong")}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {picked && <p className="mt-3 border-l-2 border-accent/50 pl-3 text-[13.5px] text-muted">{picked.memory}</p>}
              </fieldset>
            );
          })}
          {err("childhood") && <p className="text-[12.5px] text-negative">{err("childhood")}</p>}
        </section>
      )}

      {step === 5 && (
        <section className="mt-3 space-y-5">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-tight">
            {values.firstName} {values.lastName}, eighteen.
          </h1>
          <p className="prose-story">
            Your things are in boxes in a room on the fourth floor of Wexler Hall, and somewhere down the corridor someone is playing music too loud. Your first lecture is in the morning. Nobody here knows you yet.
          </p>
          <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 text-[14px]">
            <div>
              <dt className="text-muted">University</dt>
              <dd>{universities.offers.find((u) => u.type === values.university?.type)?.name}</dd>
            </div>
            {values.identity?.nationality && (
              <div>
                <dt className="text-muted">Nationality</dt>
                <dd>
                  <span aria-hidden>{flagEmoji(values.identity.nationality)} </span>
                  {countryName(values.identity.nationality)}
                </dd>
              </div>
            )}
            {values.identity?.hometown && (
              <div>
                <dt className="text-muted">Grew up in</dt>
                <dd>{hometownLabel(values.identity.hometown)}</dd>
              </div>
            )}
            {!!values.identity?.ethnicities?.length && !values.identity.ethnicities.includes("prefer_not_to_say") && (
              <div className="col-span-2">
                <dt className="text-muted">Cultural background</dt>
                <dd>
                  {values.identity.ethnicities
                    .filter((e) => e !== "self_describe")
                    .map((e) => ETHNICITY_LABEL[e])
                    .concat(values.identity.ethnicitySelfDescribed ? [values.identity.ethnicitySelfDescribed] : [])
                    .join(", ")}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-muted">Background</dt>
              <dd>{backgrounds.find((b) => b.key === values.background)?.name}</dd>
            </div>
            <div>
              <dt className="text-muted">Studying</dt>
              <dd>{majors.find((m) => m.key === values.intendedMajor)?.name ?? "Undecided"}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted">Into</dt>
              <dd>{values.interests.map((k) => interests.find((i) => i.key === k)?.name).join(", ")}</dd>
            </div>
          </dl>
          {serverError && (
            <p role="alert" className="text-[13.5px] text-negative">
              {serverError}
            </p>
          )}
        </section>
      )}

      <div className="mt-10 flex items-center justify-between border-t border-line pt-5">
        <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || pending} className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink disabled:invisible">
          <ArrowLeft aria-hidden className="size-4" /> Back
        </button>
        {step < STEPS.length - 1 ? (
          <button key="continue" type="button" onClick={next} className="inline-flex items-center gap-1.5 btn-steel rounded-lg px-5 py-2.5 text-[15px] ">
            Continue <ArrowRight aria-hidden className="size-4" />
          </button>
        ) : (
          <button key="move-in" type="submit" disabled={pending} className="inline-flex items-center gap-2 btn-steel rounded-lg px-5 py-2.5 text-[15px]  disabled:opacity-60">
            {pending && <Loader2 aria-hidden className="size-4 animate-spin" />}
            Move in
          </button>
        )}
      </div>
    </form>
  );
}
