"use client";
// Adapted from Motion Primitives (MIT) — https://motion-primitives.com/docs/animated-group
// Trimmed to the presets we use; disabled under prefers-reduced-motion.
import { motion, useReducedMotion, type Variants } from "motion/react";
import { Children, type ReactNode } from "react";

const container: Variants = { visible: { transition: { staggerChildren: 0.045 } } };
const presets: Record<"fade" | "slide", Variants> = {
  fade: { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { duration: 0.25 } } },
  slide: { hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] } } },
};

export function AnimatedGroup({ children, className, preset = "slide", as = "div" }: { children: ReactNode; className?: string; preset?: "fade" | "slide"; as?: "div" | "ul" | "ol" }) {
  const reduce = useReducedMotion();
  const Comp = as === "ul" ? motion.ul : as === "ol" ? motion.ol : motion.div;
  const Item = as === "div" ? motion.div : motion.li;
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  return (
    <Comp className={className} initial="hidden" animate="visible" variants={container}>
      {Children.map(children, (child) => (child == null ? null : <Item variants={presets[preset]}>{child}</Item>))}
    </Comp>
  );
}
