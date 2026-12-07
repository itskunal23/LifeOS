"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Briefcase, Compass, Sun, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "", label: "Today", icon: Sun },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/career", label: "Career", icon: Briefcase },
  { href: "/connect", label: "Connect", icon: Users },
  { href: "/life", label: "My Life", icon: BookOpen },
] as const;

export function GameNav({ saveId, badges, mode }: { saveId: string; badges: { today: number; connect: number }; mode: "sidebar" | "tabs" }) {
  const path = usePathname();
  const base = `/play/${saveId}`;
  const isActive = (href: string) => (href === "" ? path === base : path.startsWith(base + href));
  const badge = (label: string) => (label === "Today" ? badges.today : label === "Connect" ? badges.connect : 0);

  return (
    <>
      {mode === "sidebar" ? (<nav aria-label="Game">
        <ul className="space-y-0.5">
          {TABS.map(({ href, label, icon: Icon }) => (
            <li key={label}>
              <Link
                href={base + href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-[14px] transition-colors",
                  isActive(href) ? "bg-sunken font-medium text-ink" : "text-muted hover:bg-sunken/60 hover:text-ink",
                )}
              >
                <Icon aria-hidden className={cn("size-4", isActive(href) && "text-accent")} />
                <span className="flex-1">{label}</span>
                {badge(label) > 0 && <span className="rounded-full bg-accent px-1.5 font-mono text-[10.5px] leading-[18px] text-accent-ink">{badge(label)}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      ) : (<nav aria-label="Game" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="grid grid-cols-5">
          {TABS.map(({ href, label, icon: Icon }) => (
            <li key={label}>
              <Link
                href={base + href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn("relative flex flex-col items-center gap-1 py-2.5 text-[10.5px]", isActive(href) ? "text-accent" : "text-muted")}
              >
                <Icon aria-hidden className="size-5" />
                {label}
                {badge(label) > 0 && <span aria-label={`${badge(label)} new`} className="absolute right-[calc(50%-18px)] top-1.5 size-2 rounded-full bg-accent" />}
              </Link>
            </li>
          ))}
        </ul>
      </nav>)}
    </>
  );
}
