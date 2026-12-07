"use client";
import { useMemo, useState } from "react";
import { ChevronDown, Compass } from "lucide-react";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";
import { useAct } from "./game-context";

/** Your career direction, and changing it: an aspiration, so it takes one tap and no time. */
export function DirectionPicker({ current, note, options }: { current: { key: string; name: string } | null; note: string | null; options: { key: string; name: string; blurb: string }[] }) {
  const [open, setOpen] = useState(false);
  const { run, pending } = useAct();
  return (
    <div className="rounded-2xl bg-surface">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left">
        <Compass aria-hidden className="size-5 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] text-muted">Your direction</span>
          <span className="block text-[16px] font-semibold">{current?.name ?? "Not chosen yet"}</span>
        </span>
        <span className="flex items-center gap-1 text-[14px] font-medium text-accent">
          Change <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {note && !open && <p className="-mt-1 px-4 pb-3 pl-12 text-[13px] leading-snug text-muted">{note}</p>}
      {open && (
        <div className="grid grid-cols-2 gap-1.5 px-2 pb-2">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              disabled={pending || o.key === current?.key}
              onClick={() => run({ type: "direction", direction: o.key }, { onDone: (ok) => ok && setOpen(false) })}
              className={cn("min-h-12 rounded-xl px-3 py-2 text-left transition active:scale-[0.98]", o.key === current?.key ? "bg-accent-soft" : "bg-raised")}
            >
              <span className="block truncate text-[14px] font-semibold">{o.name}</span>
              <span className="block truncate text-[12px] text-muted">{o.blurb}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface CourseOption {
  key: string;
  code: string;
  title: string;
  level: number;
  blurb: string;
  difficulty: number;
  schedule: string;
  days: number[];
  hour: number;
  eligible: boolean;
  reason: string | null;
  required: boolean;
}

/** Course registration. Shows clashes as you pick; the server re-checks everything. */
/**
 * Next term's courses: the recommended timetable in one tap, or pick your own. If you do
 * nothing, the recommended courses are registered for you a week into term.
 */
export function Registration({ options, current, recommended, termLabel, listedBelow }: { options: CourseOption[]; current: string[]; recommended: string[]; termLabel: string; listedBelow: boolean }) {
  const [choosing, setChoosing] = useState(false);
  const name = (k: string) => options.find((o) => o.key === k);
  const shown = current.length ? current : recommended;
  // Already registered: the courses are listed under "This term", so only offer the change.
  if (current.length && listedBelow) {
    return (
      <div className="rounded-2xl bg-surface px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[14px] text-muted">Add/drop is open for {termLabel}.</p>
          <button type="button" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)} className="min-h-11 shrink-0 rounded-full px-3 text-[14px] font-medium text-accent">
            {choosing ? "Done" : "Change courses"}
          </button>
        </div>
        {choosing && (
          <div className="mt-1 border-t border-line pt-3">
            <RegistrationForm options={options} current={current} saved={current} termLabel={termLabel} />
          </div>
        )}
      </div>
    );
  }
  const same = current.length === recommended.length && current.every((k) => recommended.includes(k));
  return (
    <div className="rounded-2xl bg-surface p-4">
      <p className="text-[16px] font-semibold">{current.length ? `Your courses for ${termLabel}` : `Courses for ${termLabel}`}</p>
      <p className="mt-0.5 text-[13px] leading-snug text-muted">
        {current.length ? "Add/drop is open, so you can still change them." : "Recommended for your direction, with no clashes. Skip it and they're picked for you."}
      </p>
      <ul className="mt-2.5 space-y-1.5">
        {shown.map((k) => {
          const o = name(k);
          return (
            <li key={k} className="flex items-baseline gap-2 text-[14px]">
              <span className="w-[68px] shrink-0 text-[12px] text-muted">{o?.code}</span>
              <span className="min-w-0 flex-1">{o?.title}</span>
              <span className="shrink-0 text-[12px] text-faint">{o?.schedule}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!current.length && <ActionButton action={{ type: "register", courseKeys: recommended }} label="Use these courses" variant="primary" className="min-h-11 rounded-full px-5" blocked={recommended.length < 3 ? "No timetable fits right now." : null} />}
        {current.length > 0 && !same && recommended.length >= 3 && <ActionButton action={{ type: "register", courseKeys: recommended }} label="Switch to recommended" variant="pill" className="min-h-11" />}
        <button type="button" aria-expanded={choosing} onClick={() => setChoosing((c) => !c)} className="min-h-11 rounded-full px-3 text-[14px] font-medium text-accent">
          {choosing ? "Hide the catalogue" : "Choose my own"}
        </button>
      </div>
      {choosing && (
        <div className="mt-3 border-t border-line pt-3">
          <RegistrationForm options={options} current={current.length ? current : recommended} saved={current} termLabel={termLabel} />
        </div>
      )}
    </div>
  );
}

function RegistrationForm({ options, current, saved, termLabel }: { options: CourseOption[]; current: string[]; saved: string[]; termLabel: string }) {
  const [picked, setPicked] = useState<string[]>(current);
  const byKey = useMemo(() => new Map(options.map((o) => [o.key, o])), [options]);
  const clashes = (o: CourseOption) => picked.some((k) => k !== o.key && byKey.get(k)?.hour === o.hour && byKey.get(k)!.days.some((d) => o.days.includes(d)));
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const unchanged = picked.length === saved.length && picked.every((k) => saved.includes(k));
  const blocked = picked.length < 3 ? "Choose at least 3 courses." : picked.length > 5 ? "No more than 5 courses." : options.some((o) => picked.includes(o.key) && clashes(o)) ? "Two of your courses clash." : unchanged ? "No changes yet." : null;

  return (
    <div>
      <p className="mb-3 text-[13.5px] text-muted">
        Registering for {termLabel}. {picked.length} selected, 3 to 5 courses.
      </p>
      <ul className="divide-y divide-line">
        {options.map((o) => {
          const on = picked.includes(o.key);
          const clash = on && clashes(o);
          return (
            <li key={o.key}>
              <label className={cn("-mx-3 flex cursor-pointer items-start gap-3 rounded-md px-3 py-3", !o.eligible && "cursor-not-allowed opacity-60", on && "bg-accent-soft/50")}>
                <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={on} disabled={!o.eligible && !on} onChange={() => toggle(o.key)} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-[12px] text-muted">{o.code}</span>
                    <span className="text-[14.5px] font-medium">{o.title}</span>
                    {o.required && <span className="text-[11.5px] font-medium text-accent">Major</span>}
                  </span>
                  <span className="block text-[13px] text-muted">{o.blurb}</span>
                  <span className="mt-0.5 block font-mono text-[11.5px] text-faint">
                    {o.schedule}, {o.difficulty < 0.95 ? "lighter" : o.difficulty <= 1.1 ? "standard" : "demanding"} workload
                  </span>
                  {!o.eligible && o.reason && <span className="mt-0.5 block text-[12.5px] text-caution">{o.reason}</span>}
                  {clash && <span className="mt-0.5 block text-[12.5px] text-negative">Clashes with another course you picked.</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <ActionButton action={{ type: "register", courseKeys: picked }} label={saved.length ? "Update registration" : "Register"} variant="primary" blocked={blocked} />
        {blocked && <span className="text-[12.5px] text-muted">{blocked}</span>}
      </div>
    </div>
  );
}

export function MajorPicker({ majors, current }: { majors: { key: string; name: string; description: string; careerHint: string }[]; current: string | null }) {
  const [pick, setPick] = useState(current ?? majors[0]?.key ?? "");
  const m = majors.find((x) => x.key === pick);
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="eyebrow">Major</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)} className="mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-[14px]">
          {majors.map((x) => (
            <option key={x.key} value={x.key}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      {m && (
        <p className="text-[13.5px] text-muted">
          {m.description} <span className="text-ink-soft">{m.careerHint}</span>
        </p>
      )}
      <ActionButton
        action={{ type: "declare_major", majorKey: pick }}
        label={current ? "Change major" : "Declare major"}
        variant="primary"
        level="life"
        blocked={pick === current ? "That's already your major." : null}
        confirmTitle={`Declare ${m?.name}?`}
        confirmBody="Your major decides which courses you need to graduate. Changing later may mean extra terms."
      />
    </div>
  );
}

export function WorkPanel({ careerId, focuses, blocked, partTime }: { careerId: string; focuses: { key: string; label: string; description: string; hours: number; energy: number }[]; blocked: string | null; partTime: boolean }) {
  const [overtime, setOvertime] = useState(false);
  return (
    <div>
      <div className="divide-y divide-line">
        {focuses.map((f) => (
          <ActionButton
            key={f.key}
            action={{ type: "work", careerId, focus: f.key, overtime }}
            label={partTime ? f.label : `Spend the day: ${f.label.toLowerCase()}`}
            description={f.description}
            preview={{ hours: f.hours + (overtime ? 3 : 0), energy: f.energy + (overtime ? 10 : 0) }}
            blocked={blocked}
          />
        ))}
      </div>
      {!partTime && (
        <label className="mt-3 flex items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" checked={overtime} onChange={(e) => setOvertime(e.target.checked)} className="accent-[var(--accent)]" />
          Stay late (+3 hours, more output, more stress)
        </label>
      )}
    </div>
  );
}
