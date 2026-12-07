"use client";
import { useState } from "react";
import { Share } from "lucide-react";

/** Shares the run recap through the phone's share sheet, or copies it where that isn't available. */
export function ShareButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    if (navigator.share) {
      // Dismissing the share sheet rejects; that's not an error worth showing.
      await navigator.share({ text }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent-soft px-4 text-[14.5px] font-semibold text-accent active:opacity-70">
      <Share aria-hidden className="size-4" />
      {copied ? "Copied!" : "Share your term"}
    </button>
  );
}
