"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import type { Hex } from "viem";
import { AddMarket } from "@/components/AddMarket";
import { AddNetworkButton } from "@/components/AddNetworkButton";
import { ArchiveRow } from "@/components/ArchiveRow";
import { ConnectWallet } from "@/components/ConnectWallet";
import { BackLink } from "@/components/BackLink";
import { MarqueeBanner } from "@/components/MarqueeBanner";
import { address, CHAIN_ID, EXPLORER, loadSnapshot, readClient, type MarketSnapshot } from "@/lib/market";
import { arbitrumSepoliaDeployment } from "@/lib/deployment";
import { readable } from "@/lib/session";
import { rpc } from "@/lib/wagmi";

const client = readClient(rpc);
const configuredFactory = process.env.NEXT_PUBLIC_FACTORY_ADDRESS?.trim();
const factory = address(configuredFactory || arbitrumSepoliaDeployment.factory);

async function fetchSnapshot(offset: number): Promise<MarketSnapshot> {
  if (!factory) throw new Error("The factory address in the app settings isn’t valid");
  return loadSnapshot(client, factory, offset, 12);
}

export default function Admin() {
  const query = useQueryClient();
  const { address: wallet, chainId } = useAccount();
  const correctNetwork = chainId === CHAIN_ID;
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [transaction, setTransaction] = useState<Hex>();
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  const snapshot = useQuery({
    queryKey: ["admin-markets", page], queryFn: () => fetchSnapshot(page * 12),
    staleTime: 15_000, refetchInterval: 45_000, refetchIntervalInBackground: false, retry: 1,
  });
  const data = snapshot.data;
  const owner = data?.owner;
  const admin = Boolean(wallet && owner && correctNetwork && wallet.toLowerCase() === owner.toLowerCase());
  const markets = [...(page === 0 ? data?.today ?? [] : []), ...(data?.history ?? [])];

  async function confirmed(hash: Hex) {
    setTransaction(hash);
    const receipt = await client.waitForTransactionReceipt({ hash, timeout: 90_000 });
    if (receipt.status !== "success") throw new Error("The transaction failed on the network");
  }

  async function run(work: () => Promise<Hex>, success: string) {
    setBusy(true); setNotice("Waiting for confirmation…"); setTransaction(undefined);
    try {
      await confirmed(await work());
      setNotice(success);
      await Promise.all([snapshot.refetch(), query.invalidateQueries({ queryKey: ["position"] })]);
    } catch (error) { setNotice(readable(error)); }
    finally { setBusy(false); }
  }

  return <main id="main">
    <div className="frame dashboard admin-desk">
      <BackLink />
      <div className="dashboard-head"><div><p className="eyebrow"><i className="signal" /> OWNER CONSOLE</p><h1>Admin</h1></div>
        <div className="dashboard-connection">
          <span className="status-pill">{admin ? "Owner verified" : "Owner access"}</span>
          <AddNetworkButton /><ConnectWallet />
        </div>
      </div>
      {(notice || transaction) && <div className="notice" role="status">
        {notice}
        {transaction && <a href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">View transaction ↗</a>}
      </div>}
      {!data && <section className="archive"><p className="eyebrow">FACTORY</p>
        <h2>{snapshot.isError ? "The factory couldn’t be read" : "Reading the factory…"}</h2>
        <p className="muted">{snapshot.isError ? readable(snapshot.error) : "Loading the current round and its history"}</p>
        {snapshot.isError && <div className="archive-actions"><button className="btn small ghost" disabled={snapshot.isFetching}
          onClick={() => void snapshot.refetch()}>Retry connection</button></div>}
      </section>}
      {data && !wallet && <section className="archive owner-gate">
        <p className="eyebrow">WALLET</p>
        <h2>Connect the owner wallet</h2>
        <p className="muted">Markets can be added or cancelled only by the wallet that owns the factory at {data.owner.slice(0, 6)}…{data.owner.slice(-4)}. Everyone can still read the market history from the Market page.</p>
      </section>}
      {data && wallet && !correctNetwork && <section className="archive owner-gate">
        <p className="eyebrow">NETWORK</p>
        <h2>Switch to Arbitrum Sepolia</h2>
        <p className="muted">Use Add Network in the top bar to add or switch to Arbitrum Sepolia, then this page will verify ownership again.</p>
      </section>}
      {data && wallet && correctNetwork && !admin && <section className="archive owner-gate">
        <p className="eyebrow">ACCESS</p>
        <h2>This wallet isn’t the owner</h2>
        <p className="muted">Factory owner: <span className="mono">{data.owner}</span></p>
        <p className="muted">Connect the owner wallet to add markets, post results or cancel an open round.</p>
      </section>}
      {data && admin && wallet && <>
        <AddMarket factory={data.factory} wallet={wallet} busy={busy} run={run} client={client} />
        <p className="muted">Open a market’s rules to post a result after close or cancel an open market for refunds.</p>
      </>}
      {data && admin && <section className="archive">
        <div className="row"><div><p className="eyebrow">ALL MARKETS</p><h2>Manage the board</h2></div>
          <span className="status-pill">{(data.history.length + (page === 0 ? data.today.length : 0))} loaded</span></div>
        {markets.map((round) => <ArchiveRow key={round.address} market={round} now={now} wallet={wallet}
          admin={admin} adminView disabled={!correctNetwork || busy} run={run} client={client} />)}
        {!markets.length && <p className="empty muted">{snapshot.isLoading ? "Loading markets…" : "No markets on this page"}</p>}
        {(page > 0 || data.totalHistory > (page + 1) * 12) && <div className="archive-actions">
          <button className="btn small ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</button>
          <button className="btn small ghost" disabled={data.totalHistory <= (page + 1) * 12} onClick={() => setPage(page + 1)}>Next page</button>
        </div>}
      </section>}
    </div>
    <MarqueeBanner />
  </main>;
}
