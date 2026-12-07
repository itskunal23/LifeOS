"use client";
import { useState, useTransition } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ArrowLeft, Briefcase, Check, ChevronDown, Compass, Cpu, Dices, FlaskConical, HeartHandshake, Megaphone, Palette, Scale, Stethoscope, type LucideIcon } from "lucide-react";
import { createLife } from "@/app/actions";
import { Logo } from "@/components/logo";
import { newLifeSchema, type NewLifeForm } from "@/server/schemas";
import { cn } from "@/lib/utils";
import { EMPTY_IDENTITY } from "@/content/identity";
import { nameFrom, unitFromSeed } from "@/content/names";
import { personalityTendencies } from "@/content/directions";
import { IdentityFields, type CountryOption } from "@/components/identity/identity-fields";

type School = "public" | "private" | "tech";
interface Props {
  backgrounds: { key: string; name: string; description: string; money: string; locked: boolean }[];
  countries: CountryOption[];
  directions: { key: string; name: string; blurb: string; note: string | null; school: School; playable: boolean }[];
  personality: { key: string; name: string }[];
  universities: { seed: string; offers: { type: School; name: string; kind: string; pitch: string; tuition: string }[] };
}

const STAGES = ["Who are you?", "What interests you?", "Your life begins"] as const;
const ICONS: Record<string, LucideIcon> = { technology: Cpu, business: Briefcase, research: FlaskConical, healthcare: Stethoscope, creative: Palette, media: Megaphone, people: HeartHandshake, law: Scale, undecided: Compass };
const DEFAULT_BACKGROUND = "supported";

/** One tap to start: a name is ready and everything else has a default. Customising is two optional stages more. */
export function Onboarding({ backgrounds, countries, directions, personality, universities }: Props) {
  const [stage, setStage] = useState(0);
  const [dir, setDir] = useState(1);
  const [showOrigin, setShowOrigin] = useState(false);
  const [open, setOpen] = useState<"school" | "background" | null>(null);
  const [traits, setTraits] = useState<string[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const form = useForm<NewLifeForm>({
    resolver: zodResolver(newLifeSchema),
    defaultValues: {
      // Seeded from the server's id, so the name shown first is the same in the HTML and after hydration.
      ...nameFrom(unitFromSeed(universities.seed)),
      pronouns: "they",
      background: backgrounds.find((b) => b.key === DEFAULT_BACKGROUND && !b.locked)?.key ?? backgrounds.find((b) => !b.locked)?.key ?? "",
      interests: [],
      tendencies: {},
      intendedMajor: null,
      goals: [],
      direction: null,
      university: { seed: universities.seed, type: "public" },
      identity: EMPTY_IDENTITY,
    },
    mode: "onTouched",
  });
  const { register, control, trigger, formState, handleSubmit, setValue } = form;
  const values = useWatch({ control }) as NewLifeForm;
  const err = (k: keyof NewLifeForm) => formState.errors[k]?.message as string | undefined;
  const direction = directions.find((d) => d.key === values.direction);
  const school = universities.offers.find((u) => u.type === values.university?.type) ?? universities.offers[0]!;
  const background = backgrounds.find((b) => b.key === values.background);

  const go = (to: number) => {
    setDir(to > stage ? 1 : -1);
    setStage(to);
  };
  const next = async () => {
    if (stage === 0 && !(await trigger(["firstName", "lastName", "pronouns", "identity"]))) return;
    if (stage === 1 && !values.direction) chooseDirection("undecided");
    go(stage + 1);
  };
  const reroll = () => {
    const n = nameFrom(Math.random());
    setValue("firstName", n.firstName, { shouldValidate: true });
    setValue("lastName", n.lastName, { shouldValidate: true });
  };
  // Start straight from the first screen: no direction means undecided, the rest keeps its defaults.
  const startNow = async () => {
    if (!(await trigger(["firstName", "lastName", "pronouns", "identity"]))) return;
    if (!values.direction) chooseDirection("undecided");
    void submit();
  };
  const chooseDirection = (key: string) => {
    setValue("direction", key);
    // The school that suits the direction is suggested; the player can still change it.
    const d = directions.find((x) => x.key === key);
    if (d) setValue("university", { seed: universities.seed, type: d.school });
  };
  const toggleTrait = (key: string) => {
    const nextTraits = traits.includes(key) ? traits.filter((k) => k !== key) : traits.length >= 2 ? [traits[1]!, key] : [...traits, key];
    setTraits(nextTraits);
    setValue("tendencies", personalityTendencies(nextTraits));
  };

  const directionCard = (d: Props["directions"][number]) => {
                      const Icon = ICONS[d.key] ?? Compass;
                      const on = values.direction === d.key;
                      return (
                        <motion.button
                          key={d.key}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => chooseDirection(d.key)}
                          whileTap={{ scale: 0.97 }}
                          className={cn("relative min-h-14 rounded-2xl border px-2.5 py-2 text-left transition-colors", on ? "border-accent bg-accent-soft" : "border-line bg-raised hover:border-line-strong", d.key === "undecided" && "col-span-2")}
                        >
                          <span className="flex items-center gap-1.5 pr-5">
                            <Icon aria-hidden className={cn("size-[17px] shrink-0", on ? "text-accent" : "text-muted")} strokeWidth={2} />
                            <span className="truncate text-[14.5px] font-semibold leading-tight">{d.name}</span>
                          </span>
                          <span className="mt-0.5 block truncate text-[12.5px] leading-snug text-muted">{d.blurb}</span>
                          {on && (
                            <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-white">
                              <Check aria-hidden className="size-3.5" strokeWidth={3} />
                            </motion.span>
                          )}
                        </motion.button>
                      );
                    };

  const submit = handleSubmit((data) =>
    start(async () => {
      setServerError(null);
      const res = await createLife(data);
      if (res && "error" in res) setServerError(res.error);
    }),
  );

  return (
    <MotionConfig reducedMotion="user">
      <form
        // Enter on the first screen starts, like its main button; on the customise stages it moves on.
        onSubmit={(e) => (stage === 0 ? (e.preventDefault(), void startNow()) : stage < STAGES.length - 1 ? (e.preventDefault(), void next()) : submit(e))}
        className="mx-auto flex min-h-dvh max-w-[520px] flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))]"
        noValidate
      >
        <header className="flex items-center gap-4 py-2">
          <Logo href="/play" className="text-[16px]" />
          <ol className="flex flex-1 gap-1.5" aria-label="Progress">
            {STAGES.map((s, i) => (
              <li key={s} className="h-1 flex-1 overflow-hidden rounded-full bg-sunken" aria-current={i === stage ? "step" : undefined}>
                <motion.span className="block h-full bg-accent" initial={false} animate={{ width: i <= stage ? "100%" : "0%" }} transition={{ duration: 0.25 }} />
                <span className="sr-only">{s}</span>
              </li>
            ))}
          </ol>
        </header>

        <div className="relative flex-1 pb-4 pt-5">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section
              key={stage}
              custom={dir}
              initial={{ opacity: 0, x: dir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -24 }}
              transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }}
              aria-labelledby="stage-title"
            >
              <p className="sr-only">
                Step {stage + 1} of {STAGES.length}
              </p>
              <h1 id="stage-title" className="font-hand text-[30px] font-bold leading-tight">
                {STAGES[stage]}
              </h1>

              {stage === 0 && (
                <div className="mt-5 space-y-5">
                  <div className="grid grid-cols-2 gap-3">
                    {(["firstName", "lastName"] as const).map((f) => (
                      <label key={f} className="block min-w-0">
                        <span className="text-[13px] font-medium text-ink-soft">{f === "firstName" ? "First name" : "Last name"}</span>
                        <input {...register(f)} autoComplete="off" autoCapitalize="words" enterKeyHint="next" className="mt-1 block w-full rounded-xl border border-line-strong bg-raised px-3 py-3 text-[16px] outline-none focus:border-accent" aria-invalid={!!err(f)} />
                        {err(f) && <span className="mt-1 block text-[12.5px] text-negative">{err(f)}</span>}
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={reroll} className="-mt-2 inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-[14.5px] font-medium text-accent active:opacity-60">
                    <Dices aria-hidden className="size-[18px]" />
                    Give me another name
                  </button>
                  <fieldset>
                    <legend className="text-[13px] font-medium text-ink-soft">Pronouns</legend>
                    <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-sunken p-1">
                      {(["she", "he", "they"] as const).map((p) => (
                        <label key={p} className={cn("relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-[15px] font-medium transition-colors", values.pronouns === p ? "text-ink" : "text-muted")}>
                          {values.pronouns === p && <motion.span layoutId="pronoun-pill" className="absolute inset-0 rounded-lg bg-raised shadow-sm" transition={{ type: "spring", duration: 0.3, bounce: 0.15 }} />}
                          <input type="radio" value={p} {...register("pronouns")} className="sr-only" />
                          <span className="relative">{p === "she" ? "she/her" : p === "he" ? "he/him" : "they/them"}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="card">
                    <button type="button" aria-expanded={showOrigin} onClick={() => setShowOrigin((v) => !v)} className="flex min-h-12 w-full items-center justify-between px-4 text-left">
                      <span>
                        <span className="block text-[15px] font-medium">Where you&apos;re from</span>
                        <span className="block text-[13px] text-muted">Optional. Nationality, background, hometown. Story only.</span>
                      </span>
                      <ChevronDown aria-hidden className={cn("size-5 shrink-0 text-muted transition-transform", showOrigin && "rotate-180")} />
                    </button>
                    {showOrigin && (
                      <div className="border-t border-line px-4 pb-4 pt-4">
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
                      </div>
                    )}
                  </div>
                </div>
              )}

              {stage === 1 && (
                <div className="mt-2">
                  <p className="text-[14.5px] text-muted">You can change this any time.</p>
                  {/* Directions with careers you can hold come first; the rest shape study and story only, and say so up front. */}
                  <div role="radiogroup" aria-label="Career direction" className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2">{directions.filter((d) => d.playable).map(directionCard)}</div>
                    <details open={!!direction && !direction.playable} className="rounded-2xl">
                      <summary className="cursor-pointer px-1 text-[13.5px] font-medium text-accent">More paths: story and study only, for now</summary>
                      <div className="mt-2 grid grid-cols-2 gap-2">{directions.filter((d) => !d.playable).map(directionCard)}</div>
                    </details>
                  </div>
                  <p aria-live="polite" className="mt-3 min-h-[2.5em] text-[13px] leading-snug text-muted">
                    {direction?.note ?? (direction ? "You'll find careers in this direction under Career." : "")}
                  </p>
                </div>
              )}

              {stage === 2 && (
                <div className="mt-2 space-y-5">
                  <fieldset>
                    <legend className="text-[14.5px] text-muted">How would people describe you? Pick up to two, or skip and find out as you play.</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {personality.map((p) => {
                        const on = traits.includes(p.key);
                        return (
                          <motion.button key={p.key} type="button" aria-pressed={on} onClick={() => toggleTrait(p.key)} whileTap={{ scale: 0.95 }} className={cn("min-h-11 rounded-full border px-4 text-[15px] font-medium transition-colors", on ? "border-accent bg-accent text-white" : "border-line-strong text-ink-soft")}>
                            {p.name}
                          </motion.button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="divide-y divide-line card">
                    <Choice label="School" value={school.name} detail={`${school.kind}, ${school.tuition}`} open={open === "school"} onToggle={() => setOpen(open === "school" ? null : "school")}>
                      {universities.offers.map((u) => (
                        <Option key={u.type} on={u.type === school.type} title={u.name} body={u.pitch} meta={`${u.kind}. ${u.tuition}.`} onPick={() => (setValue("university", { seed: universities.seed, type: u.type }), setOpen(null))} />
                      ))}
                    </Choice>
                    <Choice label="Starting out" value={background?.name ?? "Choose"} detail={background?.money ?? ""} open={open === "background"} onToggle={() => setOpen(open === "background" ? null : "background")}>
                      {backgrounds.map((b) => (
                        <Option key={b.key} on={b.key === values.background} locked={b.locked} title={b.name} body={b.description} meta={b.money} onPick={() => (setValue("background", b.key), setOpen(null))} />
                      ))}
                    </Choice>
                  </div>
                  {serverError && (
                    <p role="alert" className="text-[13.5px] text-negative">
                      {serverError}
                    </p>
                  )}
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        {/* The way forward stays on screen, above the home indicator, whatever is expanded. */}
        <div className="sticky bottom-0 -mx-5 flex items-center gap-3 border-t border-line bg-bg/90 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
          {stage > 0 && (
            <button type="button" onClick={() => go(stage - 1)} disabled={pending} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sunken text-ink-soft active:scale-95" aria-label="Back">
              <ArrowLeft aria-hidden className="size-5" />
            </button>
          )}
          {stage === 0 ? (
            <>
              <button key="customise" type="button" onClick={next} disabled={pending} className="h-12 shrink-0 rounded-full border border-line-strong px-5 text-[16px] font-semibold text-ink-soft active:bg-sunken">
                Customise
              </button>
              <button key="start-now" type="button" onClick={startNow} disabled={pending} className="btn-steel h-12 flex-1 rounded-full text-[16px] disabled:opacity-70">
                Start my life
              </button>
            </>
          ) : stage < STAGES.length - 1 ? (
            <button key="continue" type="button" onClick={next} className="btn-steel h-12 flex-1 rounded-full text-[16px]">
              {stage === 1 && !values.direction ? "Skip, I'm undecided" : "Continue"}
            </button>
          ) : (
            <button key="start" type="submit" disabled={pending} className="btn-steel h-12 flex-1 rounded-full text-[16px] disabled:opacity-70">
              Start my life
            </button>
          )}
        </div>
      </form>
      <AnimatePresence>{pending && <Beginning name={values.firstName} />}</AnimatePresence>
    </MotionConfig>
  );
}

function Choice({ label, value, detail, open, onToggle, children }: { label: string; value: string; detail: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
        <span className="w-[86px] shrink-0 text-[13px] text-muted">{label}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium">{value}</span>
          <span className="block truncate text-[12.5px] text-muted">{detail}</span>
        </span>
        <span className="shrink-0 text-[14px] font-medium text-accent">{open ? "Done" : "Change"}</span>
      </button>
      {open && <div className="space-y-1.5 px-2 pb-2">{children}</div>}
    </div>
  );
}

function Option({ on, locked, title, body, meta, onPick }: { on: boolean; locked?: boolean; title: string; body: string; meta: string; onPick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} disabled={locked} onClick={onPick} className={cn("block w-full rounded-xl border px-3 py-2.5 text-left", on ? "border-accent bg-accent-soft" : "border-transparent bg-raised", locked && "opacity-60")}>
      <span className="flex items-center gap-2 text-[15px] font-medium">
        {title}
        {locked && <span className="rounded-sm bg-sunken px-1.5 py-px text-[11px] font-bold text-muted">Full game</span>}
      </span>
      <span className="mt-0.5 block text-[13px] leading-snug text-muted">{body}</span>
      <span className="mt-0.5 block text-[12px] text-ink-soft">{meta}</span>
    </button>
  );
}

/** Shown while the life is created: the opening lines, not a spinner. */
function Beginning({ name }: { name: string }) {
  return (
    <motion.div role="status" aria-live="polite" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg px-8 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
      <motion.p className="text-[30px] font-bold tracking-tight" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.4 }}>
        Your new life begins.
      </motion.p>
      <motion.p className="mt-3 max-w-[22rem] text-[17px] leading-relaxed text-ink-soft" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.4 }}>
        {name ? `${name}, you` : "You"} are eighteen, and you&apos;ve just moved to Larkhaven. Nobody here knows you yet.
      </motion.p>
      <motion.span aria-hidden className="mt-8 h-1 w-24 overflow-hidden rounded-full bg-sunken" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
        <motion.span className="block h-full w-1/3 rounded-full bg-accent" animate={{ x: ["-100%", "300%"] }} transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }} />
      </motion.span>
    </motion.div>
  );
}
