import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { ActionButton } from "@/components/game/action-button";
import { MarkRead } from "@/components/game/mark-read";
import { Avatar, Empty, Meter, SectionTitle } from "@/components/ui/meter";
import { LOCATION_BY_KEY } from "@/content/world";
import { connectView } from "@/features/views";
import { sheetHref } from "@/lib/sheets";
import { cn } from "@/lib/utils";
import { getGame } from "@/server/game-service";

/** Everyone you know, or one person's page when `p` is set. Rendered inside the "people" sheet. */
export async function PeoplePanel({ saveId, p }: { saveId: string; p: string | null }) {
  const s = await getGame(saveId);
  const v = connectView(s, p);
  const base = sheetHref(saveId, "people");
  const sel = v.selected;

  return (
    <div className="space-y-7">
      {!sel && (
      <nav aria-label="People" className="space-y-3">
        {v.people.length === 0 ? (
          <Empty>You haven&apos;t met anyone yet. Go somewhere people are.</Empty>
        ) : (
          <ul className="divide-y divide-line rounded-2xl bg-surface px-4">
            {v.people.map((person) => (
              <li key={person.id}>
                <Link
                  href={sheetHref(saveId, "people", { p: person.id })}
                  replace
                  className="flex min-h-14 items-center gap-3 py-2 active:opacity-60"
                >
                  <Avatar initials={person.initials} className="size-9 text-[13px]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{person.fullName}</span>
                    <span className="block truncate text-[13px] text-muted">{person.status}</span>
                  </span>
                  {person.unread > 0 && <span className="size-2 rounded-full bg-accent" aria-label={`${person.unread} unread`} />}
                  <ChevronRight aria-hidden className="size-[18px] shrink-0 text-line-strong" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </nav>
      )}

      {sel ? (
        <article className="min-w-0 space-y-10">
          <Link href={base} replace className="inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
            <ChevronLeft aria-hidden className="size-4" /> Everyone you know
          </Link>
          {sel.unreadIds && <MarkRead npcId={sel.id} />}
          <header className="flex items-start gap-4">
            <Avatar initials={sel.initials} className="size-14 text-[20px]" />
            <div className="min-w-0">
              <h2 className="font-serif text-[32px] leading-tight">{sel.fullName}</h2>
              <p className="text-[14px] text-muted">
                {sel.age}, {sel.pronouns}/{sel.pronouns === "he" ? "him" : sel.pronouns === "she" ? "her" : "them"}, {sel.occupation}
              </p>
              <p className="mt-1 text-[13px] text-ink-soft">
                {sel.status}
                {sel.metLabel && <span className="text-muted">, met {sel.metLabel}</span>}
                {sel.whereNow && <span className="text-muted">, right now: {s.character.locationKey === sel.whereNow ? "here with you" : (LOCATION_BY_KEY[sel.whereNow]?.name ?? "around")}</span>}
              </p>
            </div>
          </header>

          <div className="grid max-w-lg grid-cols-2 gap-6">
            <Meter label="Closeness" value={Math.max(0, sel.closeness)} />
            <Meter label="Trust" value={Math.max(0, sel.trust)} />
            {sel.romance !== null && <Meter label="Romance" value={sel.romance} />}
          </div>

          {(sel.bio || sel.ambition || sel.interests) && (
            <section aria-labelledby="about" className="max-w-prose space-y-2">
              <SectionTitle id="about">What you know</SectionTitle>
              {sel.bio && <p className="prose-story">{sel.bio}</p>}
              {sel.ambition && <p className="text-[14px] text-ink-soft">Wants to {sel.ambition.replace(/^to /i, "")}</p>}
              {sel.interests && <p className="text-[13px] text-muted">Into {sel.interests.join(", ").toLowerCase()}.</p>}
            </section>
          )}
          {!sel.bio && <p className="text-[13.5px] text-muted">Spend more time together to learn who they are.</p>}

          <section aria-labelledby="msgs">
            <SectionTitle id="msgs">Messages</SectionTitle>
            {sel.thread.length === 0 ? (
              <Empty>No messages yet.</Empty>
            ) : (
              <ol className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {sel.thread.map((m) => (
                  <li key={m.id} className={cn("flex", m.fromPlayer && "justify-end")}>
                    <div className={cn("max-w-[80%] rounded-lg px-3 py-2 text-[14px]", m.fromPlayer ? "bg-accent text-accent-ink" : "bg-sunken text-ink")}>
                      <p>{m.body}</p>
                      <p className={cn("mt-0.5 font-mono text-[10.5px]", m.fromPlayer ? "opacity-70" : "text-faint")}>{m.when}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {sel.messageOptions.map((o) => (
                <ActionButton key={o.intent} action={{ type: "message", npcId: sel.id, intent: o.intent }} label={o.label} variant="pill" blocked={o.blocked} />
              ))}
            </div>
          </section>

          {sel.memories.length > 0 && (
            <section aria-labelledby="mem">
              <SectionTitle id="mem">What they remember</SectionTitle>
              <ul className="space-y-2">
                {sel.memories.map((m) => (
                  <li key={m.id} className="flex gap-3 text-[14px]">
                    <span className="w-24 shrink-0 font-mono text-[11.5px] text-faint">{m.dateLabel}</span>
                    <span className={cn(m.weight < 0 ? "text-negative" : "text-ink-soft")}>{m.summary}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {sel.milestones.length > 0 && (
            <section aria-labelledby="life">
              <SectionTitle id="life">Their story so far</SectionTitle>
              <ul className="space-y-2">
                {sel.milestones.map((m) => (
                  <li key={m.key} className="flex gap-3 text-[14px]">
                    <span className="w-24 shrink-0 font-mono text-[11.5px] text-faint">{m.dateLabel}</span>
                    <span className="text-ink-soft">{m.label}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      ) : (
        <div className="min-w-0 space-y-7">
          {v.shareable.length > 0 && (
            <section aria-labelledby="share">
              <SectionTitle id="share">Share an update</SectionTitle>
              <ul className="divide-y divide-line">
                {v.shareable.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-medium">{e.title}</p>
                      <p className="line-clamp-1 text-[13px] text-muted">{e.body}</p>
                    </div>
                    <ActionButton action={{ type: "share", storyId: e.id }} label="Post" variant="pill" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="feed">
            <SectionTitle id="feed">Feed</SectionTitle>
            {v.feed.length === 0 ? (
              <Empty>Quiet so far. What the people you know get up to shows up here.</Empty>
            ) : (
              <ol className="divide-y divide-line">
                {v.feed.map((post) => (
                  <li key={post.id} className="py-5">
                    <div className="flex items-center gap-3">
                      <Avatar initials={post.author.initials} muted={!post.author.known} className="size-8 text-[12.5px]" />
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium">{post.author.name}</p>
                        <p className="truncate text-[12px] text-muted">
                          {post.author.occupation}, {post.dateLabel}
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">{post.body}</p>
                    <div className="mt-3 flex items-center gap-3 text-[12.5px] text-muted">
                      {post.isMine || post.youReacted ? (
                        <span className={cn("inline-flex items-center gap-1", post.youReacted && "text-accent")}>
                          <Heart aria-hidden className={cn("size-3.5", post.youReacted && "fill-current")} /> {post.reactionCount}
                        </span>
                      ) : (
                        <ActionButton action={{ type: "react", postId: post.id }} label={`♥ ${post.reactionCount}`} variant="ghost" quiet className="px-2 py-1 text-[12.5px]" />
                      )}
                      {post.reactors.length > 0 && <span>{post.reactors.join(", ")}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
