import { countryList } from "@/content/countries";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { DIRECTIONS, PERSONALITY } from "@/content/directions";
import { BACKGROUNDS, TUITION_PER_TERM_CENTS } from "@/content/skills";
import { UNIVERSITY_TYPES, universityOffers } from "@/content/universities";
import { listSaves, saveSlots } from "@/server/game-service";
import { Onboarding } from "./onboarding";

export const metadata = { title: "A new life" };

const dollars = (c: number) => `$${(c / 100).toLocaleString("en-US")}`;

export default async function NewLifePage() {
  const [saves, slots] = await Promise.all([listSaves(), saveSlots()]);
  if (saves.length >= slots.max) redirect("/play");
  // A fresh seed per visit, so every new life gets its own three schools.
  const offerSeed = randomUUID();
  return (
    <Onboarding
      backgrounds={BACKGROUNDS.map((b) => ({
        key: b.key,
        name: b.name,
        locked: !!b.premium && !slots.fullGame,
        description: b.summary,
        money: [`${dollars(b.startingCheckingCents)} to start`, b.monthlyAllowanceCents ? `${dollars(b.monthlyAllowanceCents)}/month from home` : null, b.scholarshipPerTermCents ? `${dollars(b.scholarshipPerTermCents)} scholarship per term` : null].filter(Boolean).join(", "),
      }))}
      countries={countryList()}
      directions={DIRECTIONS.map((d) => ({ key: d.key, name: d.name, blurb: d.blurb, note: d.note ?? null, school: d.school, playable: d.playable }))}
      personality={PERSONALITY.map((p) => ({ key: p.key, name: p.name }))}
      universities={{
        seed: offerSeed,
        offers: universityOffers(offerSeed).map((u) => ({
          type: u.type,
          name: u.name,
          kind: UNIVERSITY_TYPES[u.type].label,
          pitch: u.pitch,
          tuition: `${dollars(Math.round(TUITION_PER_TERM_CENTS * u.tuitionFactor))} tuition per term`,
        })),
      }}
    />
  );
}
