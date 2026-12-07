"use client";
// Adapted from Motion Primitives' TextEffect (MIT) — https://motion-primitives.com/docs/text-effect
// Reduced to the per-word fade/blur we use for milestone moments.
import { motion, useReducedMotion } from "motion/react";

export function TextEffect({ children, className, as = "p", delay = 0 }: { children: string; className?: string; as?: "p" | "h1" | "h2" | "span"; delay?: number }) {
  const reduce = useReducedMotion();
  const Tag = as;
  if (reduce) return <Tag className={className}>{children}</Tag>;
  const words = children.split(/(\s+)/);
  const M = as === "h1" ? motion.h1 : as === "h2" ? motion.h2 : as === "span" ? motion.span : motion.p;
  return (
    <M className={className} initial="hidden" animate="visible" aria-label={children} variants={{ visible: { transition: { staggerChildren: 0.035, delayChildren: delay } } }}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block whitespace-pre"
          variants={{ hidden: { opacity: 0, filter: "blur(6px)", y: 3 }, visible: { opacity: 1, filter: "blur(0px)", y: 0, transition: { duration: 0.35 } } }}
        >
          {w}
        </motion.span>
      ))}
    </M>
  );
}
