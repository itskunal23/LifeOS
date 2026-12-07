// Names offered on the first screen, so a new life can start without typing. Mixed origins,
// recombined at random: no pairing is meant to be anyone in particular, and none share a
// name with the people you meet in the game.

const FIRST = [
  "Ava", "Leo", "Maya", "Noah", "Zara", "Kai", "Priya", "Mateo", "Amara", "Finn",
  "Aisha", "Rhys", "Lena", "Omar", "Ines", "Ravi", "Chloe", "Tomas", "Mei", "Elias",
  "Naomi", "Arjun", "Sofia", "Kwame", "Yuki", "Marco", "Imani", "Felix", "Yara", "Sami",
  "Wren", "Diego", "Anya", "Tariq", "Ruby", "Kenji", "Esme", "Malik", "Lila", "Ezra",
] as const;

const LAST = [
  "Calloway", "Nakamura", "Kapoor", "Novak", "Achebe", "Moreau", "Fernandes", "Kowalski", "Osei", "Tanaka",
  "Brennan", "Ibrahim", "Larsen", "Castillo", "Dubois", "Mehta", "Quinn", "Adeyemi", "Rossi", "Park",
  "Varga", "Silva", "Abara", "Eriksen", "Bello", "Marsh", "Duarte", "Iyer", "Volkov", "Asante",
] as const;

/** A first and last name from a number in [0, 1): the same number, the same name. */
export function nameFrom(r: number): { firstName: string; lastName: string } {
  const i = Math.floor(r * FIRST.length * LAST.length);
  return { firstName: FIRST[i % FIRST.length]!, lastName: LAST[Math.floor(i / FIRST.length) % LAST.length]! };
}

/** A stable number in [0, 1) from a string such as a UUID, so the server and browser agree on the first name shown. */
export function unitFromSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}
