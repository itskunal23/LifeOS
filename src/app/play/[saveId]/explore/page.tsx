import Link from "next/link";
import { Lock, MapPin } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { PersonRow } from "@/components/game/person-row";
import { money } from "@/components/game/preview";
import { Empty, SectionTitle } from "@/components/ui/meter";
import { exploreView } from "@/features/views";
import { cn } from "@/lib/utils";
import { getGame } from "@/server/game-service";

export const metadata = { title: "Explore" };

export default async function ExplorePage({ params, searchParams }: { params: Promise<{ saveId: string }>; searchParams: Promise<{ at?: string }> }) {
  const { saveId } = await params;
  const { at } = await searchParams;
  const s = await getGame(saveId);
  const v = exploreView(s, typeof at === "string" ? at : null);
  const sel = v.selected;
  const districts = [...new Set(v.locations.map((l) => l.district))];

  return (
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[300px_minmax(0,1fr)]">
      <nav aria-label="Places" className="space-y-6">
        <header>
          <p className="eyebrow">{v.city.name}</p>
          <h1 className="mt-2 font-serif text-[32px] leading-tight">Explore</h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{v.city.description}</p>
        </header>
        {districts.map((d) => (
          <div key={d}>
            <p className="eyebrow mb-1">{d}</p>
            <ul>
              {v.locations
                .filter((l) => l.district === d)
                .map((l) => (
                  <li key={l.key}>
                    <Link
                      href={`/play/${saveId}/explore?at=${l.key}`}
                      aria-current={sel?.key === l.key ? "true" : undefined}
                      className={cn("-mx-3 flex items-center gap-2 rounded-md px-3 py-2 text-[14px]", sel?.key === l.key ? "bg-sunken text-ink" : "text-ink-soft hover:bg-sunken/60")}
                    >
                      {l.here ? <MapPin aria-label="You're here" className="size-3.5 text-accent" /> : l.locked ? <Lock aria-hidden className="size-3.5 text-faint" /> : <span className="size-3.5" />}
                      <span className={cn("flex-1", (!l.open || l.locked) && "text-muted")}>{l.name}</span>
                      {l.people.some((p) => p.met) && <span className="font-mono text-[11px] text-faint">{l.people.filter((p) => p.met).length}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>

      {sel ? (
        <article className="min-w-0 space-y-8">
          <header>
            <p className="eyebrow">
              {sel.kind}, {sel.hours}, {sel.open ? "Open now" : "Closed now"}
            </p>
            <h2 className="mt-2 font-serif text-[36px] leading-tight">{sel.name}</h2>
            <p className="prose-story mt-2 max-w-prose">{sel.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {sel.here ? (
                <span className="inline-flex items-center gap-1.5 text-[13.5px] text-accent">
                  <MapPin aria-hidden className="size-4" /> You&apos;re here
                </span>
              ) : (
                <ActionButton action={{ type: "travel", to: sel.key }} label={`Go to ${sel.name}`} variant="primary" blocked={sel.locked} quiet />
              )}
              {!sel.here && <span className="font-mono text-[12px] text-muted">{sel.travelLabel}</span>}
            </div>
          </header>

          <section aria-labelledby="things">
            <SectionTitle id="things">Things to do</SectionTitle>
            {sel.activities.length === 0 ? (
              <Empty>{sel.purpose}</Empty>
            ) : (
              <div className="divide-y divide-line">
                {sel.activities.map((a) =>
                  sel.here ? (
                    <ActionButton key={`${a.key}-${a.targetId ?? ""}`} action={{ type: "activity", key: a.key, targetId: a.targetId }} label={a.label} description={a.description} preview={a} level={a.level} blocked={a.blocked} />
                  ) : (
                    <div key={`${a.key}-${a.targetId ?? ""}`} className="py-3.5">
                      <p className="text-[15px] font-medium text-ink-soft">{a.label}</p>
                      <p className="mt-0.5 text-[13.5px] text-muted">{a.description}</p>
                    </div>
                  ),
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
