"use client";
import { useEffect, useRef } from "react";
import { useAct } from "./game-context";

/** Marks a conversation as read once it has actually been opened. */
export function MarkRead({ npcId }: { npcId: string }) {
  const { run } = useAct();
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    run({ type: "read_messages", npcId }, { quiet: true });
  }, [npcId, run]);
  return null;
}
