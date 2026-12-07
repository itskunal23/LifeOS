import type { Pronouns, Traits } from "@/game-engine/types";
import type { TimeBlock } from "@/game-engine/time";

export type DayPlan = Record<TimeBlock, string | null>;
export interface Schedule {
  weekday: DayPlan;
  weekend: DayPlan;
}

export interface ArcMilestone {
  key: string;
  earliestDay: number;
  weeklyChance: number;
  requires?: string[];
  excludes?: string[];
  /** extra weekly chance when the player is close to this NPC (closeness >= 40) */
  closeBoost?: number;
  /** extra chance if the player has set this flag on the NPC (e.g. helped) */
  flagBoost?: { flag: string; amount: number };
  set?: { occupation?: string; orgKey?: string | null; phase?: "student" | "working" | "away" };
  post?: string;
  message?: string;
  story?: string;
}

export interface DialogueBank {
  intro: string[];
  chatGood: string[];
  chatFlat: string[];
  meal: string[];
  study?: string[];
  advice: string[];
  deepGood: string[];
  deepFlat: string[];
  textReply: string[];
  inviteYes: string[];
  inviteNo: string[];
  romanceYes?: string[];
  romanceNo?: string[];
}

export interface NpcDef {
  key: string;
  firstName: string;
  lastName: string;
  pronouns: Pronouns;
  ageAtStart: number;
  traits: Traits;
  interests: string[];
  majorKey: string | null;
  occupation: string;
  orgKey: string | null;
  /** how the player knows them at the start; null = not met yet */
  startingRole: "roommate" | "neighbour" | null;
  roles: string[];
  bio: string;
  ambition: string;
  voice: string;
  romanceable: boolean;
  mentor: boolean;
  schedules: { student?: Schedule; working?: Schedule };
  initialPhase: "student" | "working";
  arc: ArcMilestone[];
  lines: DialogueBank;
}

const away: DayPlan = { morning: null, afternoon: null, evening: null };

export const NPCS: readonly NpcDef[] = [
  {
    key: "theo",
    firstName: "Theo",
    lastName: "Okafor",
    pronouns: "he",
    ageAtStart: 18,
    traits: { openness: 82, conscientiousness: 28, extraversion: 66, agreeableness: 78, resilience: 55 },
    interests: ["games", "technology", "music"],
    majorKey: "cs",
    occupation: "Computer Science student",
    orgKey: "ashgrove",
    startingRole: "roommate",
    roles: ["roommate", "classmate"],
    bio: "Grew up in a flat above his aunt's hair salon in Westbank, teaching himself to code on a laptop with a broken hinge. Has opinions about every game ever made and finishes almost none of his own.",
    ambition: "Ship a game people actually play, and stop starting new ones before he finishes the last.",
    voice: "Casual, quick, lowercase texts, enthusiastic tangents, self-deprecating.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "fenwick_hall", afternoon: "quad", evening: "fenwick_hall" },
        weekend: { morning: "fenwick_hall", afternoon: "old_town", evening: "the_lantern" },
      },
      working: {
        weekday: { morning: "old_town", afternoon: "old_town", evening: "the_lantern" },
        weekend: { morning: null, afternoon: "old_town", evening: "the_lantern" },
      },
    },
    arc: [
      { key: "game_jam", earliestDay: 33, weeklyChance: 0.2, post: "48 hours, 3 energy drinks, 1 frog who delivers mail. My first game jam entry is up. It crashes if you jump twice. Feature, not bug.", message: "ok you HAVE to play the frog game. be honest. actually don't be too honest" },
      { key: "struggling", earliestDay: 120, weeklyChance: 0.18, requires: ["game_jam"], message: "hey are you around tonight? kind of a weird week", story: "Theo admitted he was struggling with his classes." },
      { key: "ships_game", earliestDay: 480, weeklyChance: 0.06, requires: ["game_jam"], closeBoost: 0.04, flagBoost: { flag: "helped_theo", amount: 0.06 }, post: "Postfrog is out. A real game, on a real store, finished. Two years of nights. Thank you to everyone who playtested. You know who you are.", story: "Theo released Postfrog, the game he'd been building since first year." },
      { key: "kestrel_intern", earliestDay: 616, weeklyChance: 0.1, requires: ["ships_game"], set: { occupation: "Gameplay intern at Kestrel Interactive", orgKey: "kestrel" }, post: "Starting a summer internship at Kestrel Interactive. I will be fixing bugs in a game I played in high school. Life is weird." },
      { key: "kestrel_hire", earliestDay: 1442, weeklyChance: 0.25, requires: ["kestrel_intern"], set: { occupation: "Gameplay Programmer at Kestrel Interactive", orgKey: "kestrel", phase: "working" }, post: "Officially a Gameplay Programmer at Kestrel Interactive. Postfrog's sequel is not happening. Probably." },
      { key: "freelance", earliestDay: 1460, weeklyChance: 0.2, excludes: ["kestrel_intern"], set: { occupation: "Freelance game developer", orgKey: null, phase: "working" }, post: "Graduated, unemployed, building games anyway. Freelance game dev, open for contracts. (Please.)" },
    ],
    lines: {
      intro: ["Oh hey, you must be my roommate. I'm Theo. I took the bed by the window, but I'll fight you for it if that matters to you. It does not matter to me. Mostly."],
      chatGood: ["Okay so hear me out: a farming game, but you're the scarecrow. No? Fine. How's your week actually going?", "I've started three projects this week. Finished zero. Personal record, honestly.", "You know you're the only person who lets me finish a sentence about game design? Respect."],
      chatFlat: ["Sorry, I'm half here. I've got a bug that only happens on Tuesdays. It's Tuesday.", "Mm. Yeah. Totally. ...Sorry, what did you say?"],
      meal: ["I'm getting the spicy noodles again. Don't look at me like that, they're a personality.", "Did you know the Grindstone sandwich is exactly forty percent bread? I measured. For science."],
      study: ["Okay, I'll study if you study. Phones in the drawer. ...Can I keep mine face-down?", "Wait, recursion is just the function calling itself? Why did nobody say it like that?"],
      advice: ["Honestly? Do the thing that you'd be annoyed you didn't try. That's my whole philosophy. It has mixed results."],
      deepGood: ["My mum works two jobs so I could come here. Sometimes I feel like every hour I waste is hers. ...Thanks for listening. Seriously.", "I don't say it much, but I'm really glad it was you on the other side of the room."],
      deepFlat: ["Yeah, no, I'm fine. Everything's fine. Want to watch something?"],
      textReply: ["haha yes", "omw (eventually)", "ok but have you eaten today. real food", "i was literally about to text you"],
      inviteYes: ["absolutely. give me 10 min. ok 20"],
      inviteNo: ["can't, I'm deep in a build. rain check?"],
      romanceYes: ["...Oh. Okay. Yeah. I've, uh, been hoping you'd say something. I just didn't want to make the room weird."],
      romanceNo: ["Oh. Hey. I really like you. As my person-across-the-room. I don't want to mess that up. Is that okay?"],
    },
  },
  {
    key: "maren",
    firstName: "Maren",
    lastName: "Liu",
    pronouns: "she",
    ageAtStart: 18,
    traits: { openness: 58, conscientiousness: 92, extraversion: 34, agreeableness: 52, resilience: 38 },
    interests: ["science", "community"],
    majorKey: "biology",
    occupation: "Pre-med biology student",
    orgKey: "ashgrove",
    startingRole: "neighbour",
    roles: ["neighbour"],
    bio: "Daughter of two pharmacists from a coastal town. Has had a colour-coded study plan since she was eleven. Volunteers at St. Aurelia on weekends and wants to be a surgeon, or at least that's what she tells people.",
    ambition: "Get into medical school, and find out if that's actually what she wants.",
    voice: "Precise, dry, short sentences, occasionally devastatingly funny.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "penhallow_library", afternoon: "quad", evening: "penhallow_library" },
        weekend: { morning: "ridgeline_rec", afternoon: "st_aurelia", evening: "fenwick_hall" },
      },
      working: {
        weekday: { morning: "st_aurelia", afternoon: "st_aurelia", evening: null },
        weekend: { morning: "ridgeline_rec", afternoon: null, evening: "old_town" },
      },
    },
    arc: [
      { key: "lab_position", earliestDay: 56, weeklyChance: 0.15, post: "Starting as an undergraduate assistant in the Halloran cell-biology lab. I will be washing glassware. I have never been happier." },
      { key: "deans_list", earliestDay: 112, weeklyChance: 0.6, requires: ["lab_position"], post: "Dean's list. Now back to work." },
      { key: "burnout", earliestDay: 300, weeklyChance: 0.08, requires: ["deans_list"], message: "Are you free? I don't really want to be alone right now.", story: "Maren hit a wall, the first time anyone saw her plan crack." },
      { key: "mcat", earliestDay: 1050, weeklyChance: 0.15, requires: ["lab_position"], post: "Medical school admissions exam: done. Results in six weeks. I'm going to sleep for all six." },
      { key: "med_school", earliestDay: 1400, weeklyChance: 0.2, requires: ["mcat"], set: { occupation: "Medical student, Larkhaven School of Medicine", orgKey: "st_aurelia", phase: "working" }, post: "Accepted to Larkhaven School of Medicine. To the people who sat with me through the bad weeks: I owe you dinner. Several dinners.", story: "Maren got into medical school." },
    ],
    lines: {
      intro: ["You're in 4B? I'm 4C. The walls are thin, so I'll know if you're a night person. I'm Maren."],
      chatGood: ["I had a twenty-minute gap in my schedule. I'm spending it here. Consider that a compliment.", "Fun fact: the human body has enough iron to make a small nail. Not useful. Just pleasing."],
      chatFlat: ["Sorry. I have a lab report due and my brain is mostly citations right now.", "Mm. Can we do this later? I'm counting something in my head."],
      meal: ["I eat the same lunch every day so I don't have to decide. Don't judge the system. The system works.", "This is the first meal I've eaten sitting down this week. Thank you, genuinely."],
      study: ["Flashcards. Spaced repetition. No talking for 25 minutes, then five minutes of talking. Go.", "You explain it to me, I'll explain it back. If we both look confused, we start again."],
      advice: ["Make a plan, then expect it to break. The skill isn't the plan, it's what you do on Thursday when it falls apart."],
      deepGood: ["Everyone back home already calls me 'the doctor.' I don't know how to tell them I'm not sure. I haven't told anyone that.", "You don't make me feel like I have to be impressive. It's restful."],
      deepFlat: ["I'm fine. Really. It's just a busy week. They're all busy weeks."],
      textReply: ["Yes.", "On my way. Bringing the good highlighters.", "Noted.", "That's the most reasonable thing anyone's said to me today."],
      inviteYes: ["I can do one hour. Starting now."],
      inviteNo: ["Can't. Exam Friday. Ask me Saturday."],
      romanceYes: ["I've been running the probabilities on this conversation for a month. ...Yes. Obviously yes."],
      romanceNo: ["I like you a lot. I don't have room for this right now. I'm sorry. I'd rather be honest than careless."],
    },
  },
  {
    key: "jonah",
    firstName: "Jonah",
    lastName: "Petrakis",
    pronouns: "he",
    ageAtStart: 20,
    traits: { openness: 74, conscientiousness: 46, extraversion: 94, agreeableness: 55, resilience: 76 },
    interests: ["startups", "finance", "sports"],
    majorKey: "business",
    occupation: "Business student (president of the Founders' Guild)",
    orgKey: "ashgrove",
    startingRole: null,
    roles: [],
    bio: "Third-year business student who has 'launched' four companies, two of which exist. Grew up in the restaurants his family runs across Larkhaven. Knows everyone, remembers every name, sleeps very little.",
    ambition: "Build something big enough that his father stops asking when he's taking over the restaurants.",
    voice: "Energetic, persuasive, lots of 'listen', big claims, genuinely generous.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "grindstone", afternoon: "quad", evening: "foundry_nine" },
        weekend: { morning: "old_town", afternoon: "foundry_nine", evening: "the_lantern" },
      },
      working: {
        weekday: { morning: "foundry_nine", afternoon: "foundry_nine", evening: "the_lantern" },
        weekend: { morning: null, afternoon: "old_town", evening: "the_lantern" },
      },
    },
    arc: [
      { key: "lendle_launch", earliestDay: 21, weeklyChance: 0.3, post: "Lendle is LIVE. Swap textbooks with other students on campus instead of paying $180 for a book you'll open twice. 212 signups in the first day. We're just getting started." },
      { key: "lendle_pivot", earliestDay: 160, weeklyChance: 0.12, requires: ["lendle_launch"], post: "Hard lesson: students like free textbooks, they don't like meeting strangers to swap them. Lendle is pivoting to campus tutoring. Same team, sharper idea." },
      { key: "seed_round", earliestDay: 420, weeklyChance: 0.07, requires: ["lendle_pivot"], closeBoost: 0.03, flagBoost: { flag: "backed_jonah", amount: 0.05 }, post: "Lendle has raised a seed round. Six people, real salaries, a real office at Foundry Nine. To everyone who said this was a phase: it might still be! But not yet.", story: "Jonah raised money for Lendle." },
      { key: "drops_out", earliestDay: 440, weeklyChance: 0.3, requires: ["seed_round"], set: { occupation: "Co-founder & CEO, Lendle", orgKey: null, phase: "working" }, post: "Taking a leave from university to run Lendle full-time. My dad isn't speaking to me. My mum sent soup." },
      { key: "lendle_shutdown", earliestDay: 520, weeklyChance: 0.05, requires: ["lendle_pivot"], excludes: ["seed_round"], post: "Shutting down Lendle. Two years, 4,100 students tutored, zero regrets and a lot of lessons. Next thing's already in my notes app." },
    ],
    lines: {
      intro: ["Listen, you've got the look of someone who's going to build something. Jonah. I run the Founders' Guild. Wednesdays. You should come. No pressure. Some pressure."],
      chatGood: ["Listen, I've got three ideas and one of them is going to change this campus. Want to hear the best one or the weird one?", "You remember names. That's rare. That's a superpower in business, I'm serious."],
      chatFlat: ["Love that. Love it. Sorry, investor email, two seconds.", "Totally, totally. Hey, can we circle back? I'm late for a thing. I'm always late for a thing."],
      meal: ["My uncle's place makes the best lamb in Larkhaven. This isn't that. But it's on me, so it tastes better.", "Rule one of business: never eat lunch alone. Rule two: I forgot rule two."],
      advice: ["Talk to customers before you build anything. I learned that the expensive way. Twice."],
      deepGood: ["Everyone thinks I'm confident. Truth? I'm terrified of being the guy who peaked as student president of a club.", "My dad built three restaurants from nothing. I want him to look at something I built the same way."],
      deepFlat: ["Ha, deep stuff. Let's get a drink first, yeah? Then deep stuff."],
      textReply: ["LET'S GO", "100%. calling you later", "this is why I like you", "ok but what's the business model"],
      inviteYes: ["I'm there. Bringing two people you need to meet."],
      inviteNo: ["Brutal week, pitch on Thursday. Next week, I promise."],
      romanceYes: ["Okay, I'm usually the one with the pitch. That was better than mine. Yes."],
      romanceNo: ["I'm flattered, honestly. But I'm married to a startup right now and she's very demanding. Friends?"],
    },
  },
  {
    key: "sol",
    firstName: "Sol",
    lastName: "Reyes",
    pronouns: "they",
    ageAtStart: 19,
    traits: { openness: 92, conscientiousness: 48, extraversion: 24, agreeableness: 70, resilience: 60 },
    interests: ["music", "film", "writing"],
    majorKey: "media",
    occupation: "Media & Design student",
    orgKey: "ashgrove",
    startingRole: null,
    roles: [],
    bio: "Moved to Larkhaven from somewhere inland after a gap year working on a ferry. Shoots film photography, plays bass in two bands that may or may not be the same band, and writes the Clarion's anonymous arts column.",
    ambition: "Make work that feels true, and find a way to be paid for it without hating it.",
    voice: "Quiet, observant, sparse words, unexpected images.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "quad", afternoon: "grindstone", evening: "the_lantern" },
        weekend: { morning: "old_town", afternoon: "old_town", evening: "the_lantern" },
      },
      working: {
        weekday: { morning: null, afternoon: "old_town", evening: "the_lantern" },
        weekend: { morning: "old_town", afternoon: "old_town", evening: "the_lantern" },
      },
    },
    arc: [
      { key: "first_gig", earliestDay: 46, weeklyChance: 0.2, post: "Played The Lantern last night. Eleven people came. Nine of them stayed. Good ratio." },
      { key: "gallery_show", earliestDay: 290, weeklyChance: 0.08, requires: ["first_gig"], post: "'Low Tide': twenty photographs of the ferry crews. Showing at the Old Town print shop for two weeks. Come quietly.", story: "Sol held their first photography show." },
      { key: "clarion_editor", earliestDay: 364, weeklyChance: 0.3, post: "Elected arts editor of the Clarion. The column is no longer anonymous. Sorry to everyone I reviewed." },
      { key: "touring", earliestDay: 1000, weeklyChance: 0.06, requires: ["first_gig"], post: "The band is going on a small tour. Nine cities, one van, no heating. Back in October." },
      { key: "studio_job", earliestDay: 1450, weeklyChance: 0.2, set: { occupation: "Junior photographer, Harbourline Studio", orgKey: null, phase: "working" }, post: "Started at Harbourline Studio. Portraits mostly. Getting paid to look at people closely." },
    ],
    lines: {
      intro: ["Hey. Sorry, you were in my shot. It's fine. It might be better. I'm Sol."],
      chatGood: ["The light on the Quad around four is the only reason I go to afternoon lectures.", "I like talking to you. You don't fill the quiet bits."],
      chatFlat: ["...Sorry. I was somewhere else.", "Mm."],
      meal: ["I always order whatever the person before me ordered. It's a small experiment in trust.", "The coffee here is bad in a way I've grown fond of."],
      study: ["I'll work on my photo edits. You do yours. Silence is a kind of company."],
      advice: ["Do it badly first. Then do it again. Most people stop after the first time."],
      deepGood: ["I left home because nobody there thought making things was a real job. Some days I think they were right. Not today, though.", "I don't show people the unfinished stuff. ...Do you want to see some?"],
      deepFlat: ["I don't really talk about that. Maybe another time."],
      textReply: ["yes", "the light is good right now, come outside", "ok", "thinking about what you said"],
      inviteYes: ["sure. I'll bring my camera, if that's okay."],
      inviteNo: ["not tonight. I need to be alone a bit. nothing you did."],
      romanceYes: ["Oh. I hoped. I didn't want to hope out loud. ...Yes."],
      romanceNo: ["You matter to me. Just not like that. I'm sorry. I'd rather be clear."],
    },
  },
  {
    key: "ada",
    firstName: "Ada",
    lastName: "Lindqvist",
    pronouns: "she",
    ageAtStart: 18,
    traits: { openness: 70, conscientiousness: 84, extraversion: 30, agreeableness: 44, resilience: 72 },
    interests: ["technology", "science", "games"],
    majorKey: "cs",
    occupation: "Computer Science student",
    orgKey: "ashgrove",
    startingRole: null,
    roles: [],
    bio: "Built her first robot from a vacuum cleaner at twelve. Arrived on a full engineering scholarship and already knows half the CS syllabus. Not unfriendly, just economical with words.",
    ambition: "Win the regional robotics league, then do research that matters.",
    voice: "Direct, technical, no small talk, sudden warmth when she trusts you.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "quad", afternoon: "penhallow_library", evening: "penhallow_library" },
        weekend: { morning: "penhallow_library", afternoon: "penhallow_library", evening: "fenwick_hall" },
      },
      working: {
        weekday: { morning: "lumen_office", afternoon: "lumen_office", evening: null },
        weekend: { morning: null, afternoon: "penhallow_library", evening: null },
      },
    },
    arc: [
      { key: "robotics_win", earliestDay: 190, weeklyChance: 0.3, post: "Our Robotics & Code team placed first at the regional league. Our robot's name is Gerald. Gerald did well." },
      { key: "lumen_intern", earliestDay: 252, weeklyChance: 0.5, set: { occupation: "Software Engineering Intern at Lumen Systems", orgKey: "lumen" }, post: "Summer internship at Lumen Systems, infrastructure team. First pull request merged on day two." },
      { key: "research_paper", earliestDay: 700, weeklyChance: 0.06, requires: ["robotics_win"], post: "First paper accepted: path planning for warehouse robots, with Prof. Brandt. Gerald is not a co-author. He has been informed." },
      { key: "lumen_hire", earliestDay: 1442, weeklyChance: 0.3, requires: ["lumen_intern"], set: { occupation: "Software Engineer at Lumen Systems", orgKey: "lumen", phase: "working" }, post: "Joining Lumen Systems full-time on the robotics platform team." },
    ],
    lines: {
      intro: ["You're sitting at the robotics table. That's fine. Ada. Do you code?"],
      chatGood: ["I rewrote our motor controller last night. It's 40% faster. Nobody else cares. You can care, if you want.", "You ask good questions. Most people ask easy ones."],
      chatFlat: ["I'm in the middle of something.", "Can we talk later? I'm debugging."],
      meal: ["I eat at the library desk usually. This is... nicer. Don't tell anyone.", "Optimal lunch: high protein, no queue. This place fails on one of those."],
      study: ["Show me where you're stuck. Not the answer. Where it stopped making sense.", "Draw it. Everything is easier drawn. Boxes and arrows."],
      advice: ["Don't optimise what you haven't measured. Applies to code. Applies to most things."],
      deepGood: ["People assume I'm confident. I'm just prepared. It's different. Preparation is what I do instead of being brave.", "I don't have many people I'd call friends. You're on the list. It's a short list."],
      deepFlat: ["I don't see why that matters."],
      textReply: ["ok", "yes. 7pm. library 3rd floor", "that's correct", "send me the error message"],
      inviteYes: ["Fine. One hour. Then I have to go back to Gerald."],
      inviteNo: ["Can't. Competition prep."],
      romanceYes: ["I've thought about this more than I've thought about my thesis. Which is a lot. Yes."],
      romanceNo: ["I don't feel that way. I'm sorry. I'd like to keep working with you."],
    },
  },
  {
    key: "kofi",
    firstName: "Kofi",
    lastName: "Mensah",
    pronouns: "he",
    ageAtStart: 19,
    traits: { openness: 50, conscientiousness: 86, extraversion: 62, agreeableness: 74, resilience: 84 },
    interests: ["sports", "finance", "startups"],
    majorKey: "business",
    occupation: "Business student (rowing club)",
    orgKey: "ashgrove",
    startingRole: null,
    roles: [],
    bio: "Second-year business student from a big family in the harbour district. Up at five for the water, asleep by ten, somehow still at every party. Wants to work in strategy and coach youth rowing on the side.",
    ambition: "Captain the boat that wins nationals, and land at Harrow & Vale.",
    voice: "Warm, steady, coach-like encouragement, rowing metaphors.",
    romanceable: true,
    mentor: false,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "ridgeline_rec", afternoon: "quad", evening: "ridgeline_rec" },
        weekend: { morning: "ridgeline_rec", afternoon: "old_town", evening: "cormorant_arena" },
      },
      working: {
        weekday: { morning: "harrow_vale_office", afternoon: "harrow_vale_office", evening: "ridgeline_rec" },
        weekend: { morning: "ridgeline_rec", afternoon: "old_town", evening: "cormorant_arena" },
      },
    },
    arc: [
      { key: "first_race", earliestDay: 70, weeklyChance: 0.3, post: "First race of the season. We came third. Coach says we 'rowed like a committee'. Back on the water at 6." },
      { key: "captain", earliestDay: 364, weeklyChance: 0.4, requires: ["first_race"], post: "Honoured to be elected captain of the rowing club. Novices: the boathouse doors open at 5:45. Bring a jumper." },
      { key: "harrow_intern", earliestDay: 616, weeklyChance: 0.35, set: { occupation: "Summer Analyst at Harrow & Vale", orgKey: "harrow_vale" }, post: "Summer analyst at Harrow & Vale. Bought my first suit. It fits. Mostly." },
      { key: "nationals", earliestDay: 900, weeklyChance: 0.08, requires: ["captain"], post: "We won nationals. Four years of 5am alarms. I can't stop smiling.", story: "Kofi's crew won nationals." },
      { key: "harrow_hire", earliestDay: 1100, weeklyChance: 0.3, requires: ["harrow_intern"], set: { occupation: "Business Analyst at Harrow & Vale", orgKey: "harrow_vale", phase: "working" }, post: "Signed with Harrow & Vale as a Business Analyst. Still coaching the juniors on Saturdays." },
    ],
    lines: {
      intro: ["New face! I'm Kofi. You look like you could pull an oar. That's the highest compliment I've got, by the way."],
      chatGood: ["Long season, short strokes. That's what Coach says. I think it means pace yourself. How are you pacing?", "You showed up. That's half of everything, you know?"],
      chatFlat: ["Sorry, I'm cooked, erg test this morning. Talk tomorrow?", "Yeah, yeah. Let me grab you later, I'm running late."],
      meal: ["I eat like three lunches a day. This is lunch two. Don't worry about it.", "My mum would be horrified by this sandwich. Don't tell her."],
      study: ["Twenty-minute pieces with a two-minute rest. Same as on the erg. Go."],
      advice: ["Stay in the boat. Everyone wants to quit in the middle of the race. That's exactly when you don't."],
      deepGood: ["My older brother was the rower. Got hurt in his second year. I'm kind of rowing his race, you know? I've never said that to anyone.", "I trust you. I don't say that lightly."],
      deepFlat: ["Ah, it's all good. Let's go for a run instead. I think better moving."],
      textReply: ["Let's go!!", "Proud of you", "On it", "Water's flat tomorrow, you in?"],
      inviteYes: ["Count me in. I'll bring snacks."],
      inviteNo: ["Race weekend, can't. Cheer for us?"],
      romanceYes: ["Ha, okay. I was going to ask you after regatta season. Guess I'm ahead of schedule. Yes."],
      romanceNo: ["You're one of my favourite people. I just don't feel it that way. We good?"],
    },
  },
  {
    key: "nadia",
    firstName: "Nadia",
    lastName: "Haddad",
    pronouns: "she",
    ageAtStart: 21,
    traits: { openness: 66, conscientiousness: 76, extraversion: 58, agreeableness: 90, resilience: 70 },
    interests: ["community", "writing"],
    majorKey: "psychology",
    occupation: "Psychology student (resident advisor at Wexler Hall)",
    orgKey: "ashgrove",
    startingRole: null,
    roles: ["resident_advisor"],
    bio: "Fourth-year psychology student and your floor's resident advisor. Runs the Brookside tutoring programme. Has seen every first-year crisis twice and still makes time for each one.",
    ambition: "Become a school counsellor, the person she needed at fourteen.",
    voice: "Kind, calm, asks good questions, gently direct.",
    romanceable: false,
    mentor: true,
    initialPhase: "student",
    schedules: {
      student: {
        weekday: { morning: "fenwick_hall", afternoon: "quad", evening: "fenwick_hall" },
        weekend: { morning: "grindstone", afternoon: "old_town", evening: "fenwick_hall" },
      },
      working: {
        weekday: { morning: "brookside_school", afternoon: "brookside_school", evening: null },
        weekend: { morning: "grindstone", afternoon: "old_town", evening: null },
      },
    },
    arc: [
      { key: "thesis", earliestDay: 150, weeklyChance: 0.3, post: "Submitted my thesis on belonging in first-year students. Thank you to the 214 of you who filled in my survey. Yes, the snacks were a bribe." },
      { key: "graduates", earliestDay: 228, weeklyChance: 0.9, set: { occupation: "Trainee school counsellor, Brookside Middle School", orgKey: null, phase: "working" }, post: "Graduated! Starting as a trainee counsellor at Brookside in the autumn. To Wexler Hall: you were a lot, and I'll miss every one of you." },
    ],
    lines: {
      intro: ["Hi! I'm Nadia, your RA. If anything goes wrong (roommate stuff, homesick stuff, broken-radiator stuff), my door's the one with the plant."],
      chatGood: ["How are you actually doing? Not the polite answer.", "You're settling in well. I can tell. You've stopped looking at the map."],
      chatFlat: ["Sorry, I've got a fire-drill report to file. Can I find you later?"],
      meal: ["Tip from a fourth-year: the Grindstone soup on Wednesdays is the best thing on campus. Don't tell first-years. Oh, wait."],
      advice: ["You don't have to decide your whole life this term. Decide this week. Then the next one.", "Ask for help a day earlier than you think you need to. That's most of the secret."],
      deepGood: ["I didn't have anyone like an RA at your age. That's half the reason I do this. Thank you for trusting me with that."],
      deepFlat: ["That's a lot to carry. You don't have to tell me all of it today."],
      textReply: ["Of course! Come by anytime.", "Proud of you 💛", "Let's talk tomorrow, okay?", "Drink some water. That's an RA order."],
      inviteYes: ["Love that. I'll be there."],
      inviteNo: ["I'm on duty tonight, but thank you for asking."],
    },
  },
  {
    key: "brandt",
    firstName: "Ilse",
    lastName: "Brandt",
    pronouns: "she",
    ageAtStart: 52,
    traits: { openness: 78, conscientiousness: 80, extraversion: 40, agreeableness: 50, resilience: 74 },
    interests: ["technology", "science"],
    majorKey: null,
    occupation: "Professor of Computer Science",
    orgKey: "ashgrove",
    startingRole: null,
    roles: ["faculty"],
    bio: "Robotics researcher who spent a decade in industry before coming back to teach. Famous for one-line feedback that ruins your week and then improves your life.",
    ambition: "Win the city-port automation grant and build a lab that outlives her.",
    voice: "Clipped, exacting, dry humour, rare praise that means a lot.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "quad", afternoon: "penhallow_library", evening: null },
        weekend: away,
      },
    },
    arc: [
      { key: "port_grant", earliestDay: 300, weeklyChance: 0.08, post: "Our lab has been awarded the Larkhaven Port Automation grant. Hiring two undergraduate research assistants. Bring evidence of curiosity." },
    ],
    lines: {
      intro: ["You were in my lecture. Third row. You asked about the edge case. Good. Keep doing that."],
      chatGood: ["Your last problem set was competent. That's not an insult. Competent is rare.", "Most students want the answer. You wanted the reason. Interesting."],
      chatFlat: ["Office hours are Thursday. Bring a specific question."],
      meal: ["I don't usually eat with students. This is an exception. Don't make it a precedent."],
      advice: ["Read the error message. Then read it again. Most of engineering is reading carefully.", "Find the people who are better than you and sit near them. That's the whole career advice."],
      deepGood: ["I nearly quit my doctorate twice. Nobody tells you that. You find out who you are in the middle years, not the ends."],
      deepFlat: ["That's not something I can help you with. Try student services."],
      textReply: ["Noted.", "Thursday, 3pm.", "Send the draft."],
      inviteYes: ["Fifteen minutes."],
      inviteNo: ["Not this week."],
    },
  },
  {
    key: "grace",
    firstName: "Grace",
    lastName: "Whitfield",
    pronouns: "she",
    ageAtStart: 38,
    traits: { openness: 62, conscientiousness: 78, extraversion: 72, agreeableness: 80, resilience: 66 },
    interests: ["community", "finance"],
    majorKey: null,
    occupation: "Careers adviser, University Career Centre",
    orgKey: "ashgrove",
    startingRole: null,
    roles: ["staff"],
    bio: "Spent ten years in recruiting before moving to the Career Centre. Has read eight thousand CVs and can tell in six seconds whether yours is going to work.",
    ambition: "Get every student she meets one interview they wouldn't have got alone.",
    voice: "Practical, encouraging, specific, a little sardonic about recruiters.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "quad", afternoon: "quad", evening: null },
        weekend: away,
      },
    },
    arc: [],
    lines: {
      intro: ["Hello! Grace, Career Centre. Don't panic, nobody expects a plan in first year. But let's make sure you have options."],
      chatGood: ["One project you can talk about for five minutes beats ten bullet points. Remember that.", "Recruiters are people too. Tired people. Make their job easy."],
      chatFlat: ["I've got a queue of third-years outside, can we book something instead?"],
      meal: ["I'm going to talk about your CV the entire time. You knew that, right?"],
      advice: ["Apply before you feel ready. Nobody feels ready. The ones who apply anyway get the jobs.", "Your network isn't who you know. It's who would answer your message."],
      deepGood: ["I didn't get a single internship at your age. I turned out fine. Better than fine. The path isn't a straight line."],
      deepFlat: ["That sounds tough. Have you talked to wellbeing services?"],
      textReply: ["Great question. Come by Tuesday.", "Send me your CV, I'll take a look.", "That's a strong option."],
      inviteYes: ["Sure, I've got half an hour."],
      inviteNo: ["Fully booked this week, sorry!"],
    },
  },
  {
    key: "luca",
    firstName: "Luca",
    lastName: "Romano",
    pronouns: "he",
    ageAtStart: 34,
    traits: { openness: 60, conscientiousness: 70, extraversion: 80, agreeableness: 84, resilience: 68 },
    interests: ["music", "community"],
    majorKey: null,
    occupation: "Manager, The Grindstone",
    orgKey: "grindstone",
    startingRole: null,
    roles: ["staff"],
    bio: "Ran a restaurant in the city until it closed, then took over the campus café and turned it into the only place anyone wants to be. Remembers every regular's order and most of their problems.",
    ambition: "Open a second Grindstone in Old Town without losing what makes the first one good.",
    voice: "Warm, teasing, food metaphors, big-brother energy.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "grindstone", afternoon: "grindstone", evening: null },
        weekend: { morning: "grindstone", afternoon: null, evening: null },
      },
    },
    arc: [
      { key: "second_location", earliestDay: 600, weeklyChance: 0.06, post: "The Grindstone is coming to Old Town. Same soup. Bigger windows. Opening in the spring." },
    ],
    lines: {
      intro: ["New face! What can I get you? First coffee's on me. After that you're family and family pays."],
      chatGood: ["You look like a flat white kind of person today. Am I right? I'm always right.", "The secret to a good café is the same as a good life: nobody waits too long."],
      chatFlat: ["Rush hour, my friend! Talk later!"],
      meal: ["Sit. Eat. Nobody does homework at my counter during lunch."],
      advice: ["Work hard, but leave before you start hating it. I stayed too long at my old place. Learned that one the hard way."],
      deepGood: ["When my restaurant closed I thought my life closed with it. It didn't. That's all I'll say. It doesn't."],
      deepFlat: ["Eh, life. You know. Want a pastry?"],
      textReply: ["👍", "Can you cover Saturday? I'll owe you one", "Ha!"],
      inviteYes: ["After close, sure."],
      inviteNo: ["Can't leave the café, you know that!"],
    },
  },
  {
    key: "hana",
    firstName: "Hana",
    lastName: "Sato",
    pronouns: "she",
    ageAtStart: 36,
    traits: { openness: 68, conscientiousness: 82, extraversion: 52, agreeableness: 66, resilience: 78 },
    interests: ["technology"],
    majorKey: null,
    occupation: "Engineering Manager, Lumen Systems",
    orgKey: "lumen",
    startingRole: null,
    roles: [],
    bio: "Studied in Larkhaven, joined Lumen as an intern fourteen years ago and now runs the platform engineering group. Known for protecting her team's time and asking 'what would make this boring?'",
    ambition: "Turn her group into the place where Lumen's best engineers grow up.",
    voice: "Calm, structured, asks questions, gives credit publicly.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "lumen_office", afternoon: "lumen_office", evening: null },
        weekend: away,
      },
    },
    arc: [
      { key: "director", earliestDay: 800, weeklyChance: 0.05, post: "Excited to share I'm now Director of Platform Engineering at Lumen. Grateful to the team who made 'boring' infrastructure the best compliment we get." },
    ],
    lines: {
      intro: ["Hi, Hana here. I lead platform engineering here. Glad to have you. Let's find you something real to work on."],
      chatGood: ["Good work this week. I mentioned it to the team. Credit where it's due.", "What's one thing slowing you down? Let's make it boring."],
      chatFlat: ["Let's pick this up in our one-on-one."],
      meal: ["Cafeteria's on the house for interns. Don't tell finance."],
      advice: ["Write down what you did each week. When review season comes, you'll thank yourself.", "Make your manager's job easy and they'll fight for you. That includes me."],
      deepGood: ["I nearly left engineering in my second year. Wrong team, wrong manager. The work wasn't the problem. Remember that."],
      deepFlat: ["That's worth a proper conversation. Let's book time."],
      textReply: ["Thanks, noted.", "Let's discuss Thursday.", "Nice work."],
      inviteYes: ["Happy to. Coffee at 3?"],
      inviteNo: ["Tough week. Next one?"],
    },
  },
  {
    key: "vivian",
    firstName: "Vivian",
    lastName: "Okoro",
    pronouns: "she",
    ageAtStart: 41,
    traits: { openness: 64, conscientiousness: 90, extraversion: 70, agreeableness: 42, resilience: 86 },
    interests: ["finance", "startups"],
    majorKey: null,
    occupation: "Engagement Manager, Harrow & Vale",
    orgKey: "harrow_vale",
    startingRole: null,
    roles: [],
    bio: "Ran logistics for a shipping company before switching to consulting. Exacting, fast, and fiercely loyal to anyone who does the work properly.",
    ambition: "Make partner, and be the first one who still leaves at six on Fridays.",
    voice: "Crisp, impatient with waffle, sharp praise, frameworks.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "harrow_vale_office", afternoon: "harrow_vale_office", evening: "harrow_vale_office" },
        weekend: away,
      },
    },
    arc: [
      { key: "partner", earliestDay: 760, weeklyChance: 0.05, post: "Delighted to be named Partner at Harrow & Vale. Fourteen years, eleven clients and one rule: answer first, then explain." },
    ],
    lines: {
      intro: ["Vivian. I run engagements. Answer first, then the reasoning. We'll get along."],
      chatGood: ["That model was clean. Clean is underrated.", "You're quick. Now be quick and right."],
      chatFlat: ["Bullet points, please. I've got a client in ten."],
      meal: ["Twenty minutes. Tell me what you'd change about our last deck."],
      advice: ["Clients don't buy analysis. They buy confidence. Analysis is how you earn it."],
      deepGood: ["Nobody handed me anything. I don't hand people things either, but I do open doors for people who earn it."],
      deepFlat: ["Let's keep it professional."],
      textReply: ["Received.", "Good.", "Call me at 8."],
      inviteYes: ["Fine. Short one."],
      inviteNo: ["Client week."],
    },
  },
  {
    key: "desmond",
    firstName: "Desmond",
    lastName: "Clarke",
    pronouns: "he",
    ageAtStart: 29,
    traits: { openness: 88, conscientiousness: 58, extraversion: 68, agreeableness: 72, resilience: 64 },
    interests: ["startups", "science", "community"],
    majorKey: null,
    occupation: "Founder & CEO, Fernbank Labs",
    orgKey: "fernbank",
    startingRole: null,
    roles: [],
    bio: "Grew up on a dairy farm, studied engineering in Larkhaven, quit a comfortable job to build Fernbank Labs. Pays himself less than his employees and talks about soil sensors at parties.",
    ambition: "Get Fernbank onto ten thousand farms, and keep the company kind while it grows.",
    voice: "Earnest, curious, rambling, farm metaphors, genuinely asks your opinion.",
    romanceable: false,
    mentor: true,
    initialPhase: "working",
    schedules: {
      working: {
        weekday: { morning: "foundry_nine", afternoon: "foundry_nine", evening: "foundry_nine" },
        weekend: { morning: null, afternoon: "foundry_nine", evening: null },
      },
    },
    arc: [
      { key: "series_a", earliestDay: 500, weeklyChance: 0.06, post: "Fernbank Labs has raised our Series A. We're hiring engineers, growth, and anyone who's ever been ankle-deep in a field at 5am and wanted better tools." },
    ],
    lines: {
      intro: ["Hey! Desmond. I run Fernbank, we're the table with the soil samples. Ask me anything. Seriously, I love questions."],
      chatGood: ["You know what farmers taught me? The weather doesn't care about your roadmap. Neither do customers.", "What would you build, if you could build anything? I ask everyone. The answers are the best part of my job."],
      chatFlat: ["Ah, investor update due at five. Swing by later?"],
      meal: ["I'm buying. Rule of the house: founders buy lunch for anyone who'll give honest feedback."],
      advice: ["Start smaller than feels respectable. A farm, not a market. One customer who loves you beats a thousand who shrug."],
      deepGood: ["My dad thinks I left the farm. I think I'm trying to save it. We're both a bit right."],
      deepFlat: ["Ha, big question. Ask me again after the board meeting."],
      textReply: ["Love it!", "Come by Foundry, I'll show you the prototype", "Yes yes yes"],
      inviteYes: ["Absolutely. I'll bring the demo."],
      inviteNo: ["Out at a farm in the valley this week!"],
    },
  },
];

export const NPC_BY_KEY = Object.fromEntries(NPCS.map((n) => [n.key, n])) as Record<string, NpcDef>;
