import { cn } from "@/lib/utils";

const SKIN = ["#f6d3b3", "#e8b48c", "#c98e62", "#a86b45", "#7a4a2e", "#f1c6a0"];
const HAIR = ["#2b2140", "#5a3a22", "#8a5a2b", "#c98a2e", "#1f1a17", "#b0452f"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** You, drawn: the same face every visit (from your name), and an expression that follows your mood. */
export function Avatar({ name, mood, age, className }: { name: string; mood: number; age?: number; className?: string }) {
  const h = hash(name);
  const skin = SKIN[h % SKIN.length]!;
  const hair = HAIR[(h >> 3) % HAIR.length]!;
  const style = (h >> 6) % 3;
  const face = mood >= 65 ? "happy" : mood >= 40 ? "okay" : "low";
  const mouth = face === "happy" ? "M17 27 Q22 32 27 27" : face === "okay" ? "M18 28 L26 28" : "M17 30 Q22 26 27 30";
  return (
    <span className={cn("relative inline-block shrink-0", className)}>
      <svg viewBox="0 0 44 44" className="size-full" role="img" aria-label={`You, feeling ${face === "low" ? "low" : face}`}>
        <circle cx="22" cy="22" r="20.5" fill="var(--life-story-soft)" stroke="var(--outline)" strokeWidth="2" />
        <circle cx="22" cy="24" r="13" fill={skin} stroke="var(--outline)" strokeWidth="1.8" />
        {style === 0 && <path d="M9 22 Q10 8 22 8 Q34 8 35 22 Q30 14 22 15 Q14 14 9 22Z" fill={hair} stroke="var(--outline)" strokeWidth="1.6" strokeLinejoin="round" />}
        {style === 1 && <path d="M9.5 23 Q9 9 22 9 Q35 9 34.5 23 L32 17 Q24 19 15 13 Q13 18 9.5 23Z" fill={hair} stroke="var(--outline)" strokeWidth="1.6" strokeLinejoin="round" />}
        {style === 2 && <path d="M10 20 Q12 9 22 10 Q32 9 34 20 Q28 16 22 17 Q16 16 10 20Z M18 10 Q20 5 24 7 Q27 4 28 10" fill={hair} stroke="var(--outline)" strokeWidth="1.6" strokeLinejoin="round" />}
        <circle cx="17.5" cy="23" r="1.7" fill="var(--outline)" />
        <circle cx="26.5" cy="23" r="1.7" fill="var(--outline)" />
        {face === "happy" && (
          <>
            <circle cx="14.5" cy="27" r="1.8" fill="#f28b9a" opacity="0.7" />
            <circle cx="29.5" cy="27" r="1.8" fill="#f28b9a" opacity="0.7" />
          </>
        )}
        <path d={mouth} fill="none" stroke="var(--outline)" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {age !== undefined && (
        <span className="absolute -bottom-1 -right-1 rounded-full border-2 border-outline bg-money px-1 text-[10.5px] font-extrabold leading-[14px] text-[#2b2140]" aria-label={`Age ${age}`}>
          {age}
        </span>
      )}
    </span>
  );
}
