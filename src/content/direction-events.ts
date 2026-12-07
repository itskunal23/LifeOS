import type { EventDef } from "@/game-engine/event-types";
import { earn, spend } from "@/game-engine/finance";
import { adjustRelationship, meet, remember } from "@/game-engine/relationships";
import { roll } from "@/game-engine/rng";
import { gainSkill } from "@/game-engine/skills";
import { adjustStat, clamp, isStudent, npcByKey, skillLevel, type Tx } from "@/game-engine/state";
import { addStory } from "@/game-engine/story";
import { weekday } from "@/game-engine/time";
import type { GameState, Npc, SkillKey } from "@/game-engine/types";

// Scenarios that only happen to players heading in a particular direction, so a future in
// tech plays differently from one in research or the arts. They need the careerDirection
// flag, which older saves don't have, so those saves never see them.

const heading = (s: GameState, ...keys: string[]) => keys.includes(String(s.character.flags.careerDirection ?? ""));
const odds = (s: GameState, skill: SkillKey, difficulty: number) => clamp(0.5 + (skillLevel(s, skill) - difficulty) / 50, 0.08, 0.94);
const label = (p: number) => (p >= 0.7 ? "likely" : p >= 0.4 ? "uncertain" : "long shot") as "likely" | "uncertain" | "long shot";
const person = (s: GameState, key: string): Npc => {
  const n = npcByKey(s, key);
  if (!n) throw new Error(`NPC ${key} missing`);
  return n;
};
const hours = (tx: Tx, h: number) => {
  tx.state.save.hour = Math.min(24, tx.state.save.hour + h);
};
const flagDay = (s: GameState, flag: string) => (typeof s.character.flags[flag] === "number" ? (s.character.flags[flag] as number) : null);
const morning = (s: GameState) => s.save.hour <= 12;

// ── Technology ───────────────────────────────────────────────────────────────

const techSideProject: EventDef = {
  key: "dir_tech_side_project",
  category: "academic",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "technology") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "Theo wants to build something",
  body: () =>
    "Theo slides his laptop across the desk. It's a half-finished app that tells you when the dining hall queue is short. \"It works. Mostly. I need someone who can actually make it not crash.\" It would eat your evenings for a week.",
  npcKey: () => "theo",
  defaultChoice: "pass",
  choices: [
    {
      key: "build",
      label: "Build it with him",
      preview: (s) => ({ hours: 4, energy: 25, benefits: ["Programming", "A real project for your CV", "Closer to Theo"], risks: ["Less time for coursework"], certainty: label(odds(s, "programming", 20)) }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -25);
        gainSkill(tx, "programming", 40);
        const theo = person(tx.state, "theo");
        adjustRelationship(tx, theo, { closeness: 7, trust: 4 }, "Built the queue app together");
        tx.state.character.flags.projects = Number(tx.state.character.flags.projects ?? 0) + 1;
        tx.state.character.flags.tech_side_project_day = tx.state.save.day;
        if (roll(tx.state) < odds(tx.state, "programming", 20)) {
          addStory(tx, { category: "education", title: "Shipped an app with Theo", body: "A dining-hall queue tracker. Two hundred students used it in its first week.", significance: 2, npcId: theo.id });
          return "By Thursday it stops crashing. By Friday two hundred people on campus are using it, and someone has already asked for a dark mode.";
        }
        return "It crashes in front of half your corridor on launch night. You find the bug at 2am. It's yours now, and it works.";
      },
    },
    {
      key: "own",
      label: "Polish your own portfolio instead",
      preview: () => ({ hours: 3, energy: 15, benefits: ["Programming", "Something you fully own"], risks: ["Theo builds it without you"], certainty: "certain" }),
      resolve: (tx) => {
        hours(tx, 3);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "programming", 25);
        tx.state.character.flags.projects = Number(tx.state.character.flags.projects ?? 0) + 1;
        return "You spend the week tidying your own code and writing a README people might actually read. Theo's app launches without you. It's fine. It's mostly fine.";
      },
    },
    { key: "pass", label: "Not this week", preview: () => ({ benefits: ["Your evenings stay free"], risks: [], certainty: "certain" }), resolve: () => "\"Your loss,\" says Theo, cheerfully, and keeps typing." },
  ],
};

const techOutage: EventDef = {
  key: "dir_tech_outage",
  category: "academic",
  importance: "major",
  trigger: "random",
  weight: 1.2,
  once: true,
  expiresIn: 1,
  when: (s) => heading(s, "technology") && flagDay(s, "tech_side_project_day") !== null && s.save.day - flagDay(s, "tech_side_project_day")! >= 10,
  title: () => "The app is down",
  body: () =>
    "You wake up to forty notifications. Overnight the queue app started showing every dining hall as empty, and the breakfast line is now the longest of the year. Theo is at his sister's for the weekend. It's on you.",
  defaultChoice: "morning",
  choices: [
    {
      key: "fix",
      label: "Fix it now",
      preview: (s) => ({ hours: 3, energy: 25, benefits: ["Programming", "Your users trust you"], risks: ["A rough morning", "Worse mood"], certainty: label(odds(s, "programming", 28)) }),
      resolve: (tx) => {
        hours(tx, 3);
        adjustStat(tx, "energy", -25);
        adjustStat(tx, "stress", 8);
        gainSkill(tx, "programming", 35);
        if (roll(tx.state) < odds(tx.state, "programming", 28)) {
          addStory(tx, { category: "education", title: "Fixed a live outage", body: "A time-zone bug took the queue app down. You found it before anyone missed lunch.", significance: 1 });
          return "It's a time-zone bug, of course. You fix it before lunch and post a short, honest apology. Three people reply with a thumbs up, which feels like an award.";
        }
        return "You get it limping by noon, not really fixed. Tonight you'll write it properly. This morning taught you more than a month of lectures.";
      },
    },
    {
      key: "ask",
      label: "Ask Ada for help",
      unavailable: (s) => (npcByKey(s, "ada") ? null : "You don't know anyone who could help."),
      preview: () => ({ hours: 2, energy: 10, benefits: ["Communication", "Meet a strong programmer"], risks: ["You owe her one"], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 2);
        adjustStat(tx, "energy", -10);
        gainSkill(tx, "communication", 15);
        gainSkill(tx, "programming", 15);
        const ada = person(tx.state, "ada");
        meet(tx, ada, "penhallow_library");
        adjustRelationship(tx, ada, { closeness: 6, trust: 5 }, "Helped fix the queue app outage");
        remember(tx, ada, "favour", `Helped ${tx.state.character.firstName} fix an outage.`, 2);
        return "Ada reads your code for ninety seconds, says \"oh, it's the time zone,\" and is right. She makes you fix it yourself while she watches. You learn twice as fast as you would have alone.";
      },
    },
    {
      key: "morning",
      label: "Deal with it after class",
      preview: () => ({ benefits: ["You make your lectures"], risks: ["Users notice"], certainty: "certain" }),
      resolve: (tx) => {
        adjustStat(tx, "stress", 4);
        return "You put a note up saying it's broken and go to class. Half the users have gone by the time it's back.";
      },
    },
  ],
};

// ── Business ─────────────────────────────────────────────────────────────────

const bizFirstClient: EventDef = {
  key: "dir_biz_first_client",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "business") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "Your first client",
  body: () =>
    "The owner of Grindstone, the café off the Quad, overhears you talking about pricing and asks for help. Her afternoon trade is dying and she doesn't know why. \"I can't pay much. I can pay something.\"",
  defaultChoice: "decline",
  choices: [
    {
      key: "charge",
      label: "Take it on for $120",
      preview: (s) => ({ hours: 4, energy: 15, benefits: ["$120", "Business sense", "A reference"], risks: ["If your advice flops, she'll remember"], certainty: label(odds(s, "business", 18)) }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "business", 35);
        gainSkill(tx, "analysis", 15);
        earn(tx, 120_00, "work", "Pricing advice for Grindstone");
        tx.state.character.flags.biz_client_day = tx.state.save.day;
        if (roll(tx.state) < odds(tx.state, "business", 18)) {
          tx.state.character.flags.biz_client_good = true;
          addStory(tx, { category: "career", title: "Landed a first client", body: "Helped Grindstone fix its afternoon trade with a student discount and a new menu board.", significance: 2 });
          return "A student discount after 2pm and a chalkboard that says so. Two weeks later her afternoons are busy again. She pays you, and adds a free coffee a day \"until I go broke.\"";
        }
        return "Your idea of raising prices makes things worse for a week. You go back, admit it, and change course. She pays you anyway, a little less warmly.";
      },
    },
    {
      key: "free",
      label: "Help for free",
      preview: () => ({ hours: 3, energy: 10, benefits: ["Business sense", "Goodwill"], risks: ["No money"], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 3);
        adjustStat(tx, "energy", -10);
        adjustStat(tx, "wellbeing", 3);
        gainSkill(tx, "business", 28);
        tx.state.character.flags.biz_client_day = tx.state.save.day;
        return "You spend an afternoon counting customers and an evening on a spreadsheet. She listens to all of it and promises you'll never pay for a coffee there again.";
      },
    },
    { key: "decline", label: "Too busy right now", preview: () => ({ benefits: ["More time for classes"], risks: [], certainty: "certain" }), resolve: () => "You say you're swamped. She nods. You notice the café is still empty every afternoon." },
  ],
};

const bizPartnership: EventDef = {
  key: "dir_biz_partnership",
  category: "career",
  importance: "major",
  trigger: "random",
  weight: 1.2,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "business") && isStudent(s) && s.save.day >= 30 && morning(s),
  title: () => "Jonah wants a co-founder",
  body: () =>
    "Jonah corners you after a lecture. His textbook-swap startup has users, no revenue, and no one who reads spreadsheets for fun. He offers you 10% of the company to run the numbers. \"It's either a lesson or a fortune. Probably a lesson.\"",
  npcKey: () => "jonah",
  defaultChoice: "decline",
  choices: [
    {
      key: "join",
      label: "Take the 10%",
      preview: () => ({ energy: 20, benefits: ["Business sense and leadership", "A stake in Lendle", "Closer to Jonah"], risks: ["Hours every week", "Worse mood"], certainty: "uncertain" }),
      resolve: (tx) => {
        adjustStat(tx, "energy", -20);
        adjustStat(tx, "stress", 6);
        gainSkill(tx, "business", 40);
        gainSkill(tx, "leadership", 20);
        const jonah = person(tx.state, "jonah");
        meet(tx, jonah, "quad");
        adjustRelationship(tx, jonah, { closeness: 8, trust: 10 }, "Joined Lendle as a co-founder");
        tx.state.character.flags.backed_jonah = true;
        addStory(tx, { category: "career", title: "Joined a startup", body: "Took 10% of Lendle in exchange for running its numbers.", significance: 3, npcId: jonah.id });
        return "You shake on it in the corridor. By Sunday you've found out Lendle spends more on pizza than on servers. It's a start.";
      },
    },
    {
      key: "advise",
      label: "Advise, but don't commit",
      preview: () => ({ hours: 2, benefits: ["Business sense", "Keep the door open"], risks: [], certainty: "certain" }),
      resolve: (tx) => {
        hours(tx, 2);
        gainSkill(tx, "business", 18);
        const jonah = person(tx.state, "jonah");
        meet(tx, jonah, "quad");
        adjustRelationship(tx, jonah, { closeness: 4 }, "Gave him honest advice about Lendle");
        return "You give him two hours and three hard truths. He writes all of them down, which is more than most people do.";
      },
    },
    {
      key: "decline",
      label: "Say no",
      preview: () => ({ benefits: ["Your time stays yours"], risks: ["Jonah is a little hurt"], certainty: "certain" }),
      resolve: (tx) => {
        const jonah = person(tx.state, "jonah");
        meet(tx, jonah, "quad");
        adjustRelationship(tx, jonah, { closeness: -2 }, "Turned down his co-founder offer");
        return "\"Fair,\" says Jonah, and means about half of it.";
      },
    },
  ],
};

// ── Science & research, and healthcare ───────────────────────────────────────

const labOpening: EventDef = {
  key: "dir_research_lab",
  category: "academic",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "research", "healthcare") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "A lab needs a pair of hands",
  body: () =>
    "A handwritten note on the science building door: Prof. Brandt's lab needs a first-year volunteer, four hours a week, \"no experience necessary, punctuality essential.\" Nobody else has torn off a phone number yet.",
  npcKey: () => "brandt",
  defaultChoice: "later",
  choices: [
    {
      key: "volunteer",
      label: "Volunteer",
      preview: () => ({ hours: 4, energy: 15, benefits: ["Analysis", "Know a professor", "A path to paid lab work"], risks: ["Four hours a week"], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "analysis", 30);
        const brandt = person(tx.state, "brandt");
        meet(tx, brandt, "quad");
        adjustRelationship(tx, brandt, { closeness: 5, trust: 8 }, "Volunteered in her lab in first year");
        remember(tx, brandt, "work", `${tx.state.character.firstName} turned up to volunteer, on time.`, 2);
        tx.state.character.flags.lab_volunteer_day = tx.state.save.day;
        addStory(tx, { category: "education", title: "Started volunteering in a lab", body: "Four hours a week in Prof. Brandt's lab, mostly labelling things.", significance: 2, npcId: brandt.id });
        return "Prof. Brandt looks at her watch when you arrive, then nods. You spend four hours labelling sample tubes. On the way out she says \"Same time Thursday,\" which you think is a compliment.";
      },
    },
    {
      key: "ask",
      label: "Email to ask what the work is",
      preview: () => ({ benefits: ["Writing"], risks: ["Someone else might take it"], certainty: "uncertain" }),
      resolve: (tx) => {
        gainSkill(tx, "writing", 8);
        if (roll(tx.state) < 0.5) {
          tx.state.character.flags.lab_volunteer_day = tx.state.save.day;
          const brandt = person(tx.state, "brandt");
          meet(tx, brandt, "quad");
          return "She replies in one line: \"Data cleaning. Thursday 2pm.\" You're in.";
        }
        return "By the time she replies, a second-year has the spot. She says to try again next term.";
      },
    },
    { key: "later", label: "Maybe next term", preview: () => ({ benefits: ["More free time"], risks: [], certainty: "certain" }), resolve: () => "You walk past the note. By Friday it's gone." },
  ],
};

const labAnomaly: EventDef = {
  key: "dir_research_anomaly",
  category: "academic",
  importance: "major",
  trigger: "random",
  weight: 1.3,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "research", "healthcare") && flagDay(s, "lab_volunteer_day") !== null && s.save.day - flagDay(s, "lab_volunteer_day")! >= 14 && morning(s),
  title: () => "The numbers don't match",
  body: () =>
    "Cleaning the lab's data, you notice one batch of results is off. Not by much, but consistently. Either you've made a mistake, the equipment drifted, or there's something real here. The group meeting is on Friday.",
  npcKey: () => "brandt",
  defaultChoice: "quiet",
  choices: [
    {
      key: "flag",
      label: "Raise it at the group meeting",
      preview: (s) => ({ hours: 2, benefits: ["Analysis", "Prof. Brandt's respect"], risks: ["You might be wrong in front of everyone"], certainty: label(odds(s, "analysis", 22)) }),
      resolve: (tx) => {
        hours(tx, 2);
        const brandt = person(tx.state, "brandt");
        gainSkill(tx, "analysis", 30);
        if (roll(tx.state) < odds(tx.state, "analysis", 22)) {
          adjustRelationship(tx, brandt, { closeness: 6, trust: 12 }, "Caught a calibration drift nobody else saw");
          remember(tx, brandt, "work", `${tx.state.character.firstName} spotted the calibration drift.`, 3);
          addStory(tx, { category: "education", title: "Caught a problem in the lab's data", body: "A sensor had been drifting for a month. You noticed.", significance: 2, npcId: brandt.id });
          return "It's a sensor drifting out of calibration, a month's worth of data. Brandt is quiet for a long moment, then says \"Good. That's the job.\" Your name goes in the methods section.";
        }
        adjustStat(tx, "stress", 5);
        adjustRelationship(tx, brandt, { trust: 3 }, "Raised a concern, honestly");
        return "It was a mistake in your own spreadsheet. A postdoc points it out, gently. Brandt says she'd rather you ask than stay quiet. You believe her, eventually.";
      },
    },
    {
      key: "recheck",
      label: "Recheck everything yourself first",
      preview: () => ({ hours: 5, energy: 20, benefits: ["Analysis, a lot of it"], risks: ["A lost weekend"], certainty: "certain" }),
      resolve: (tx) => {
        hours(tx, 5);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "analysis", 45);
        return "You rerun every calculation by hand. The drift is real. By the time you bring it up, you can explain exactly where it starts. It's a very good feeling and a very bad weekend.";
      },
    },
    {
      key: "quiet",
      label: "Assume it's nothing",
      preview: () => ({ benefits: ["No awkward meeting"], risks: ["If it's real, it'll come out"], certainty: "certain" }),
      resolve: () => "You leave it. Three weeks later a postdoc finds the same drift. Nobody knows you saw it first, and you can't quite let that go.",
    },
  ],
};

const clinicVolunteer: EventDef = {
  key: "dir_health_clinic",
  category: "health",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "healthcare") && isStudent(s) && s.save.day >= 12 && morning(s) && weekday(s.save.day) <= 4,
  title: () => "A Saturday at St Aurelia's",
  body: () =>
    "St Aurelia's Hospital needs weekend volunteers on the wards: fetching water, talking to patients nobody visits, keeping out of the way. Pre-med students say it's the first time they knew for sure, one way or the other.",
  defaultChoice: "skip",
  choices: [
    {
      key: "wards",
      label: "Volunteer on the wards",
      preview: () => ({ hours: 6, energy: 25, benefits: ["Communication", "Mood", "Know whether medicine is for you"], risks: ["A long, heavy day"], certainty: "certain" }),
      resolve: (tx) => {
        hours(tx, 6);
        adjustStat(tx, "energy", -25);
        adjustStat(tx, "wellbeing", 6);
        gainSkill(tx, "communication", 30);
        addStory(tx, { category: "life", title: "Volunteered at St Aurelia's", body: "Spent a Saturday on the wards. An old man told you about the harbour in 1962.", significance: 2 });
        return "You spend most of the afternoon with a man called Mr Pell who used to captain a ferry. He tells you the harbour was cleaner in 1962. You walk home tired in a way that feels earned.";
      },
    },
    {
      key: "shadow",
      label: "Ask to shadow a doctor instead",
      preview: () => ({ hours: 5, energy: 20, benefits: ["Analysis", "See what the job really is"], risks: ["They may say no"], certainty: "uncertain" }),
      resolve: (tx) => {
        hours(tx, 5);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "analysis", 20);
        if (roll(tx.state) < 0.55) {
          adjustStat(tx, "stress", 4);
          return "A junior doctor lets you follow her for a shift. She eats lunch standing up at 4pm. You understand, suddenly, why people warn you about this.";
        }
        return "They're short-staffed and can't take observers. You spend the day restocking supplies and asking quiet questions instead.";
      },
    },
    { key: "skip", label: "Not this weekend", preview: () => ({ benefits: ["A free Saturday"], risks: [], certainty: "certain" }), resolve: () => "You sleep in. The volunteer list fills up by Friday." },
  ],
};

// ── Arts, creative and media ─────────────────────────────────────────────────

const creativeCommission: EventDef = {
  key: "dir_creative_commission",
  category: "career",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "creative", "media") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "Someone wants to pay for your work",
  body: () =>
    "The rowing club saw something you posted and wants a poster and a short video for their fundraiser. $80, due in five days. Sol, who you've seen photographing everything on the Quad, offers to shoot it with you.",
  defaultChoice: "decline",
  choices: [
    {
      key: "take",
      label: "Take the job",
      preview: (s) => ({ hours: 4, energy: 20, benefits: ["$80", "Creativity", "A portfolio piece"], risks: ["Client feedback"], certainty: label(odds(s, "creativity", 18)) }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "creativity", 35);
        earn(tx, 80_00, "work", "Poster and video for the rowing club");
        tx.state.character.flags.creative_commission_day = tx.state.save.day;
        if (roll(tx.state) < odds(tx.state, "creativity", 18)) {
          tx.state.character.flags.creative_reputation = Number(tx.state.character.flags.creative_reputation ?? 0) + 1;
          return "They love it. The video gets shared around campus and two other clubs ask who made it. You send them your rates, which you invent on the spot.";
        }
        adjustStat(tx, "stress", 5);
        return "The captain wants \"more energy\" and \"less art.\" You do three rounds of changes. The final version is worse and they're delighted. You get paid. You learn something about clients.";
      },
    },
    {
      key: "collab",
      label: "Make it with Sol",
      preview: () => ({ hours: 4, energy: 15, benefits: ["Creativity", "Get to know Sol", "Split the $80"], risks: [], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -15);
        gainSkill(tx, "creativity", 28);
        earn(tx, 40_00, "work", "Half of the rowing club job");
        const sol = person(tx.state, "sol");
        meet(tx, sol, "quad");
        adjustRelationship(tx, sol, { closeness: 8, trust: 5 }, "Made the rowing club video together");
        tx.state.character.flags.creative_commission_day = tx.state.save.day;
        return "Sol shoots at sunrise, which you'd never have thought of. The video looks like it cost ten times what they paid. You split the money and start planning the next one.";
      },
    },
    { key: "decline", label: "Turn it down", preview: () => ({ benefits: ["Your week stays calm"], risks: [], certainty: "certain" }), resolve: () => "You pass. Their poster ends up in Comic Sans, and you feel responsible." },
  ],
};

const showcase: EventDef = {
  key: "dir_creative_showcase",
  category: "academic",
  importance: "major",
  trigger: "random",
  weight: 1.3,
  once: true,
  expiresIn: 4,
  when: (s) => heading(s, "creative", "media") && flagDay(s, "creative_commission_day") !== null && s.save.day - flagDay(s, "creative_commission_day")! >= 14 && morning(s),
  title: () => "The winter showcase",
  body: () =>
    "Submissions are open for the student showcase at The Lantern. Twelve pieces get chosen, and people from the city's studios come every year. Entering costs $25 and a lot of nerve.",
  defaultChoice: "skip",
  choices: [
    {
      key: "enter",
      label: "Submit your best work",
      preview: (s) => ({ costCents: 25_00, hours: 3, benefits: ["Creativity", "A chance to be noticed"], risks: ["Rejection"], certainty: label(odds(s, "creativity", 30)) }),
      resolve: (tx) => {
        hours(tx, 3);
        spend(tx, 25_00, "education", "Showcase entry fee");
        gainSkill(tx, "creativity", 25);
        const bonus = Number(tx.state.character.flags.creative_reputation ?? 0) * 0.08;
        if (roll(tx.state) < odds(tx.state, "creativity", 30) + bonus) {
          adjustStat(tx, "wellbeing", 8);
          addStory(tx, { category: "achievement", title: "Chosen for the winter showcase", body: "One of twelve pieces picked for the student showcase at The Lantern.", significance: 3 });
          return "You're one of twelve. On the night, a woman from a design studio stands in front of your piece for a long time and asks for your email.";
        }
        adjustStat(tx, "wellbeing", -4);
        adjustStat(tx, "stress", 4);
        return "A short email: not this year. You go to the showcase anyway and look hard at the twelve that got in. Next year you'll know what they want, or you'll decide you don't care.";
      },
    },
    { key: "skip", label: "Not ready yet", preview: () => ({ benefits: ["No risk"], risks: ["No chance either"], certainty: "certain" }), resolve: () => "You go as a visitor and spend the evening thinking you could have." },
  ],
};

// ── Education & public service, and law ──────────────────────────────────────

const tutoring: EventDef = {
  key: "dir_people_tutoring",
  category: "social",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "people") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "Brookside needs tutors",
  body: () =>
    "Brookside School, the secondary school down the hill, is looking for student tutors. Two evenings a week, a small stipend, and a fourteen-year-old who is \"bright but has decided maths is a conspiracy.\"",
  defaultChoice: "no",
  choices: [
    {
      key: "tutor",
      label: "Sign up",
      preview: () => ({ hours: 3, energy: 15, benefits: ["$60 a month to start", "Communication", "Mood"], risks: ["Two evenings a week"], certainty: "likely" }),
      resolve: (tx) => {
        hours(tx, 3);
        adjustStat(tx, "energy", -15);
        adjustStat(tx, "wellbeing", 5);
        gainSkill(tx, "communication", 30);
        gainSkill(tx, "leadership", 10);
        earn(tx, 60_00, "work", "Tutoring at Brookside School");
        addStory(tx, { category: "life", title: "Started tutoring at Brookside", body: "Two evenings a week with a student who thought maths was a conspiracy.", significance: 2 });
        return "Your student, Priya, spends the first session arguing. In the second she gets a question right and pretends not to care. You care a lot.";
      },
    },
    { key: "no", label: "Not this term", preview: () => ({ benefits: ["Your evenings stay free"], risks: [], certainty: "certain" }), resolve: () => "You say you'll think about it. They find someone else." },
  ],
};

const mockTrial: EventDef = {
  key: "dir_law_mock_trial",
  category: "academic",
  importance: "minor",
  trigger: "random",
  weight: 1.4,
  once: true,
  expiresIn: 3,
  when: (s) => heading(s, "law") && isStudent(s) && s.save.day >= 6 && morning(s),
  title: () => "Mock trial tryouts",
  body: () =>
    "The mock trial team is holding tryouts. You'd get a case file tonight and argue it tomorrow in front of three seniors who, according to rumour, have made people cry.",
  defaultChoice: "skip",
  choices: [
    {
      key: "try",
      label: "Try out",
      preview: (s) => ({ hours: 4, energy: 20, benefits: ["Writing and communication", "A place on the team"], risks: ["A public flop"], certainty: label(odds(s, "communication", 22)) }),
      resolve: (tx) => {
        hours(tx, 4);
        adjustStat(tx, "energy", -20);
        gainSkill(tx, "writing", 20);
        gainSkill(tx, "communication", 25);
        if (roll(tx.state) < odds(tx.state, "communication", 22)) {
          adjustStat(tx, "wellbeing", 5);
          addStory(tx, { category: "education", title: "Made the mock trial team", body: "Argued a stolen-bicycle case in front of three seniors and won the room.", significance: 2 });
          return "Your case is a stolen bicycle. You find the hole in the timeline at 1am and open with it. One of the seniors actually smiles. You're on the team.";
        }
        adjustStat(tx, "stress", 4);
        return "You freeze on the second question and never quite recover. Afterwards one of the seniors tells you your written brief was the best of the day. Next year, then.";
      },
    },
    { key: "skip", label: "Skip it", preview: () => ({ benefits: ["A quiet evening"], risks: [], certainty: "certain" }), resolve: () => "You skip it. The team photo goes up a week later." },
  ],
};

export const DIRECTION_EVENTS: readonly EventDef[] = [techSideProject, techOutage, bizFirstClient, bizPartnership, labOpening, labAnomaly, clinicVolunteer, creativeCommission, showcase, tutoring, mockTrial];
