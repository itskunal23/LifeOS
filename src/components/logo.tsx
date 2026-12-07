import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2 font-display text-[18px] font-semibold tracking-tight text-ink", className)}>
      <span aria-hidden className="btn-steel inline-flex size-7 items-center justify-center rounded-[7px] text-[14px] leading-none">
        L
      </span>
      LifeOS
    </Link>
  );
}
