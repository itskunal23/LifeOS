"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { InteractionOption } from "@/game-engine/interactions";
import { cn } from "@/lib/utils";
import { sheetHref } from "@/lib/sheets";
import { Avatar } from "@/components/ui/meter";
import { ActionButton } from "./action-button";

interface Person {
  id: string;
  name: string;
  fullName: string;
  initials: string;
  met: boolean;
  status: string | null;
  occupation: string;
  options: InteractionOption[];
}

/** Someone who is here right now, with what you could do together. */
export function PersonRow({ person, saveId }: { person: Person; saveId: string }) {
  const [open, setOpen] = useState(false);
  const available = person.options.filter((o) => !o.blocked);
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <Avatar initials={person.initials} muted={!person.met} />
        <div className="min-w-0 flex-1">
          {person.met ? (
            <Link href={sheetHref(saveId, "people", { p: person.id })} className="text-[15px] font-medium hover:text-accent">
              {person.fullName}
            </Link>
          ) : (
            <p className="text-[15px] font-medium">{person.fullName}</p>
          )}
          <p className="truncate text-[12.5px] text-muted">{[person.status, person.occupation].filter(Boolean).join(", ")}</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-[13px] text-ink-soft hover:border-accent hover:text-accent"
        >
          {person.met ? "Spend time" : "Say hello"}
          <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <div className="ml-12 mt-1 divide-y divide-line">
          {person.options.length === 0 && <p className="py-2 text-[13px] text-muted">Nothing to do together right now.</p>}
          {person.options.map((o) => (
            <ActionButton
              key={o.key}
              action={{ type: "interact", npcId: person.id, interaction: o.key }}
              label={o.label}
              description={o.description}
              preview={o}
              blocked={o.blocked}
              level={o.key === "ask_out" ? "major" : "activity"}
              confirmBody={o.key === "ask_out" ? "If it doesn't land, things may be awkward for a while." : undefined}
            />
          ))}
          {available.length === 0 && person.options.length > 0 && <p className="py-2 text-[12.5px] text-muted">Come back later. Some of these open up as you get closer.</p>}
        </div>
      )}
    </li>
  );
}
