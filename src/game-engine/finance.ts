import { account, availableCredit, cash, change, type Tx } from "./state";
import type { AccountKind } from "./types";

// Every balance change goes through post(), which writes a transaction row.
// Balances are a cached projection of the ledger; the ledger is the record.

export function post(tx: Tx, kind: AccountKind, amountCents: number, category: string, description: string): void {
  if (amountCents === 0) return;
  const acct = account(tx.state, kind);
  if (!acct) throw new Error(`No ${kind} account`);
  acct.balanceCents += Math.round(amountCents);
  tx.state.transactions.push({
    id: tx.ctx.newId(),
    saveId: tx.state.save.id,
    accountId: acct.id,
    day: tx.state.save.day,
    amountCents: Math.round(amountCents),
    category,
    description,
    balanceAfterCents: acct.balanceCents,
  });
}

export function canAfford(tx: Tx | { state: Tx["state"] }, cents: number, allowCredit = false): boolean {
  const available = cash(tx.state) + (allowCredit ? availableCredit(tx.state) : 0);
  return available >= cents;
}

/**
 * Discretionary spending. Uses checking first, then the credit card if allowed.
 * Returns false (and changes nothing) if the player can't cover it.
 */
export function spend(tx: Tx, cents: number, category: string, description: string, allowCredit = true): boolean {
  if (cents <= 0) return true;
  if (!canAfford(tx, cents, allowCredit)) return false;
  const fromChecking = Math.min(cents, Math.max(0, cash(tx.state)));
  if (fromChecking > 0) post(tx, "checking", -fromChecking, category, description);
  const rest = cents - fromChecking;
  if (rest > 0) post(tx, "credit", -rest, category, `${description} (card)`);
  change(tx, { kind: "money", label: "Money", delta: -cents, tone: "negative" });
  return true;
}

/**
 * Obligations (rent, bills). These always get paid: checking, then credit, then over the
 * credit limit with a fee — debt is allowed here by design, and it hurts.
 */
export function payBill(tx: Tx, cents: number, category: string, description: string): void {
  if (cents <= 0) return;
  if (spend(tx, cents, category, description, true)) return;
  const fromChecking = Math.max(0, cash(tx.state));
  if (fromChecking > 0) post(tx, "checking", -fromChecking, category, description);
  post(tx, "credit", -(cents - fromChecking), category, `${description} (over limit)`);
  post(tx, "credit", -35_00, "fees", "Over-limit fee");
  tx.state.character.stress = Math.min(100, tx.state.character.stress + 8);
  change(tx, { kind: "money", label: "Money", delta: -(cents + 35_00), tone: "negative" });
  tx.notes.push("You couldn't cover a bill and went over your card limit. That comes with a fee, and a knot in your stomach.");
}

export function earn(tx: Tx, cents: number, category: string, description: string): void {
  if (cents <= 0) return;
  post(tx, "checking", cents, category, description);
  change(tx, { kind: "money", label: "Money", delta: cents, tone: "positive" });
}

export function transfer(tx: Tx, from: AccountKind, to: AccountKind, cents: number, description: string): void {
  post(tx, from, -cents, "transfer", description);
  post(tx, to, cents, "transfer", description);
}
