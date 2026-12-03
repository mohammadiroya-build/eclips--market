"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";
import { BackLink } from "@/components/BackLink";
import { MarketStatus } from "@/components/MarketStatus";
import { MarqueeBanner } from "@/components/MarqueeBanner";
import { address, EXPLORER, readClient } from "@/lib/market";
import { arbitrumSepoliaDeployment } from "@/lib/deployment";
import { loadResults } from "@/lib/results";
import { readable } from "@/lib/session";
import { rpc } from "@/lib/wagmi";

const client = readClient(rpc);
const configuredFactory = process.env.NEXT_PUBLIC_FACTORY_ADDRESS?.trim();
const factory = address(configuredFactory || arbitrumSepoliaDeployment.factory);

export default function Results() {
  const [now, setNow] = useState(0);
  useEffect(() => { setNow(Math.floor(Date.now() / 1000)); }, []);
  const results = useQuery({
    queryKey: ["results"],
    queryFn: () => { if (!factory) throw new Error("The factory address in the app settings isn’t valid"); return loadResults(client, factory); },
    staleTime: 60_000, retry: 1,
  });
  const data = results.data;
  return <main id="main">
    <div className="frame dashboard">
      <BackLink />
      <div className="dashboard-head"><div><p className="eyebrow"><i className="signal" /> {data ? `ROUND ${new Date(data.day * 86_400_000).toISOString().slice(0, 10)}` : "PREVIOUS ROUND"}</p><h1>Yesterday’s results</h1></div></div>
      <p className="muted results-note">Answers and pool totals for the last finished round. Individual picks and stakes stay encrypted</p>
      {results.isLoading && <p className="empty muted">Loading results…</p>}
      {results.isError && <div className="market-error" role="status"><p className="muted">{readable(results.error)}</p>
        <button className="btn small ghost" onClick={() => void results.refetch()}>Retry connection</button></div>}
      {results.isSuccess && !data && <p className="empty muted">There is no finished round yet. Results appear after the first day closes</p>}
      <div className="results-list">
        {data?.markets.map((market) => {
          const decided = market.phase === 1 || market.phase === 2;
          return <article className="panel result-card" key={market.address}>
            <div className="row"><p className="mono muted">{decided ? `ANSWER: ${market.outcome ? "YES" : "NO"}` : market.phase === 3 ? "REFUNDED" : "PENDING"}</p>
              <MarketStatus market={market} now={now} /></div>
            <h2>{market.question}</h2>
            {market.phase === 2 && <p className="muted">Pool: {formatUnits(BigInt(market.poolSize), 6)} tUSDC · Winning stake: {formatUnits(BigInt(market.winningTotal), 6)} tUSDC</p>}
            <div className="archive-actions"><a className="btn small ghost" href={`${EXPLORER}/address/${market.address}`} target="_blank" rel="noreferrer">Explorer ↗</a></div>
          </article>;
        })}
      </div>
    </div>
    <MarqueeBanner />
  </main>;
}
