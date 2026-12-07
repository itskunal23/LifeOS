import Link from "next/link";
import { Lock, MapPin } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { ClampedText } from "@/components/game/clamped-text";
import { PersonRow } from "@/components/game/person-row";
import { money } from "@/components/game/preview";
import { Empty, SectionTitle } from "@/components/ui/meter";
import { exploreView } from "@/features/views";
import { sheetHref } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { getGame } from "@/server/game-service";

/** Where you are and what you can do there, then everywhere else in the city. Rendered in the "places" sheet. */
export async function PlacesPanel({ saveId, at }: { saveId: string; at: string | null }) {
  const s = await getGame(saveId);
  const v = exploreView(s, at);
  const sel = v.selected;
  const districts = [...new Set(v.locations.map((l) => l.district))];
  // Open places with people you know first, then the closest.
  const met = (l: (typeof v.locations)[number]) => l.people.filter((p) => p.met).length;
  const picks = v.locations
    .filter((l) => !l.here && l.open && !l.locked)
    .sort((a, b) => met(b) - met(a) || a.travelLabel.localeCompare(b.travelLabel, undefined, { numeric: true }))
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-8">
      <nav aria-labelledby="elsewhere" className="order-last space-y-3">
        <h2 id="elsewhere" className="px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">
          Worth going now
        </h2>
        <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
          {picks.map((l) => (
            <PlaceLink key={l.key} l={l} saveId={saveId} selected={sel?.key === l.key} />
          ))}
        </ul>
        <details className="group rounded-2xl bg-surface px-4">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium [&::-webkit-details-marker]:hidden">
            All of {v.city.name}
            <span className="text-muted transition-transform group-open:rotate-90">›</span>
          </summary>
          <p className="text-[13px] leading-snug text-muted">{v.city.description}</p>
          {districts.map((d) => (
            <div key={d} className="mt-3">
              <p className="eyebrow">{d}</p>
              <ul className="divide-y divide-line">
                {v.locations
                  .filter((l) => l.district === d)
                  .map((l) => (
                    <PlaceLink key={l.key} l={l} saveId={saveId} selected={sel?.key === l.key} />
                  ))}
              </ul>
            </div>
          ))}
          <div className="h-3" />
        </details>
      </nav>

      {sel ? (
        <article className="min-w-0 space-y-6">
          <header>
            <p className="eyebrow">
              {[sel.here ? "You're here" : sel.kind, ...(/always/i.test(sel.hours) ? [] : [sel.open ? "open now" : "closed now", sel.hours])].join(" · ")}
            </p>
            <h2 className="mt-1 text-[22px] font-bold leading-tight tracking-tight">{sel.name}</h2>
            <ClampedText text={sel.description} lines={3} className="mt-1.5 text-[15px] leading-snug text-ink-soft" />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {!sel.here && <ActionButton action={{ type: "travel", to: sel.key }} label={`Go to ${sel.name}`} variant="primary" className="min-h-11 rounded-full px-5" blocked={sel.locked} quiet />}
              {!sel.here && <span className="text-[12.5px] text-muted">{sel.travelLabel}</span>}
            </div>
          </header>

          <section aria-labelledby="things">
            <SectionTitle id="things">Things to do</SectionTitle>
            {sel.activities.length === 0 ? (
              <Empty>{sel.purpose}</Empty>
            ) : (
              <div className="divide-y divide-line rounded-2xl bg-surface px-4">
                {sel.activities.slice(0, 4).map((a) => (
                  <Activity key={`${a.key}-${a.targetId ?? ""}`} a={a} here={sel.here} />
                ))}
                {sel.activities.length > 4 && (
                  <details className="group">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-medium text-accent [&::-webkit-details-marker]:hidden">
                      {sel.activities.length - 4} more things to do
                      <span className="transition-transform group-open:rotate-90">›</span>
                    </summary>
                    <div className="divide-y divide-line border-t border-line">
                      {sel.activities.slice(4).map((a) => (
                        <Activity key={`${a.key}-${a.targetId ?? ""}`} a={a} here={sel.here} />
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
            {!sel.here && sel.activities.length > 0 && <p className="mt-2 text-[12.5px] text-faint">Go there to do any of these.</p>}
          </section>

          {sel.clubs.length > 0 && (
            <section aria-labelledby="clubs">
              <SectionTitle id="clubs">Clubs that meet here</SectionTitle>
              <ul className="divide-y divide-line">
                {sel.clubs.map((c) => (
                  <li key={c.key} className="flex flex-wrap items-center gap-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium">{c.name}</p>
                      <p className="text-[13px] text-muted">{c.tagline}</p>
                      <p className="mt-0.5 font-mono text-[11.5px] text-faint">
                        {c.when}
                        {c.duesCents > 0 && `, ${money(c.duesCents)} dues`}
                      </p>
                      {c.blocked && !c.member && <p className="mt-1 text-[12.5px] text-caution">{c.blocked}</p>}
                    </div>
                    {c.member ? (
                      <ActionButton action={{ type: "club", clubKey: c.key, join: false }} label="Leave" variant="ghost" level="major" confirmTitle={`Leave ${c.name}?`} confirmBody="You'll lose your standing in the club." />
                    ) : (
                      <ActionButton action={{ type: "club", clubKey: c.key, join: true }} label="Join" variant="pill" blocked={c.blocked} />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="people">
            <SectionTitle id="people">{sel.here ? "People here now" : "People there now"}</SectionTitle>
            {sel.here ? (
              sel.present.length === 0 ? (
                <Empty>Nobody you&apos;d recognise is around.</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {sel.present.map((p) => (
                    <PersonRow key={p.id} person={p} saveId={saveId} />
                  ))}
                </ul>
              )
            ) : sel.people.length === 0 ? (
              <Empty>Quiet at the moment.</Empty>
            ) : (
              <p className="py-3 text-[14px] text-ink-soft">{sel.people.filter((p) => p.met).map((p) => p.name).join(", ") || "A few faces you don't know yet."}</p>
            )}
          </section>
        </article>
      ) : (
        <Empty>Choose a place.</Empty>
      )}
    </div>
  );
}

function PlaceLink({ l, saveId, selected }: { l: ReturnType<typeof exploreView>["locations"][number]; saveId: string; selected: boolean }) {
  const known = l.people.filter((p) => p.met);
  return (
    <li>
      <Link href={sheetHref(saveId, "places", { at: l.key })} replace scroll={false} aria-current={selected ? "true" : undefined} className={cn("flex min-h-12 items-center gap-2.5 py-2 text-[15px] active:opacity-60", selected ? "text-accent" : "text-ink")}>
        {l.here ? <MapPin aria-label="You're here" className="size-4 shrink-0 text-accent" /> : l.locked ? <Lock aria-hidden className="size-4 shrink-0 text-faint" /> : <span className="size-4 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-medium", (!l.open || l.locked) && "text-muted")}>{l.name}</span>
          {known.length > 0 && <span className="block truncate text-[12.5px] text-muted">{known.map((p) => p.name).join(", ")} {known.length === 1 ? "is" : "are"} there</span>}
        </span>
        <span className="shrink-0 text-[12.5px] text-muted">{l.here ? "Here" : !l.open ? "Closed" : l.travelLabel}</span>
      </Link>
    </li>
  );
}

type ActivityView = NonNullable<ReturnType<typeof exploreView>["selected"]>["activities"][number];

function Activity({ a, here }: { a: ActivityView; here: boolean }) {
  return here ? (
    <ActionButton action={{ type: "activity", key: a.key, targetId: a.targetId }} label={a.label} description={a.description} preview={a} level={a.level} blocked={a.blocked} />
  ) : (
    <div className="py-3.5">
      <p className="text-[15px] font-medium text-ink-soft">{a.label}</p>
      <p className="mt-0.5 text-[13.5px] text-muted">{a.description}</p>
    </div>
  );
}
