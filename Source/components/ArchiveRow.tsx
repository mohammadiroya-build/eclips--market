"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { arbitrumSepolia } from "viem/chains";
import { formatUnits, type Address, type Hex } from "viem";
import { marketAbi } from "@/lib/abi";
import { DAY, EXPLORER, GRACE, type Market, type ReadClient } from "@/lib/market";
import { session } from "@/lib/session";
import { withCoFHE } from "@/lib/fhenix";
import { MarketStatus } from "./MarketStatus";

export function ArchiveRow({ market, now, wallet, admin, adminView, disabled, run, client }: {
  market: Market; now: number; wallet?: Address; admin: boolean; adminView: boolean; disabled: boolean;
  run: (work: () => Promise<Hex>, success: string) => Promise<void>;
  client: ReadClient;
}) {
  const [details, setDetails] = useState(false);
  const canExpire = now >= market.closesAt + GRACE && market.phase < 2;
  const position = useQuery({
    queryKey: ["position", market.address, wallet],
    queryFn: () => client.readContract({ address: market.address, abi: marketAbi, functionName: "position", args: [wallet!] }),
    enabled: Boolean(wallet) && market.phase >= 2,
  });
  const write = async (fn: "claim" | "cancelExpired" | "cancelMarket") => {
    const active = await session(wallet);
    return active.writeContract({ chain: arbitrumSepolia, address: market.address, abi: marketAbi, functionName: fn });
  };
  const resolve = async (outcome: boolean) => {
    const active = await session(wallet);
    return active.writeContract({ chain: arbitrumSepolia, address: market.address, abi: marketAbi, functionName: "resolveMarket", args: [outcome] });
  };
  const finalize = async () => {
    const active = await session(wallet);
    const target = { address: market.address, abi: marketAbi } as const;
    const [pool, winning] = await Promise.all([
      client.readContract({ ...target, functionName: "poolHandle" }), client.readContract({ ...target, functionName: "winningHandle" }),
    ]);
    const [a, b] = await withCoFHE(client, active, async (cofhe) => Promise.all([
      cofhe.decryptForTx(pool).withoutACP().execute(), cofhe.decryptForTx(winning).withoutACP().execute(),
    ]));
    return (await session(wallet)).writeContract({ chain: arbitrumSepolia, ...target, functionName: "finalizeSettlement",
      args: [a.decryptedValue, a.signature, b.decryptedValue, b.signature] });
  };
  return <article className="archive-item">
    <div className="row">
      <p className="mono muted">ROUND {new Date((market.closesAt - DAY) * 1000).toISOString().slice(0, 10)}</p>
      <MarketStatus market={market} now={now} />
    </div>
    <h3>{market.question}</h3>
    {market.phase === 2 && <p className="muted">Pool: {formatUnits(BigInt(market.poolSize), 6)} tUSDC · Winning stake: {formatUnits(BigInt(market.winningTotal), 6)} tUSDC</p>}
    <div className="archive-actions">
      <button className="btn small ghost" onClick={() => setDetails(!details)} aria-expanded={details}>{details ? "Hide rules" : "Resolution rules"}</button>
      <a className="btn small ghost" href={`${EXPLORER}/address/${market.address}`} target="_blank" rel="noreferrer">Explorer ↗</a>
      {admin && adminView && market.phase === 0 && !canExpire && market.closesAt <= now && details &&
        <><button className="btn small ghost" disabled={disabled} onClick={() => void run(() => resolve(true), "Result set to Yes")}>Resolve Yes</button>
          <button className="btn small ghost" disabled={disabled} onClick={() => void run(() => resolve(false), "Result set to No")}>Resolve No</button></>}
      {admin && adminView && market.phase === 0 && market.closesAt > now && details &&
        <details><summary>Cancel open market</summary><p className="muted">Cancelling closes betting and lets people claim refunds, but the market stays in the public record</p>
          <button className="btn small ghost" disabled={disabled}
            onClick={() => void run(() => write("cancelMarket"), "Market cancelled, refunds are available in History")}>Confirm cancellation</button></details>}
      {market.phase === 1 && !canExpire && <button className="btn small primary" disabled={disabled}
        onClick={() => void run(finalize, "Market settled")}>Finalize settlement</button>}
      {canExpire && <button className="btn small primary" disabled={disabled}
        onClick={() => void run(() => write("cancelExpired"), "Round cancelled, refunds are open")}>Open refunds</button>}
      {position.data?.[0] && !position.data[1] && market.phase >= 2 && <button className="btn small primary" disabled={disabled}
        onClick={() => void run(() => write("claim"), "Claim confirmed, check your balance")}>
        {market.phase === 3 || market.winningTotal === "0" ? "Claim refund" : "Claim payout"}</button>}
      {position.data?.[1] && <span className="status-pill">Claim submitted</span>}
    </div>
    {details && <p className="rules muted">{market.rules}</p>}
  </article>;
}
