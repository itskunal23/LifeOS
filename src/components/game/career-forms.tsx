"use client";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { ActionButton } from "./action-button";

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
export function RegistrationForm({ options, current, termLabel }: { options: CourseOption[]; current: string[]; termLabel: string }) {
  const [picked, setPicked] = useState<string[]>(current);
  const byKey = useMemo(() => new Map(options.map((o) => [o.key, o])), [options]);
  const clashes = (o: CourseOption) => picked.some((k) => k !== o.key && byKey.get(k)?.hour === o.hour && byKey.get(k)!.days.some((d) => o.days.includes(d)));
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const unchanged = picked.length === current.length && picked.every((k) => current.includes(k));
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
        <ActionButton action={{ type: "register", courseKeys: picked }} label={current.length ? "Update registration" : "Register"} variant="primary" blocked={blocked} />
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
