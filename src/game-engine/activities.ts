import { COURSE_BY_KEY, LECTURE_HOURS } from "@/content/academics";
import { CLUB_BY_KEY } from "@/content/clubs";
import { LOCATION_BY_KEY } from "@/content/world";
import { attendMeeting, activeClubs } from "./clubs";
import { attendLecture, courseMeetsOn, study } from "./education";
import { canAfford, spend } from "./finance";
import { peopleAt } from "./npcs";
import { adjustRelationship, meet } from "./relationships";
import { chance, pick } from "./rng";
import { gainSkill } from "./skills";
import { addStory } from "./story";
import {
  activeEnrollments,
  adjustStat,
  currentEducation,
  hasMet,
  isStudent,
  npcByKey,
  passedCourses,
  relationshipFor,
  type Tx,
} from "./state";
import { formatHour, isWeekend, termAt, weekday } from "./time";
import type { GameState } from "./types";

export type ActionLevel = "quick" | "activity" | "major" | "life";
export type Certainty = "certain" | "likely" | "uncertain" | "long shot";

export interface ActivityInstance {
  key: string;
  targetId?: string;
  label: string;
  description: string;
  level: ActionLevel;
  hours: number;
  /** positive = costs energy, negative = restores */
  energy: number;
  costCents: number;
  benefits: string[];
  risks: string[];
  certainty: Certainty;
  /** null when it can be done right now */
  blocked: string | null;
  /** lower = more relevant; used for suggestions */
  priority: number;
}

type Resolver = (tx: Tx, targetId?: string) => string;

interface ActivityDef {
  key: string;
  locations: string[] | "home";
  list: (s: GameState, loc: string) => Omit<ActivityInstance, "key" | "blocked">[];
  /** time-of-day/conditions that make it unavailable (instance still listed with a reason) */
  gate?: (s: GameState, targetId?: string) => string | null;
  resolve: Resolver;
}

const one = (i: Omit<ActivityInstance, "key" | "blocked">) => [i];

function isHome(s: GameState, loc: string) {
  return loc === s.character.homeKey;
}

const ACTIVITIES: ActivityDef[] = [
  // ── Academics ──
  {
    key: "lecture",
    locations: ["quad"],
    list: (s) => {
      if (termAt(s.save.day).phase !== "classes") return [];
      return activeEnrollments(s)
        .map((e) => ({ e, c: COURSE_BY_KEY[e.courseKey]! }))
        .filter(({ c }) => courseMeetsOn(c, s.save.day))
        .map(({ e, c }) => ({
          targetId: e.id,
          label: `${c.code} lecture, ${formatHour(c.hour)}`,
          description: c.title,
          level: "activity" as const,
          hours: LECTURE_HOURS,
          energy: 6,
          costCents: 0,
          benefits: ["Course understanding", "Attendance counts toward your grade"],
          risks: [],
          certainty: "certain" as const,
          priority: 0,
        }));
    },
    gate: (s, id) => {
      const e = s.enrollments.find((x) => x.id === id);
      const c = e ? COURSE_BY_KEY[e.courseKey] : undefined;
      if (!e || !c) return "Not enrolled.";
      if (e.lastAttendedDay === s.save.day) return "Already attended today.";
      if (s.save.hour > c.hour + 0.25) return "This lecture has already started.";
      return null;
    },
    resolve: (tx, id) => {
      const e = tx.state.enrollments.find((x) => x.id === id)!;
      const c = COURSE_BY_KEY[e.courseKey]!;
      // Arriving early means waiting until it starts.
      tx.state.save.hour = Math.max(tx.state.save.hour, c.hour);
      attendLecture(tx, e);
      return `${c.code}: ${lectureFlavour(tx, c.key)}`;
    },
  },
  {
    key: "study",
    locations: ["penhallow_library", "home", "grindstone"],
    list: (s, loc) => {
      if (!currentEducation(s) || termAt(s.save.day).termIndex === null) return [];
      const eff = loc === "penhallow_library" ? "Focused, the library helps" : loc === "grindstone" ? "Noisy, but caffeinated" : "Comfortable, if distracting";
      return activeEnrollments(s).map((e) => {
        const c = COURSE_BY_KEY[e.courseKey]!;
        return {
          targetId: e.id,
          label: `Study ${c.code}`,
          description: `${c.title}, coursework ${Math.round(e.assignmentProgress)}%, ${eff}`,
          level: "activity" as const,
          hours: 2,
          energy: 12,
          costCents: 0,
          benefits: ["Understanding", "Progress on coursework", ...c.skills.map((k) => k[0]!.toUpperCase() + k.slice(1))],
          risks: [],
          certainty: "certain" as const,
          priority: 2 + e.assignmentProgress / 100,
        };
      });
    },
    gate: (s) => {
      if (s.character.locationKey === s.character.homeKey && Number(s.character.flags.noLaptopUntil ?? -1) > s.save.day) return "No laptop at home. Study at the library for now.";
      return null;
    },
    resolve: (tx, id) => {
      const e = tx.state.enrollments.find((x) => x.id === id)!;
      const loc = tx.state.character.locationKey;
      const eff = loc === "penhallow_library" ? 1.15 : loc === "grindstone" ? 0.9 : 0.85;
      study(tx, e, eff);
      const c = COURSE_BY_KEY[e.courseKey]!;
      return e.assignmentProgress >= 100 ? `${c.code} coursework is finished and ready to hand in.` : `Two solid hours on ${c.code}. Coursework at ${Math.round(e.assignmentProgress)}%.`;
    },
  },
  {
    key: "club_meeting",
    locations: ["foundry_nine", "penhallow_library", "ridgeline_rec", "quad", "the_lantern", "brookside_school"],
    list: (s, loc) =>
      activeClubs(s)
        .map((m) => CLUB_BY_KEY[m.clubKey]!)
        .filter((c) => c.locationKey === loc && weekday(s.save.day) === c.day && termAt(s.save.day).termIndex !== null)
        .map((c) => ({
          targetId: c.key,
          label: `${c.name}, ${formatHour(c.hour)}`,
          description: c.tagline,
          level: "activity" as const,
          hours: c.durationHours,
          energy: 12,
          costCents: 0,
          benefits: ["Standing in the club", "Time with members", ...c.skills.map((k) => k[0]!.toUpperCase() + k.slice(1))],
          risks: [],
          certainty: "certain" as const,
          priority: 0.5,
        })),
    gate: (s, id) => {
      const c = CLUB_BY_KEY[id ?? ""];
      if (!c) return "Unknown club.";
      if (s.save.hour > c.hour + 0.5) return "The meeting has already started.";
      if (s.character.flags[`club_${c.key}_last`] === s.save.day) return "Already went today.";
      return null;
    },
    resolve: (tx, id) => {
      const c = CLUB_BY_KEY[id!]!;
      tx.state.save.hour = Math.max(tx.state.save.hour, c.hour);
      return attendMeeting(tx, c);
    },
  },
  {
    key: "office_hours",
    locations: ["quad"],
    list: (s) => {
      const cs = activeEnrollments(s).some((e) => e.courseKey.startsWith("cs")) || [...passedCourses(s)].some((k) => k.startsWith("cs"));
      const brandt = npcByKey(s, "brandt");
      if (!cs || !brandt) return [];
      return one({
        label: "Office hours with Prof. Brandt",
        description: "Bring a specific question. She can tell if you haven't.",
        level: "activity",
        hours: 1,
        energy: 8,
        costCents: 0,
        benefits: ["Programming", "A relationship with a professor who hires research assistants"],
        risks: [],
        certainty: "certain",
        priority: 3,
      });
    },
    gate: (s) => (isWeekend(s.save.day) || s.save.hour < 13 || s.save.hour > 16 ? "Thursdays-ish, 1–5pm on weekdays." : null),
    resolve: (tx) => {
      const b = npcByKey(tx.state, "brandt")!;
      meet(tx, b, "quad");
      adjustRelationship(tx, b, { closeness: 4, trust: 3 }, "Came to office hours with a real question");
      gainSkill(tx, "programming", 10);
      gainSkill(tx, "analysis", 5);
      return pick(tx.state, [
        "Brandt reads your code in silence, circles one line and says, \"Why?\" You spend twenty minutes finding out. It was the right question.",
        "You ask about recursion. She answers with a question about mirrors. By the end, it clicks.",
        "\"You're the one with the edge cases.\" She almost smiles. You leave with three papers to read.",
      ]);
    },
  },
  {
    key: "career_centre",
    locations: ["quad"],
    list: (s) =>
      isStudent(s) || !s.careers.some((c) => c.status === "active")
        ? one({
            label: "Visit the Career Centre",
            description: "Grace Whitfield reviews CVs, preps interviews and knows every recruiter in Larkhaven.",
            level: "activity",
            hours: 1,
            energy: 6,
            costCents: 0,
            benefits: ["A stronger application for two months", "Advice"],
            risks: [],
            certainty: "certain",
            priority: 4,
          })
        : [],
    gate: (s) => (isWeekend(s.save.day) || s.save.hour > 16.5 ? "Open weekdays until 5pm." : null),
    resolve: (tx) => {
      const g = npcByKey(tx.state, "grace")!;
      const first = !hasMet(tx.state, g.id);
      meet(tx, g, "quad");
      adjustRelationship(tx, g, { closeness: 4, trust: 3 }, "Visited the Career Centre");
      tx.state.character.flags.cvReviewedDay = tx.state.save.day;
      gainSkill(tx, "writing", 6);
      return first
        ? "Grace reads your CV in six seconds, sighs kindly, and spends forty minutes making it say something."
        : "Grace has a list of three openings, two recruiters to email and one thing you keep doing wrong in your cover letters.";
    },
  },
  {
    key: "lawn",
    locations: ["quad"],
    list: () =>
      one({
        label: "Hang out on the lawn",
        description: "Sun, people-watching and the occasional frisbee to the head.",
        level: "activity",
        hours: 1,
        energy: 2,
        costCents: 0,
        benefits: ["Wellbeing", "Chance to meet someone new"],
        risks: [],
        certainty: "uncertain",
        priority: 6,
      }),
    resolve: (tx) => {
      adjustStat(tx, "wellbeing", 3);
      adjustStat(tx, "stress", -3);
      return meetSomeone(tx, "quad") ?? "You lie on the grass and watch clouds over the clock tower. Nobody needs anything from you for an hour.";
    },
  },
  // ── Home ──
  {
    key: "nap",
    locations: "home",
    list: () => one({ label: "Take a nap", description: "Ninety minutes, phone face-down.", level: "quick", hours: 1.5, energy: -22, costCents: 0, benefits: ["Energy"], risks: [], certainty: "certain", priority: 7 }),
    gate: (s) => (s.save.hour >= 20 ? "Too late for a nap. Just go to bed." : null),
    resolve: (tx) => {
      adjustStat(tx, "energy", 22);
      return "You wake up confused about what year it is, but much better.";
    },
  },
  {
    key: "common_room",
    locations: ["fenwick_hall"],
    list: (s) =>
      isStudent(s)
        ? one({ label: "Hang out in the common room", description: "Someone's always making toast.", level: "activity", hours: 1, energy: 4, costCents: 0, benefits: ["Time with your floor", "Wellbeing"], risks: [], certainty: "likely", priority: 5 })
        : [],
    resolve: (tx) => {
      adjustStat(tx, "wellbeing", 3);
      gainSkill(tx, "communication", 6);
      const here = peopleAt(tx.state, "fenwick_hall");
      if (!here.length) return "The common room is empty except for a cold slice of toast. You eat it.";
      for (const n of here) {
        meet(tx, n, "fenwick_hall");
        adjustRelationship(tx, n, { closeness: 2 }, "Hung out in the common room");
      }
      return `${here.map((n) => n.firstName).join(" and ")} ${here.length > 1 ? "are" : "is"} there. An hour disappears into an argument about the best cereal.`;
    },
  },
  {
    key: "game_night",
    locations: ["fenwick_hall"],
    list: (s) => {
      const theo = npcByKey(s, "theo");
      const rel = theo ? relationshipFor(s, theo.id) : undefined;
      if (!theo || !rel || rel.flags.livingTogether === false || !peopleAt(s, "fenwick_hall").some((n) => n.id === theo.id)) return [];
      return one({ label: "Game night with Theo", description: "He's been wanting to show you a roguelike he's 'studying'.", level: "activity", hours: 2.5, energy: 6, costCents: 0, benefits: ["Theo", "Wellbeing", "Creativity"], risks: ["Time"], certainty: "certain", priority: 4 });
    },
    gate: (s) => (s.save.hour < 18 ? "Evenings only. He's got class." : null),
    resolve: (tx) => {
      const theo = npcByKey(tx.state, "theo")!;
      adjustRelationship(tx, theo, { closeness: 5, trust: 2 }, "Game night");
      adjustStat(tx, "wellbeing", 6);
      gainSkill(tx, "creativity", 8);
      return pick(tx.state, [
        "Three runs, three deaths, one very loud argument about whether the final boss is fair. (It isn't.)",
        "Theo pauses every five minutes to explain a design decision. You find you don't mind.",
        "You beat his high score on your first try. He doesn't speak to you for ten minutes. Then he wants a rematch.",
      ]);
    },
  },
  {
    key: "call_home",
    locations: "home",
    list: () => one({ label: "Call home", description: "Someone's going to ask if you're eating properly.", level: "quick", hours: 0.75, energy: 2, costCents: 0, benefits: ["Wellbeing", "Less stress"], risks: [], certainty: "certain", priority: 8 }),
    gate: (s) => (s.character.flags.calledHomeDay === s.save.day ? "You already called today." : s.save.hour >= 23 ? "Too late to call." : null),
    resolve: (tx) => {
      tx.state.character.flags.calledHomeDay = tx.state.save.day;
      adjustStat(tx, "wellbeing", 4);
      adjustStat(tx, "stress", -4);
      return pick(tx.state, ["Forty minutes on the neighbour's new fence. Somehow it's exactly what you needed.", "They ask about your grades, your friends and whether you've bought a winter coat. Two out of three.", "You don't mention the hard parts. You don't need to. They can hear it, and they're kind about it."]);
    },
  },
  {
    key: "side_project",
    locations: ["penhallow_library", "home", "foundry_nine"],
    list: (s) => {
      const p = Number(s.character.flags.projectProgress ?? 0);
      return one({
        label: "Work on a side project",
        description: `Something of your own, outside of class. ${p > 0 ? `Current project ${Math.round(p)}% done.` : "Start something."}`,
        level: "activity",
        hours: 3,
        energy: 15,
        costCents: 0,
        benefits: ["Programming", "Creativity", "Finished projects strengthen applications"],
        risks: [],
        certainty: "certain",
        priority: 5,
      });
    },
    resolve: (tx) => {
      gainSkill(tx, "programming", 12);
      gainSkill(tx, "creativity", 6);
      const f = tx.state.character.flags;
      const p = Number(f.projectProgress ?? 0) + 22;
      if (p >= 100) {
        f.projectProgress = 0;
        f.projects = Number(f.projects ?? 0) + 1;
        addStory(tx, { category: "achievement", title: "Finished a side project", body: `Project #${f.projects} is live. Small, real, yours.`, significance: 1 });
        return "You push the last commit and send the link to three people. It works. You built a thing.";
      }
      f.projectProgress = p;
      return `Three hours of building. Your project is about ${Math.round(p)}% of the way there.`;
    },
  },
  {
    key: "read_widely",
    locations: ["penhallow_library"],
    list: () => one({ label: "Read beyond the syllabus", description: "The fourth floor has journals nobody checks out.", level: "activity", hours: 2, energy: 10, costCents: 0, benefits: ["Analysis", "Writing"], risks: [], certainty: "certain", priority: 6 }),
    resolve: (tx) => {
      gainSkill(tx, "analysis", 10);
      gainSkill(tx, "writing", 8);
      return "You fall down a rabbit hole about the economics of shipping containers. Two hours, gone. Worth it.";
    },
  },
  // ── Fitness ──
  {
    key: "workout",
    locations: ["ridgeline_rec"],
    list: () => one({ label: "Work out", description: "Weights and the rowing machines.", level: "activity", hours: 1.5, energy: 18, costCents: 0, benefits: ["Fitness", "Less stress"], risks: [], certainty: "certain", priority: 4 }),
    resolve: (tx) => {
      gainSkill(tx, "fitness", 14);
      adjustStat(tx, "stress", -6);
      adjustStat(tx, "wellbeing", 3);
      const met = meetSomeone(tx, "ridgeline_rec", 0.3);
      return met ?? "Sweaty, sore, clear-headed.";
    },
  },
  {
    key: "swim",
    locations: ["ridgeline_rec"],
    list: () => one({ label: "Swim laps", description: "Twenty lengths and a long shower.", level: "activity", hours: 1, energy: 10, costCents: 0, benefits: ["Fitness", "Much less stress"], risks: [], certainty: "certain", priority: 5 }),
    resolve: (tx) => {
      gainSkill(tx, "fitness", 9);
      adjustStat(tx, "stress", -9);
      return "Underwater, nobody can email you.";
    },
  },
  // ── Café ──
  {
    key: "coffee",
    locations: ["grindstone"],
    list: () => one({ label: "Get a coffee", description: "Luca will judge your order, lovingly.", level: "quick", hours: 0.25, energy: -10, costCents: 4_50, benefits: ["Energy"], risks: [], certainty: "certain", priority: 6 }),
    gate: (s) => (s.character.flags.coffeeDay === s.save.day && Number(s.character.flags.coffeeCount ?? 0) >= 2 ? "That's enough caffeine for one day." : null),
    resolve: (tx) => {
      const f = tx.state.character.flags;
      f.coffeeCount = f.coffeeDay === tx.state.save.day ? Number(f.coffeeCount ?? 0) + 1 : 1;
      f.coffeeDay = tx.state.save.day;
      spend(tx, 4_50, "food", "Coffee at The Grindstone");
      adjustStat(tx, "energy", 10);
      const luca = npcByKey(tx.state, "luca");
      if (luca && !hasMet(tx.state, luca.id)) {
        meet(tx, luca, "grindstone");
        return "\"New face! First one's on me.\" He charges you anyway, then winks and slips a biscuit on the saucer. That's Luca.";
      }
      return "Hot, strong, and handed over with a raised eyebrow about your choice of milk.";
    },
  },
  {
    key: "lunch",
    locations: ["grindstone"],
    list: () => one({ label: "Have lunch", description: "Soup of the day and whatever's left of the bread.", level: "activity", hours: 1, energy: -8, costCents: 11_00, benefits: ["Wellbeing", "Energy"], risks: [], certainty: "certain", priority: 6 }),
    gate: (s) => (s.save.hour < 11 || s.save.hour > 15 ? "Lunch is served 11am–3pm." : null),
    resolve: (tx) => {
      spend(tx, 11_00, "food", "Lunch at The Grindstone");
      adjustStat(tx, "energy", 8);
      adjustStat(tx, "wellbeing", 4);
      return meetSomeone(tx, "grindstone", 0.35) ?? "The soup is good. The bread is better. You sit by the window and let your brain idle.";
    },
  },
  // ── City ──
  {
    key: "eat_out",
    locations: ["old_town"],
    list: () => one({ label: "Eat out in Old Town", description: "Dumplings, fish, or the Ethiopian place with the queue.", level: "activity", hours: 1.5, energy: -10, costCents: 26_00, benefits: ["Wellbeing", "Energy"], risks: ["Money"], certainty: "certain", priority: 6 }),
    resolve: (tx) => {
      spend(tx, 26_00, "food", "Dinner in Old Town");
      adjustStat(tx, "energy", 10);
      adjustStat(tx, "wellbeing", 6);
      return pick(tx.state, ["You try the place with the queue. The queue was right.", "Dumplings by the ferry terminal, eaten too fast while they're still too hot.", "A small table, a big bowl, and the harbour going dark outside."]);
    },
  },
  {
    key: "market",
    locations: ["old_town"],
    list: (s) => (weekday(s.save.day) === 5 ? one({ label: "Saturday market", description: "Bread, records, second-hand cameras and a man selling exclusively honey.", level: "activity", hours: 2, energy: 6, costCents: 12_00, benefits: ["Wellbeing", "Creativity", "Might run into someone"], risks: [], certainty: "likely", priority: 4 }) : []),
    gate: (s) => (s.save.hour > 15 ? "The market packs up at 3pm." : null),
    resolve: (tx) => {
      spend(tx, 12_00, "shopping", "Saturday market");
      adjustStat(tx, "wellbeing", 6);
      gainSkill(tx, "creativity", 8);
      return meetSomeone(tx, "old_town", 0.5) ?? "You come home with good bread, a used paperback and a jar of honey you didn't intend to buy.";
    },
  },
  {
    key: "bookshop",
    locations: ["old_town"],
    list: () => one({ label: "Browse the bookshop", description: "Three floors, a cat, no organising principle.", level: "activity", hours: 1, energy: 2, costCents: 12_00, benefits: ["Writing", "Creativity"], risks: [], certainty: "certain", priority: 7 }),
    resolve: (tx) => {
      spend(tx, 12_00, "shopping", "Bookshop");
      gainSkill(tx, "writing", 10);
      gainSkill(tx, "creativity", 6);
      return "You leave with a book of essays and the cat's tacit approval.";
    },
  },
  {
    key: "night_out",
    locations: ["the_lantern"],
    list: () => one({ label: "Stay for the band", description: "Whoever's playing, it's loud and it's local.", level: "activity", hours: 3.5, energy: 15, costCents: 22_00, benefits: ["Wellbeing", "Much less stress", "Time with whoever's here"], risks: ["Tired tomorrow"], certainty: "likely", priority: 3 }),
    gate: (s) => (s.save.hour < 19 ? "Doors open at 7pm." : s.save.hour > 22 ? "Last set's nearly over." : null),
    resolve: (tx) => {
      spend(tx, 22_00, "social", "Night at The Lantern");
      adjustStat(tx, "wellbeing", 8);
      adjustStat(tx, "stress", -8);
      gainSkill(tx, "communication", 8);
      const here = peopleAt(tx.state, "the_lantern");
      for (const n of here) {
        meet(tx, n, "the_lantern");
        adjustRelationship(tx, n, { closeness: 4, romance: 1 }, "A night at The Lantern");
      }
      return here.length ? `${here.map((n) => n.firstName).join(" and ")} ${here.length > 1 ? "are" : "is"} here. The band is great; the conversation between sets is better.` : "You dance badly and don't care. Ears ringing all the way home.";
    },
  },
  {
    key: "open_mic",
    locations: ["the_lantern"],
    list: (s) => (weekday(s.save.day) === 3 ? one({ label: "Play the open mic", description: "Thursday nights. Five minutes. Anything goes.", level: "activity", hours: 2, energy: 12, costCents: 0, benefits: ["Creativity", "Confidence"], risks: ["Public embarrassment"], certainty: "uncertain", priority: 4 }) : []),
    gate: (s) => (s.save.hour < 19 ? "Sign-up opens at 7pm." : s.save.hour > 22 ? "Sign-up has closed." : null),
    resolve: (tx) => {
      gainSkill(tx, "creativity", 18);
      gainSkill(tx, "communication", 10);
      const good = chance(tx.state, 0.4 + tx.state.character.traits.extraversion / 250);
      adjustStat(tx, "wellbeing", good ? 10 : -3);
      if (good && !tx.state.character.flags.openMic) {
        tx.state.character.flags.openMic = true;
        addStory(tx, { category: "life", title: "First time on stage", body: "Five minutes at The Lantern's open mic. People clapped and meant it.", significance: 1 });
      }
      return good ? "Your hands shake for the first thirty seconds and then they don't. Someone whoops. You'll remember that whoop." : "You forget the second verse. The crowd is kind. You are less kind to yourself on the walk home.";
    },
  },
  {
    key: "cowork",
    locations: ["foundry_nine"],
    list: () => one({ label: "Buy a day pass and work", description: "Long tables, good Wi-Fi, founders arguing in the kitchen.", level: "activity", hours: 3, energy: 12, costCents: 8_00, benefits: ["Business", "Founders to meet"], risks: [], certainty: "certain", priority: 5 }),
    resolve: (tx) => {
      spend(tx, 8_00, "work", "Foundry Nine day pass");
      gainSkill(tx, "business", 10);
      gainSkill(tx, "programming", 4);
      return meetSomeone(tx, "foundry_nine", 0.6) ?? "You overhear three pitches, two arguments about pricing and one genuinely good idea. You write it down.";
    },
  },
  {
    key: "volunteer",
    locations: ["st_aurelia"],
    list: (s) => (isWeekend(s.save.day) ? one({ label: "Volunteer shift", description: "Wayfinding, wheelchairs and a lot of tea for worried families.", level: "activity", hours: 3, energy: 16, costCents: 0, benefits: ["Communication", "Wellbeing", "Healthcare experience"], risks: [], certainty: "certain", priority: 4 }) : []),
    gate: (s) => (s.save.hour > 14 ? "The last volunteer shift starts at 2pm." : null),
    resolve: (tx) => {
      gainSkill(tx, "communication", 10);
      adjustStat(tx, "wellbeing", 6);
      tx.state.character.flags.volunteerShifts = Number(tx.state.character.flags.volunteerShifts ?? 0) + 1;
      return meetSomeone(tx, "st_aurelia", 0.8) ?? "An old man tells you about the ferries in the sixties while you wait for his daughter. You don't hurry him.";
    },
  },
  {
    key: "tutor",
    locations: ["brookside_school"],
    list: (s) => (!isWeekend(s.save.day) ? one({ label: "Tutor at homework club", description: "Fractions, spelling, and one kid who only wants to talk about sharks.", level: "activity", hours: 2, energy: 12, costCents: 0, benefits: ["Communication", "Leadership", "Wellbeing"], risks: [], certainty: "certain", priority: 4 }) : []),
    resolve: (tx) => {
      gainSkill(tx, "communication", 14);
      gainSkill(tx, "leadership", 8);
      adjustStat(tx, "wellbeing", 5);
      return "The shark kid finally gets long division when you explain it with sharks.";
    },
  },
  {
    key: "watch_game",
    locations: ["cormorant_arena"],
    list: (s) => ([4, 5].includes(weekday(s.save.day)) ? one({ label: "Watch the Gulls play", description: "Cheap seats, loud crowd.", level: "activity", hours: 3, energy: 8, costCents: 28_00, benefits: ["Wellbeing", "Much less stress"], risks: ["Money"], certainty: "certain", priority: 4 }) : []),
    gate: (s) => (s.save.hour < 18 || s.save.hour > 20 ? "Tip-off is at 7pm." : null),
    resolve: (tx) => {
      spend(tx, 28_00, "social", "Gulls game");
      adjustStat(tx, "wellbeing", 9);
      adjustStat(tx, "stress", -8);
      const here = peopleAt(tx.state, "cormorant_arena");
      for (const n of here) adjustRelationship(tx, n, { closeness: 4 }, "Watched the Gulls together");
      return chance(tx.state, 0.5) ? "The Gulls win on a last-second shot and eight thousand people lose their minds. Including you." : "The Gulls lose by twenty. The pretzel was good though.";
    },
  },
];

function lectureFlavour(tx: Tx, courseKey: string): string {
  const lines: Record<string, string[]> = {
    cs101: ["The lecturer live-codes a bug, then spends twenty minutes enjoying finding it.", "Today: loops. Someone asks if infinite loops are a feature. Brief silence."],
    math110: ["Derivatives, explained using the speed of a ferry. You'll never unsee it.", "The professor fills four boards and says, \"So, obviously…\" It isn't obvious. It will be."],
    writ100: ["A whole hour on the topic sentence. Weirdly, it's riveting.", "Peer review: someone circles every 'very' in your draft."],
  };
  return pick(tx.state, lines[courseKey] ?? ["You take good notes. Most of it makes sense.", "A dense lecture. You catch most of it.", "The lecturer goes off on a tangent that turns out to be the best part."]);
}

/** Small chance to meet someone who's at this location. Returns narrative if it happened. */
function meetSomeone(tx: Tx, loc: string, p = 0.45): string | null {
  const unmet = peopleAt(tx.state, loc).filter((n) => !hasMet(tx.state, n.id));
  if (!unmet.length || !chance(tx.state, p)) return null;
  const n = pick(tx.state, unmet);
  meet(tx, n, loc);
  return `You get talking to ${n.firstName} ${n.lastName}. ${introLine(n.npcKey)}`;
}

function introLine(key: string): string {
  const lines: Record<string, string> = {
    sol: "They were photographing the light through the windows and apologised for including you in the frame.",
    ada: "She was sketching a gear assembly on a napkin and let you watch.",
    kofi: "He offers you a protein bar and a place on the novice rowing squad, in that order.",
    maren: "She's colour-coding flashcards with alarming speed.",
    jonah: "Within two minutes he's pitched you an app and asked what you think. He actually listens.",
    desmond: "He shows you a photo of a soil sensor with the pride other people reserve for children.",
    luca: "He remembers your name immediately and your order by the second visit.",
  };
  return lines[key] ?? "You swap names and find you have a few things in common.";
}

function homeOrList(locs: string[] | "home", s: GameState, loc: string): boolean {
  if (locs === "home") return isHome(s, loc);
  return locs.includes(loc) || (locs.includes("home") && isHome(s, loc));
}

function commonBlock(s: GameState, a: { hours: number; energy: number; costCents: number }, loc: string): string | null {
  const def = LOCATION_BY_KEY[loc];
  if (s.save.hour + a.hours > 24) return "Not enough hours left today.";
  if (def && (s.save.hour < def.open[0] || s.save.hour + Math.min(a.hours, 1) > def.open[1])) return `${def.name} is closed right now.`;
  if (a.energy > 0 && s.character.energy < a.energy) return "You're too tired. Rest, grab a coffee or call it a night.";
  if (a.costCents > 0 && !canAfford({ state: s }, a.costCents, true)) return "You can't afford this right now.";
  return null;
}

export function activitiesAt(s: GameState, loc: string): ActivityInstance[] {
  const out: ActivityInstance[] = [];
  for (const def of ACTIVITIES) {
    if (!homeOrList(def.locations, s, loc)) continue;
    for (const inst of def.list(s, loc)) {
      const blocked = def.gate?.(s, inst.targetId) ?? commonBlock(s, inst, loc);
      out.push({ ...inst, key: def.key, blocked });
    }
  }
  return out.sort((a, b) => a.priority - b.priority);
}

export function findActivity(s: GameState, key: string, targetId?: string): { def: ActivityDef; inst: ActivityInstance } | null {
  const def = ACTIVITIES.find((d) => d.key === key);
  if (!def) return null;
  const inst = activitiesAt(s, s.character.locationKey).find((i) => i.key === key && (i.targetId ?? undefined) === (targetId ?? undefined));
  if (!inst) return null;
  return { def, inst };
}
