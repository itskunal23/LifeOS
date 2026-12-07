"use client";
import { useState } from "react";
import { ActionButton } from "./action-button";

export function TransferForm({ checkingCents, savingsCents }: { checkingCents: number; savingsCents: number }) {
  const [from, setFrom] = useState<"checking" | "savings">("checking");
  const [dollars, setDollars] = useState("");
  const cents = Math.round(Number(dollars) * 100);
  const max = from === "checking" ? checkingCents : savingsCents;
  const blocked = !dollars ? "Enter an amount." : !Number.isFinite(cents) || cents <= 0 ? "Enter a positive amount." : cents > max ? "Not enough in that account." : null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-[12.5px] text-muted">
        Move
        <span className="mt-1 flex items-center rounded-md border border-line-strong bg-surface px-2">
          <span className="text-faint">$</span>
          <input inputMode="decimal" value={dollars} onChange={(e) => setDollars(e.target.value.replace(/[^\d.]/g, ""))} className="w-24 bg-transparent px-1 py-1.5 font-mono text-[14px] text-ink outline-none" aria-label="Amount in dollars" />
        </span>
      </label>
      <label className="text-[12.5px] text-muted">
        Direction
        <select value={from} onChange={(e) => setFrom(e.target.value as "checking" | "savings")} className="mt-1 block rounded-md border border-line-strong bg-surface px-2 py-1.5 text-[14px] text-ink">
          <option value="checking">Checking → Savings</option>
          <option value="savings">Savings → Checking</option>
        </select>
      </label>
      <ActionButton action={{ type: "transfer", from, amountCents: Math.max(1, cents || 1) }} label="Transfer" variant="pill" blocked={blocked} onDone={(ok) => ok && setDollars("")} />
    </div>
  );
}
