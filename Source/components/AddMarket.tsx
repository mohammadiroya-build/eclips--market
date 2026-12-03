"use client";

import { useState } from "react";
import { arbitrumSepolia } from "viem/chains";
import type { Address, Hex } from "viem";
import { factoryAbi } from "@/lib/abi";
import { DAY, type ReadClient } from "@/lib/market";
import { session } from "@/lib/session";

// randomUUID is missing from older Safari releases, so build the id from random bytes.
function uniqueId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function AddMarket({ factory, wallet, busy, run, client }: {
  factory: Address; wallet: Address; busy: boolean;
  run: (work: () => Promise<Hex>, success: string) => Promise<void>;
  client: ReadClient;
}) {
  const [question, setQuestion] = useState("");
  const [rules, setRules] = useState("");
  const bytes = new TextEncoder();
  return <form className="manual-form" onSubmit={(event) => {
    event.preventDefault();
    void run(async () => {
      const active = await session(wallet);
      const day = (await client.getBlock()).timestamp / BigInt(DAY);
      return active.writeContract({ chain: arbitrumSepolia, address: factory, abi: factoryAbi, functionName: "createMarket",
        args: [day, `manual:${uniqueId()}`, question.trim(), rules.trim()] });
    }, "Market added to today’s round");
  }}>
    <h3>Add a market</h3>
    <p className="muted">This market joins the five scheduled questions and closes at 00:00 UTC</p>
    <label htmlFor="new-question">Yes/No question</label>
    <input id="new-question" required maxLength={320} value={question} onChange={(event) => setQuestion(event.target.value)} />
    <label htmlFor="new-rules">Resolution rules and data source</label>
    <textarea id="new-rules" required maxLength={1024} rows={3} value={rules} onChange={(event) => setRules(event.target.value)} />
    <button className="btn small primary" disabled={busy || !question.trim() || !rules.trim() ||
      bytes.encode(question.trim()).length > 320 || bytes.encode(rules.trim()).length > 1024}>Add market</button>
  </form>;
}
