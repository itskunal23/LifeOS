"use client";
// Adapted from Motion Primitives (MIT) — https://motion-primitives.com/docs/animated-number
// Changes: formatter prop, respects prefers-reduced-motion, no per-render motion.create.
import { motion, useReducedMotion, useSpring, useTransform, type SpringOptions } from "motion/react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

export function AnimatedNumber({
  value,
  className,
  format = (n) => Math.round(n).toLocaleString("en-US"),
  springOptions = { bounce: 0, duration: 700 },
}: {
  value: number;
  className?: string;
  format?: (n: number) => string;
  springOptions?: SpringOptions;
}) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, springOptions);
  const display = useTransform(spring, (current) => format(current));
  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [spring, value, reduce]);
  return <motion.span className={cn("tabular-nums", className)}>{display}</motion.span>;
}
