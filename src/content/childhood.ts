import type { SkillKey, TraitKey } from "@/game-engine/types";

/**
 * Four moments from growing up, played during character creation. Each answer nudges
 * personality and starting skills, and some leave a flag that a later event picks up.
 */

export interface ChildhoodOption {
  key: string;
  label: string;
  /** what the player sees after picking, in the second person */
  memory: string;
  traits: Partial<Record<TraitKey, number>>;
  /** starting skill levels added on top of background and interests */
  skills: Partial<Record<SkillKey, number>>;
  flags?: Record<string, string | boolean>;
  /** money saved before arriving, in cents */
  savingsCents?: number;
}

export interface ChildhoodMoment {
  key: "age7" | "age13" | "age16" | "summer";
  age: number;
  title: string;
  prompt: string;
  options: ChildhoodOption[];
}

export const CHILDHOOD: readonly ChildhoodMoment[] = [
  {
    key: "age7",
    age: 7,
    title: "Age 7",
    prompt: "Danny from next door borrows your new bike, rides it into a ditch and bends the front wheel. He says it was like that already.",
    options: [
      { key: "tell", label: "Tell his mum exactly what happened", memory: "You told Danny's mum. He had to pay for the wheel out of his pocket money for a year.", traits: { conscientiousness: 1 }, skills: { communication: 3 } },
      { key: "fight", label: "Push him into the same ditch", memory: "You pushed Danny into the ditch. You both got grounded, and somehow became friends.", traits: { agreeableness: -1, resilience: 1 }, skills: { fitness: 3 } },
      { key: "fix", label: "Straighten the wheel yourself with Dad's tools", memory: "You fixed the wheel yourself. It wobbled forever, and you were proud of the wobble.", traits: { openness: 1 }, skills: { creativity: 3, programming: 1 } },
    ],
  },
  {
    key: "age13",
    age: 13,
    title: "Age 13",
    prompt: "Your mum finds the phone you bought with birthday money and hid under a loose floorboard. She holds it up and asks whose it is.",
    options: [
      { key: "own", label: "Say it's yours", memory: "You owned up about the phone. She took it for a month and trusted you a little more after.", traits: { conscientiousness: 1, agreeableness: 1 }, skills: {} },
      { key: "lie", label: "Say a friend asked you to hide it", memory: "You said it was a friend's. She didn't believe you, but she couldn't prove it.", traits: { openness: 1 }, skills: { communication: 3 } },
      { key: "blame", label: "Say your little brother hid it there", memory: "You blamed your little brother for the phone. He took the grounding and never said a word.", traits: { agreeableness: -1 }, skills: { business: 2 }, flags: { blamedBrother: true } },
    ],
  },
  {
    key: "age16",
    age: 16,
    title: "Age 16",
    prompt: "Your last free summer before exams. There's a weekend job going at the chip shop, auditions for the school play, and a scholarship exam in September.",
    options: [
      { key: "job", label: "Take the chip shop shifts", memory: "You worked weekends at the chip shop and saved most of it. You still smell vinegar in your sleep.", traits: { resilience: 1 }, skills: { business: 3 }, savingsCents: 300_00 },
      { key: "play", label: "Audition for the lead", memory: "You got the lead in the school play. Your nan cried. Your brother filmed the bit where you forgot your line.", traits: { extraversion: 1 }, skills: { communication: 2, creativity: 2 } },
      { key: "study", label: "Study every night for the scholarship", memory: "You studied every night that summer. You didn't win the scholarship, but you learned how to work.", traits: { conscientiousness: 1 }, skills: { analysis: 3, writing: 2 } },
    ],
  },
  {
    key: "summer",
    age: 18,
    title: "The summer before college",
    prompt: "Your best friend Jess wants you to put college off a year and go travelling together. The train tickets are already in their basket.",
    options: [
      { key: "promise", label: "Say no, and promise to visit every month", memory: "You told Jess no and promised to visit every month. You both meant it.", traits: { agreeableness: 1 }, skills: {}, flags: { jess: "promised" } },
      { key: "clean", label: "Say no, and say it clearly", memory: "You told Jess no, clearly. It was the hardest conversation of your summer.", traits: { resilience: 1 }, skills: { leadership: 2 }, flags: { jess: "distant" } },
      { key: "almost", label: "Nearly say yes, then go to college anyway", memory: "You nearly said yes to Jess. You went to college anyway, and neither of you has mentioned it since.", traits: { openness: 1 }, skills: { writing: 2 }, flags: { jess: "unsaid" } },
    ],
  },
];

export const CHILDHOOD_BY_KEY = Object.fromEntries(CHILDHOOD.map((m) => [m.key, m])) as Record<ChildhoodMoment["key"], ChildhoodMoment>;

export type ChildhoodChoices = Partial<Record<ChildhoodMoment["key"], string>>;

/** Resolves answers to options, ignoring keys that don't exist. */
export function childhoodOptions(choices: ChildhoodChoices | undefined): { moment: ChildhoodMoment; option: ChildhoodOption }[] {
  if (!choices) return [];
  return CHILDHOOD.flatMap((moment) => {
    const option = moment.options.find((o) => o.key === choices[moment.key]);
    return option ? [{ moment, option }] : [];
  });
}
