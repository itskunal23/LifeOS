import { countryList } from "@/content/countries";
import { Logo } from "@/components/logo";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { GOALS } from "@/content/achievements";
import { MAJORS } from "@/content/academics";
import { BACKGROUNDS, INTERESTS, TUITION_PER_TERM_CENTS } from "@/content/skills";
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
    <div className="px-6 py-10">
      <Logo href="/play" />
      <div className="mt-12">
        <Onboarding
          backgrounds={BACKGROUNDS.map((b) => ({
            key: b.key,
            name: b.name,
            locked: !!b.premium && !slots.fullGame,
            description: b.summary,
            money: [`${dollars(b.startingCheckingCents)} to start`, b.monthlyAllowanceCents ? `${dollars(b.monthlyAllowanceCents)}/month from home` : null, b.scholarshipPerTermCents ? `${dollars(b.scholarshipPerTermCents)} scholarship per term` : null].filter(Boolean).join(", "),
          }))}
          countries={countryList()}
          universities={{
            seed: offerSeed,
            offers: universityOffers(offerSeed).map((u) => ({
              type: u.type,
              name: u.name,
              kind: UNIVERSITY_TYPES[u.type].label,
              pitch: u.pitch,
              identity: `The ${u.shortName} ${u.mascot}, ${u.colors}`,
              tuition: `${dollars(Math.round(TUITION_PER_TERM_CENTS * u.tuitionFactor))} tuition per term`,
            })),
          }}
          interests={INTERESTS.map((i) => ({ key: i.key, name: i.name }))}
          majors={MAJORS.map((m) => ({ key: m.key, name: m.name, description: m.description }))}
          goals={GOALS.filter((g) => ["close_friend", "honours_gpa", "savings", "get_fit", "internship"].includes(g.key)).map((g) => ({ key: g.key, name: g.name, description: g.description }))}
        />
      </div>
    </div>
  );
}
