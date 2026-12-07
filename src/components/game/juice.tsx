"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Sun } from "lucide-react";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { cn } from "@/lib/utils";
import { money } from "./preview";
import { useResultStore } from "./result-store";

// Feedback layer: every action answers back within a frame. Gains float up from the header,
// big moments burst into confetti, and a new day sweeps across the screen. It listens to the
// same result store as the result panel and never blocks input (pointer-events: none).

const TONE = { positive: "text-positive", negative: "text-negative", neutral: "text-ink-soft" } as const;

export function Juice() {
  const { response, seq, anticipated, prepaid } = useResultStore();
  const reduce = useReducedMotion();
  // Each effect plays once per result: it's showing until its timer marks that result done.
  const [burstDone, setBurstDone] = useState(-1);
  const [dayDone, setDayDone] = useState(-1);
  const [antDone, setAntDone] = useState(0);

  const r = response?.ok ? response.result : null;
  const celebrate = !!r && (r.headline === "Jackpot!" || r.headline === "Lucky break!" || r.changes.some((c) => c.label.startsWith("Level up") || c.label.startsWith("Combo x5") || c.label.startsWith("Combo x8")));
  const newDay = !!r && r.daysPassed > 0;
  const burst = celebrate && burstDone !== seq ? seq : null;
  const day = newDay && dayDone !== seq ? { seq, label: r.headline || "A new day" } : null;

  useEffect(() => {
    if (!celebrate) return;
    const t = window.setTimeout(() => setBurstDone(seq), 1400);
    return () => window.clearTimeout(t);
  }, [celebrate, seq]);

  useEffect(() => {
    if (!newDay) return;
    const t = window.setTimeout(() => setDayDone(seq), 900);
    return () => window.clearTimeout(t);
  }, [newDay, seq]);

  // The tap's known cost floats up at once, from the meter and the cash it comes out of.
  const ant = anticipated && anticipated.seq !== antDone ? anticipated : null;
  useEffect(() => {
    if (!anticipated) return;
    const t = window.setTimeout(() => setAntDone(anticipated.seq), 1300);
    return () => window.clearTimeout(t);
  }, [anticipated]);

  // The numbers that moved, floating up under the header: money first, then the rest.
  const floats = r && r.daysPassed === 0
    ? [...r.changes]
        .filter((c) => c.delta !== undefined && c.delta !== 0 && (c.kind === "money" || c.kind === "stat" || c.kind === "skill"))
        // A cost already floated on tap isn't shown twice.
        .filter((c) => !(prepaid && c.kind === "money" && c.delta! < 0))
        .sort((a, b) => Number(b.kind === "money") - Number(a.kind === "money"))
        .slice(0, 3)
    : [];

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] mx-auto max-w-[460px] overflow-hidden">
      <AnimatePresence>
        {!reduce &&
          floats.map((c, i) => (
            <motion.span
              key={`${seq}-${i}`}
              initial={{ y: 0, opacity: 0, scale: 0.8 }}
              animate={{ y: -36, opacity: [0, 1, 1, 0], scale: 1 }}
              transition={{ duration: 1.3, delay: i * 0.12, ease: "easeOut" }}
              className={cn("absolute right-5 rounded-full border-2 border-outline bg-raised px-2.5 py-0.5 text-[15px] font-extrabold shadow-raised", TONE[c.tone])}
              style={{ top: `calc(6.5rem + ${i * 1.75}rem)` }}
            >
              {c.kind === "money" ? money(c.delta!, { sign: true }) : `${c.delta! > 0 ? "+" : "−"}${Math.abs(Math.round(c.delta! * 10) / 10)} ${c.label}`}
            </motion.span>
          ))}
      </AnimatePresence>

      <AnimatePresence>
        {ant && !reduce && ant.energy !== 0 && (
          <Float key={`e${ant.seq}`} className="left-14 top-[6.6rem]" tone={ant.energy > 0 ? "text-negative" : "text-positive"}>
            {ant.energy > 0 ? "−" : "+"}
            {Math.abs(ant.energy)} energy
          </Float>
        )}
        {ant && !reduce && ant.costCents !== 0 && (
          <Float key={`c${ant.seq}`} className="right-16 top-[3.6rem]" tone={ant.costCents > 0 ? "text-negative" : "text-positive"}>
            {money(-ant.costCents, { sign: true })}
          </Float>
        )}
      </AnimatePresence>

      {burst !== null && !reduce && <Confetti key={burst} />}

      <AnimatePresence>
        {day && !reduce && (
          <motion.div
            key={day.seq}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.9, times: [0, 0.2, 0.6, 1] }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#2b2140] via-[#6b46e0] to-[#ffc54a] text-white"
          >
            <motion.span initial={{ y: 40, rotate: -30 }} animate={{ y: 0, rotate: 0 }} transition={{ duration: 0.5, ease: "easeOut" }}>
              <Sun className="size-14" strokeWidth={1.8} />
            </motion.span>
            <span className="mt-3 font-hand text-[26px] font-bold">{day.label}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Float({ children, className, tone }: { children: React.ReactNode; className: string; tone: string }) {
  return (
    <motion.span
      initial={{ y: 4, opacity: 0, scale: 0.7 }}
      animate={{ y: -22, opacity: [0, 1, 1, 0], scale: 1 }}
      transition={{ duration: 1.1, ease: "easeOut" }}
      className={cn("absolute rounded-full border-2 border-outline bg-raised px-2 py-px text-[13.5px] font-extrabold shadow-raised", tone, className)}
    >
      {children}
    </motion.span>
  );
}

const COLORS = ["#f59e0b", "#8b5cf6", "#10b981", "#3b82f6", "#ef4444", "#f472b6"];

/** A short, light burst from the middle of the screen. 28 pieces, CSS transforms only. */
function Confetti() {
  const pieces = Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2;
    const dist = 120 + ((i * 37) % 90);
    return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 60, r: (i * 47) % 360, c: COLORS[i % COLORS.length]! };
  });
  return (
    <div className="absolute left-1/2 top-[40%]">
      {pieces.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
          animate={{ x: p.x, y: [0, p.y, p.y + 140], opacity: [1, 1, 0], rotate: p.r + 360, scale: 1 }}
          transition={{ duration: 1.3, ease: "easeOut" }}
          className="absolute block h-2.5 w-1.5 rounded-[2px]"
          style={{ backgroundColor: p.c }}
        />
      ))}
    </div>
  );
}

/** The header's cash, counting up or down to its new value instead of snapping. */
export function CashCounter({ cents, className }: { cents: number; className?: string }) {
  return <AnimatedNumber value={cents} format={(n) => money(Math.round(n))} className={className} />;
}
