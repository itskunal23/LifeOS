import { activeEnrollments, adjustStat, hasMet, isStudent, relationshipFor, skillLevel, type Tx } from "./state";
import { canAfford, spend } from "./finance";
import { lineFor } from "./narrative";
import { npcDef, npcLocation, npcPhase } from "./npcs";
import { adjustRelationship, compatibility, meet, remember, sharedInterests } from "./relationships";
import { chance, roll } from "./rng";
import { study } from "./education";
import { gainSkill } from "./skills";
import { addStory, award } from "./story";
import type { GameState, Npc, SkillKey } from "./types";
import type { Certainty } from "./activities";

export type InteractionKey = "introduce" | "chat" | "coffee" | "study_together" | "advice" | "deep_talk" | "ask_out" | "date" | "apologise";
export type MessageIntent = "check_in" | "invite" | "congratulate";

export interface InteractionOption {
  key: InteractionKey;
  label: string;
  description: string;
  hours: number;
  energy: number;
  costCents: number;
  certainty: Certainty;
  blocked: string | null;
  benefits: string[];
  risks: string[];
}

const MENTOR_SKILL: Record<string, SkillKey> = {
  brandt: "programming",
  grace: "communication",
  luca: "business",
  hana: "programming",
  vivian: "analysis",
  desmond: "business",
  nadia: "communication",
};

function successChance(s: GameState, npc: Npc, base: number): number {
  const rel = relationshipFor(s, npc.id);
  const comm = skillLevel(s, "communication");
  const p = base + compatibility(s, npc) * 0.25 + (rel?.closeness ?? 0) / 300 + comm / 500 + (s.character.wellbeing - 50) / 400;
  return Math.max(0.1, Math.min(0.95, p));
}

function label(p: number): Certainty {
  return p >= 0.75 ? "likely" : p >= 0.45 ? "uncertain" : "long shot";
}

export function isPresent(s: GameState, npc: Npc): boolean {
  return npcLocation(npc, s.save.day, s.save.hour) === s.character.locationKey;
}

export function interactionOptions(s: GameState, npc: Npc): InteractionOption[] {
  const rel = relationshipFor(s, npc.id);
  const def = npcDef(npc);
  const metAlready = hasMet(s, npc.id);
  const opts: InteractionOption[] = [];
  const time = (h: number, e: number) => (s.save.hour + h > 24 ? "Not enough time left today." : s.character.energy < e ? "You're too tired." : null);

  if (!metAlready) {
    opts.push({ key: "introduce", label: "Introduce yourself", description: `Say hello to ${npc.firstName}.`, hours: 0.25, energy: 2, costCents: 0, certainty: "certain", blocked: time(0.25, 2), benefits: ["A new connection"], risks: [], });
    return opts;
  }
  const closeness = rel?.closeness ?? 0;
  const strained = rel?.status === "strained";
  if (strained) {
    const p = successChance(s, npc, 0.45);
    opts.push({ key: "apologise", label: "Apologise", description: "Own your part in it.", hours: 0.75, energy: 6, costCents: 0, certainty: label(p), blocked: time(0.75, 6), benefits: ["Repair the relationship"], risks: ["They may not be ready"] });
  }
  opts.push({ key: "chat", label: "Chat", description: "Catch up for a bit.", hours: 0.5, energy: 4, costCents: 0, certainty: label(successChance(s, npc, 0.6)), blocked: strained ? "Things are tense. Try apologising first." : time(0.5, 4), benefits: ["Closeness"], risks: [] });
  opts.push({ key: "coffee", label: "Grab a coffee together", description: "Your treat.", hours: 1, energy: 4, costCents: 9_00, certainty: label(successChance(s, npc, 0.7)), blocked: strained ? "Things are tense." : time(1, 4) ?? (canAfford({ state: s }, 9_00, true) ? null : "You can't afford it."), benefits: ["Closeness", "Trust", "Energy"], risks: [] });
  if (isStudent(s) && npcPhase(npc) === "student" && ["penhallow_library", "fenwick_hall"].includes(s.character.locationKey) && activeEnrollments(s).length) {
    opts.push({ key: "study_together", label: "Study together", description: "Divide and conquer the coursework.", hours: 2, energy: 12, costCents: 0, certainty: "likely", blocked: strained ? "Things are tense." : time(2, 12), benefits: ["Coursework progress", "Closeness"], risks: [] });
  }
  if (def?.mentor || closeness >= 25) {
    opts.push({ key: "advice", label: "Ask for advice", description: def?.mentor ? `${npc.firstName} has been where you're going.` : "Get an honest outside view.", hours: 0.75, energy: 4, costCents: 0, certainty: "likely", blocked: time(0.75, 4), benefits: ["Trust", MENTOR_SKILL[npc.npcKey] ? `${MENTOR_SKILL[npc.npcKey]![0]!.toUpperCase()}${MENTOR_SKILL[npc.npcKey]!.slice(1)}` : "Perspective"], risks: [] });
  }
  if (closeness >= 30 && !strained) {
    const p = successChance(s, npc, 0.4) + ((rel?.trust ?? 0) - 40) / 200;
    opts.push({ key: "deep_talk", label: "Have a real conversation", description: "About the things you don't usually say.", hours: 1.5, energy: 10, costCents: 0, certainty: label(p), blocked: time(1.5, 10), benefits: ["A deeper bond", "Trust"], risks: ["They might not open up"] });
  }
  const dating = rel?.status === "dating" || rel?.status === "partner";
  const otherPartner = s.relationships.some((r) => r.npcId !== npc.id && (r.status === "dating" || r.status === "partner"));
  if (def?.romanceable && !dating && closeness >= 40 && !strained) {
    const cooldown = Number(rel?.flags.turnedDownDay ?? -999);
    const p = romanceChance(s, npc);
    opts.push({
      key: "ask_out",
      label: "Ask them out",
      description: "Say the thing.",
      hours: 0.5,
      energy: 6,
      costCents: 0,
      certainty: label(p),
      blocked: otherPartner ? "You're already seeing someone." : s.save.day - cooldown < 90 ? "Give it time. It hasn't been long since you asked." : time(0.5, 6),
      benefits: ["Something new"], risks: ["It could change the friendship"],
    });
  }
  if (dating) {
    opts.push({ key: "date", label: "Go on a date", description: "Dinner somewhere nice in Old Town.", hours: 3, energy: 10, costCents: 45_00, certainty: "likely", blocked: time(3, 10) ?? (canAfford({ state: s }, 45_00, true) ? null : "You can't afford it right now."), benefits: ["Romance", "Closeness"], risks: [] });
  }
  return opts;
}

function romanceChance(s: GameState, npc: Npc): number {
  const rel = relationshipFor(s, npc.id);
  return Math.max(0.05, Math.min(0.9, 0.15 + compatibility(s, npc) * 0.35 + ((rel?.closeness ?? 0) - 40) / 80 + (rel?.romance ?? 0) / 120));
}

export function interact(tx: Tx, npc: Npc, key: InteractionKey): { text: string; line: string | null } {
  const s = tx.state;
  const def = npcDef(npc);
  const name = npc.firstName;
  switch (key) {
    case "introduce": {
      meet(tx, npc, s.character.locationKey);
      const shared = sharedInterests(s, npc);
      if (shared.length) adjustRelationship(tx, npc, { closeness: 3 }, `Bonded over ${shared[0]}`);
      return { text: shared.length ? `You find out you're both into ${shared[0]}. Easy start.` : `You swap names. ${name} seems ${npc.traits.extraversion > 60 ? "easy to talk to" : "a little reserved"}.`, line: lineFor(s, npc, "intro") };
    }
    case "chat": {
      const ok = roll(s) < successChance(s, npc, 0.6);
      gainSkill(tx, "communication", 2);
      if (ok) {
        adjustRelationship(tx, npc, { closeness: 4 + compatibility(s, npc) * 2, trust: 1 }, "A good chat");
        adjustStat(tx, "wellbeing", 2);
        return { text: `A good conversation with ${name}.`, line: lineFor(s, npc, "chatGood") };
      }
      adjustRelationship(tx, npc, { closeness: 1 }, "A distracted chat");
      return { text: `${name} is distracted today. It's fine. Not every conversation lands.`, line: lineFor(s, npc, "chatFlat") };
    }
    case "coffee": {
      spend(tx, 9_00, "social", `Coffee with ${name}`);
      adjustStat(tx, "energy", 6);
      const ok = roll(s) < successChance(s, npc, 0.7);
      adjustRelationship(tx, npc, { closeness: ok ? 7 + compatibility(s, npc) * 3 : 3, trust: ok ? 3 : 1 }, `Coffee together`);
      if (ok && chance(s, 0.3)) remember(tx, npc, "shared", `Coffee with ${s.character.firstName} that ran long.`, 2);
      return { text: ok ? `Coffee with ${name} turns into an hour.` : `A quick coffee with ${name}; they had to dash.`, line: lineFor(s, npc, "meal") };
    }
    case "study_together": {
      const target = [...activeEnrollments(s)].sort((a, b) => a.assignmentProgress - b.assignmentProgress)[0]!;
      study(tx, target, 1.05);
      adjustRelationship(tx, npc, { closeness: 5, trust: 2 }, "Studied together");
      return { text: `Two hours of work with ${name}. Explaining things to each other helps.`, line: lineFor(s, npc, "study") };
    }
    case "advice": {
      const skill = MENTOR_SKILL[npc.npcKey];
      if (skill) gainSkill(tx, skill, 14);
      adjustRelationship(tx, npc, { closeness: 3, trust: 4 }, "Asked for advice");
      if (def?.mentor) {
        const rel = relationshipFor(s, npc.id);
        if (rel && !rel.roles.includes("mentor") && rel.closeness >= 30) {
          rel.roles.push("mentor");
          addStory(tx, { category: "relationships", title: `${name} became a mentor`, body: `${npc.firstName} ${npc.lastName} started looking out for you.`, significance: 2, npcId: npc.id });
        }
      }
      return { text: `${name} thinks about it before answering.`, line: lineFor(s, npc, "advice") };
    }
    case "deep_talk": {
      const rel = relationshipFor(s, npc.id);
      const p = successChance(s, npc, 0.4) + ((rel?.trust ?? 0) - 40) / 200;
      const ok = roll(s) < p;
      if (ok) {
        adjustRelationship(tx, npc, { closeness: 9, trust: 10, romance: def?.romanceable ? 2 : 0 }, "Opened up to each other");
        remember(tx, npc, "confided", `Told ${s.character.firstName} something real.`, 4);
        adjustStat(tx, "wellbeing", 4);
        return { text: `${name} opens up. You do too.`, line: lineFor(s, npc, "deepGood") };
      }
      adjustRelationship(tx, npc, { closeness: 1 }, "Tried to go deeper");
      return { text: `${name} isn't ready to go there. You back off gently.`, line: lineFor(s, npc, "deepFlat") };
    }
    case "ask_out": {
      const rel = relationshipFor(s, npc.id)!;
      const ok = roll(s) < romanceChance(s, npc);
      if (ok) {
        rel.status = "dating";
        rel.romance = Math.max(rel.romance, 40);
        rel.flags.datingSince = s.save.day;
        adjustRelationship(tx, npc, { closeness: 6, trust: 5, romance: 10 }, "Started dating");
        remember(tx, npc, "romance", `Started dating ${s.character.firstName}.`, 5);
        addStory(tx, { category: "relationships", title: `Started dating ${name}`, body: "You said it. They said it back.", significance: 3, npcId: npc.id });
        award(tx, "in_love");
        return { text: `${name} says yes.`, line: lineFor(s, npc, "romanceYes") };
      }
      rel.flags.turnedDownDay = s.save.day;
      adjustRelationship(tx, npc, { closeness: -6, trust: 2 }, "Asked them out; they said no");
      adjustStat(tx, "wellbeing", -6);
      return { text: `${name} lets you down kindly.`, line: lineFor(s, npc, "romanceNo") };
    }
    case "date": {
      spend(tx, 45_00, "social", `Date with ${name}`);
      adjustRelationship(tx, npc, { closeness: 5, trust: 3, romance: 7 }, "A date in Old Town");
      adjustStat(tx, "wellbeing", 8);
      adjustStat(tx, "stress", -6);
      const rel = relationshipFor(s, npc.id)!;
      if (rel.status === "dating" && rel.romance >= 80 && rel.closeness >= 75 && s.save.day - Number(rel.flags.datingSince ?? rel.lastInteractionDay ?? 0) > 120 && !rel.flags.partnerStory) {
        rel.status = "partner";
        rel.flags.partnerStory = true;
        addStory(tx, { category: "relationships", title: `${name} became your partner`, body: "Not a decision so much as a realisation.", significance: 3, npcId: npc.id });
      }
      return { text: `Dinner by the harbour with ${name}. You stay until they stack the chairs.`, line: null };
    }
    case "apologise": {
      const ok = roll(s) < successChance(s, npc, 0.45);
      if (ok) {
        adjustRelationship(tx, npc, { closeness: 18, trust: 6 }, "Apologised and meant it");
        remember(tx, npc, "conflict_resolved", `${s.character.firstName} apologised properly.`, 3);
        return { text: `${name} hears you out, and accepts.`, line: lineFor(s, npc, "chatGood") };
      }
      adjustRelationship(tx, npc, { closeness: 4 }, "Apologised; they need time");
      return { text: `${name} says they need time. That's fair.`, line: null };
    }
  }
}

export function interactionHours(key: InteractionKey): number {
  return { introduce: 0.25, chat: 0.5, coffee: 1, study_together: 2, advice: 0.75, deep_talk: 1.5, ask_out: 0.5, date: 3, apologise: 0.75 }[key];
}

export function interactionEnergy(key: InteractionKey): number {
  return { introduce: 2, chat: 4, coffee: 4, study_together: 12, advice: 4, deep_talk: 10, ask_out: 6, date: 10, apologise: 6 }[key];
}

// ── Messages (remote) ────────────────────────────────────────────────────────

export function messageOptions(s: GameState, npc: Npc): { intent: MessageIntent; label: string; blocked: string | null }[] {
  if (!hasMet(s, npc.id)) return [];
  const rel = relationshipFor(s, npc.id);
  const recentMilestone = Object.values(npc.progress).some((d) => s.save.day - d <= 21);
  const congratulated = Number(rel?.flags.congratulatedDay ?? -999) >= s.save.day - 21;
  const texted = rel?.flags.textedDay === s.save.day;
  return [
    { intent: "check_in", label: "Check in", blocked: texted ? "You've already messaged today." : null },
    { intent: "invite", label: "Invite them to hang out", blocked: texted ? "You've already messaged today." : s.save.hour > 21 ? "It's late." : null },
    { intent: "congratulate", label: "Congratulate them", blocked: !recentMilestone ? "Nothing new to celebrate." : congratulated ? "You already did." : null },
  ];
}

export function sendMessage(tx: Tx, npc: Npc, intent: MessageIntent): string {
  const s = tx.state;
  const rel = relationshipFor(s, npc.id)!;
  const playerText: Record<MessageIntent, string> = {
    check_in: "Hey, how's your week going?",
    invite: "Free to hang out? Coffee, my treat.",
    congratulate: "Saw your news. Congratulations, really.",
  };
  s.messages.push({ id: tx.ctx.newId(), saveId: s.save.id, npcId: npc.id, fromPlayer: true, day: s.save.day, hour: s.save.hour, body: playerText[intent], read: true });
  let reply: string;
  let outcome: string;
  if (intent === "congratulate") {
    rel.flags.congratulatedDay = s.save.day;
    adjustRelationship(tx, npc, { closeness: 4, trust: 2 }, "Congratulated them on their news");
    reply = lineFor(s, npc, "textReply");
    outcome = `${npc.firstName} appreciated that.`;
  } else if (intent === "check_in") {
    rel.flags.textedDay = s.save.day;
    adjustRelationship(tx, npc, { closeness: 2 }, "Checked in by message");
    reply = lineFor(s, npc, "textReply");
    outcome = `You and ${npc.firstName} trade messages for a while.`;
  } else {
    rel.flags.textedDay = s.save.day;
    const available = npcLocation(npc, s.save.day, Math.min(23, s.save.hour + 1)) !== null;
    const willing = available && roll(s) < successChance(s, npc, 0.55);
    if (willing && canAfford(tx, 9_00, true)) {
      reply = lineFor(s, npc, "inviteYes");
      spend(tx, 9_00, "social", `Coffee with ${npc.firstName}`);
      s.save.hour = Math.min(24, s.save.hour + 1.5);
      adjustRelationship(tx, npc, { closeness: 7 + compatibility(s, npc) * 3, trust: 3 }, "Met up after an invitation");
      outcome = `${npc.firstName} meets you for coffee. An easy, good hour.`;
    } else {
      reply = lineFor(s, npc, "inviteNo");
      adjustRelationship(tx, npc, { closeness: 1 }, "Invited them out");
      outcome = `${npc.firstName} can't make it right now.`;
    }
  }
  s.messages.push({ id: tx.ctx.newId(), saveId: s.save.id, npcId: npc.id, fromPlayer: false, day: s.save.day, hour: s.save.hour, body: reply, read: true });
  return outcome;
}
