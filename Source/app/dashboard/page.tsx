"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "wagmi";
import { arbitrumSepolia } from "viem/chains";
import { formatUnits, zeroHash, type Address, type Hex } from "viem";
import { Tabs, type Tab } from "@/components/Tabs";
import { BetModal } from "@/components/BetModal";
import { AddNetworkButton } from "@/components/AddNetworkButton";
import { ConnectWallet } from "@/components/ConnectWallet";
import { BackLink } from "@/components/BackLink";
import { MarqueeBanner } from "@/components/MarqueeBanner";
import { MarketStatus } from "@/components/MarketStatus";
import { ArchiveRow } from "@/components/ArchiveRow";
import { factoryAbi, faucetAbi, marketAbi, tokenAbi } from "@/lib/abi";
import { address, CHAIN_ID, DAY, EXPLORER, loadSnapshot, readClient, type Market, type MarketSnapshot } from "@/lib/market";
import { arbitrumSepoliaDeployment } from "@/lib/deployment";
import { encryptBet, fheSupported, FHE_REQUIREMENT, unsealAmount } from "@/lib/fhenix";
import { readable, session } from "@/lib/session";
import { rpc } from "@/lib/wagmi";

const client = readClient(rpc);
const configuredFactory = process.env.NEXT_PUBLIC_FACTORY_ADDRESS?.trim();
const factory = address(configuredFactory || arbitrumSepoliaDeployment.factory);
const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const samples = [
  { ticker: "BTC", question: "Will BTC/USD finish the round at or above $100,000?" },
  { ticker: "ETH", question: "Will ETH/USD finish the round higher than it opened?" },
  { ticker: "SOL", question: "Will SOL/USD finish the round higher than it opened?" },
  { ticker: "XRP", question: "Will XRP/USD close above its daily open?" },
  { ticker: "DOGE", question: "Will DOGE/USD move at least 3% from open to close?" },
];

async function fetchSnapshot(offset: number, includeHistory: boolean): Promise<MarketSnapshot | null> {
  if (!factory) throw new Error("The factory address in the app settings isn’t valid");
  return loadSnapshot(client, factory, offset, includeHistory ? 12 : 0);
}

function clock(seconds: number) {
  const s = Math.max(seconds, 0);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

export default function Dashboard() {
  const query = useQueryClient();
  const { address: wallet, chainId } = useAccount();
  const correctNetwork = chainId === CHAIN_ID;
  const [tab, setTab] = useState<Tab>("Market");
  // Avoid having every open browser poll the public RPC at the same instant.
  const [pollInterval] = useState(() => 30_000 + Math.floor(Math.random() * 15_000));
  const [page, setPage] = useState(0);
  const [now, setNow] = useState(0);
  const [bet, setBet] = useState<{ side: boolean; market?: Market } | null>(null);
  const [selection, setSelection] = useState<Address>();
  const [sample, setSample] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [transaction, setTransaction] = useState<Hex>();
  const [revealed, setRevealed] = useState<{ owner: Address; value: bigint }>();
  const [revealedStake, setRevealedStake] = useState<{ owner: Address; market: Address; value: bigint }>();
  const [canEncrypt, setCanEncrypt] = useState(true);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { setCanEncrypt(fheSupported()); }, []);
  useEffect(() => { setRevealed(undefined); setRevealedStake(undefined); }, [wallet, correctNetwork]);

  const includeHistory = tab === "History";
  const snapshot = useQuery({
    queryKey: ["markets", includeHistory, page], queryFn: () => fetchSnapshot(page * 12, includeHistory),
    enabled: !demo, staleTime: 15_000, refetchInterval: pollInterval, refetchIntervalInBackground: false, retry: 1,
  });
  const data = snapshot.data;
  const openMarkets = data?.today.filter((item) => item.phase === 0 && (!now || item.closesAt > now)) ?? [];
  const market = openMarkets.find((item) => item.address === selection) ?? openMarkets[0];
  const invalidWallet = !wallet || !correctNetwork;
  const deadline = market?.closesAt ?? (Math.floor(now / DAY) + 1) * DAY;
  const waitingForActivation = Boolean(data && !data.dailyActive && now && data.day === Math.floor(now / DAY));
  const faucet = useQuery({
    queryKey: ["faucet", data?.faucet, wallet],
    queryFn: () => client.readContract({ address: data!.faucet, abi: faucetAbi, functionName: "nextClaimAt", args: [wallet!] }),
    enabled: Boolean(data?.faucet && wallet),
  });
  const balance = useQuery({
    queryKey: ["balance-handle", data?.token, wallet],
    queryFn: () => client.readContract({ address: data!.token, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [wallet!] }),
    enabled: Boolean(data?.token && wallet),
  });
  const noBet = !demo && (invalidWallet || !market || market.phase !== 0 || now >= market.closesAt);
  const cooldown = Number(faucet.data ?? 0n) - now;
  const archiveMarkets = [...(page === 0 ? data?.today.filter((item) => item.phase === 3) ?? [] : []), ...(data?.history ?? [])];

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
      setRevealed(undefined);
      await Promise.all([snapshot.refetch(), faucet.refetch(), balance.refetch(), query.invalidateQueries({ queryKey: ["position"] })]);
    } catch (error) { setNotice(readable(error)); }
    finally { setBusy(false); }
  }

  async function reveal() {
    if (!data || !wallet) return;
    if (!fheSupported()) { setNotice(FHE_REQUIREMENT); return; }
    setBusy(true); setNotice("Check your wallet for the balance signature…"); setTransaction(undefined);
    try {
      const active = await session(wallet);
      const handle = await client.readContract({ address: data.token, abi: tokenAbi, functionName: "confidentialBalanceOf", args: [wallet] });
      setRevealed({ owner: wallet, value: handle === zeroHash ? 0n : await unsealAmount(client, active, wallet, handle) });
      setNotice("");
    } catch (error) { setNotice(readable(error)); }
    finally { setBusy(false); }
  }

  async function activateToday() {
    if (!data || !waitingForActivation) return;
    await run(async () => (await session(wallet)).writeContract({
      chain: arbitrumSepolia, address: data.factory, abi: factoryAbi,
      functionName: "activateDailyMarkets", args: [BigInt(data.day)],
    }), "Today’s five markets are open");
  }

  async function revealStake() {
    if (!market || !wallet) return;
    if (!fheSupported()) { setNotice(FHE_REQUIREMENT); return; }
    setBusy(true); setNotice("Check your wallet for the stake signature…"); setTransaction(undefined);
    try {
      const active = await session(wallet);
      const handle = await client.readContract({ address: market.address, abi: marketAbi, functionName: "positionStake", args: [wallet] });
      setRevealedStake({ owner: wallet, market: market.address, value: handle === zeroHash ? 0n : await unsealAmount(client, active, wallet, handle) });
      setNotice("");
    } catch (error) { setNotice(readable(error)); }
    finally { setBusy(false); }
  }

  async function getTokens() {
    if (!data) return;
    await run(async () => (await session(wallet)).writeContract({
      chain: arbitrumSepolia, address: data.faucet, abi: faucetAbi, functionName: "claim",
    }), "Token request confirmed, your balance may take a moment to update");
  }

  async function place(amount: bigint) {
    const market = bet?.market;
    if (!data || !market || !wallet || !bet) throw new Error("Connect your wallet and pick an open market");
    setBusy(true); setNotice(""); setTransaction(undefined);
    try {
      let active = await session(wallet);
      const [inputs, proof] = await encryptBet(client, active, market.address, amount, bet.side);
      active = await session(wallet);
      const operator = await client.readContract({ address: data.token, abi: tokenAbi, functionName: "isOperator", args: [wallet, market.address] });
      if (!operator) {
        const block = await client.getBlock();
        const until = Math.min(Number(block.timestamp) + 900, market.closesAt);
        if (until <= Number(block.timestamp)) throw new Error("Betting has closed for this market");
        setNotice("Approve temporary permission for this market, then confirm your bet");
        await confirmed(await active.writeContract({ chain: arbitrumSepolia, address: data.token, abi: tokenAbi,
          functionName: "setOperator", args: [market.address, until] }));
      }
      active = await session(wallet);
      await confirmed(await active.writeContract({ chain: arbitrumSepolia, address: market.address, abi: marketAbi,
        functionName: "placeBet", args: [inputs, proof] }));
      setNotice("Bet transaction confirmed, use Reveal my stake to check how much the market accepted");
      setRevealed(undefined);
      setRevealedStake(undefined);
      await balance.refetch();
    } catch (error) { throw new Error(readable(error)); }
    finally { setBusy(false); }
  }

  return <main id="main">
    <div className="frame dashboard">
      <BackLink />
      <div className="dashboard-head"><div><p className="eyebrow"><i className="signal" /> DAILY PREDICTION MARKET</p><h1>Market desk</h1></div>
        <div className="dashboard-connection"><span className="status-pill">{demo ? "PREVIEW" : "ARBITRUM SEPOLIA"}</span><AddNetworkButton /><ConnectWallet /></div>
      </div>
      <Tabs current={tab} onChange={(next) => { setTab(next); setPage(0); }} />
      {(!canEncrypt || notice || transaction || (wallet && !correctNetwork)) && <div className="notice" role="status">
        {!canEncrypt ? FHE_REQUIREMENT : notice || (wallet && !correctNetwork ? "Use Add Network to switch your wallet to Arbitrum Sepolia" : "")}
        {transaction && <a href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">View transaction ↗</a>}
      </div>}
      <section id="market-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === "Market" ? <div className="market-grid">
          <article className="market-card">
            {waitingForActivation && <section className="panel scheduled-round" aria-label="Scheduled questions">
              <p className="eyebrow">TODAY'S ON-CHAIN SCHEDULE</p>
              <h2>Five markets ready to activate</h2>
              <ol>{data!.scheduled.map((item) => <li key={item.id}>{item.prompt}</li>)}</ol>
              <p className="muted">New questions appear at 00:00 UTC, and anyone can open all five markets in one transaction</p>
              <button className="btn small primary" disabled={busy || invalidWallet} onClick={() => void activateToday()}>Activate today’s markets</button>
              {invalidWallet && <p className="muted">Connect a wallet on Arbitrum Sepolia to open today’s markets</p>}
            </section>}
            <div className="market-list" role="group" aria-label="Choose a market">
              {(demo ? samples : openMarkets).map((item, i) => {
                const target = "address" in item ? item.address : undefined;
                const selected = demo ? sample === i : target === market?.address;
                return <button className="market-choice" aria-pressed={selected} key={target ?? item.question}
                  onClick={() => { if (demo) setSample(i); else setSelection(target); }}>
                  <span className="mono">{String(i + 1).padStart(2, "0")}</span><span>{item.question}</span><span aria-hidden="true">↗</span>
                </button>;
              })}
            </div>
            <div className="row"><p className="eyebrow">{demo ? "ILLUSTRATIVE ROUND" : "TODAY’S ROUND"}</p>
              {market ? <MarketStatus market={market} now={now} /> : <span className="status-pill">{demo ? "Sample" : "Awaiting market"}</span>}
            </div>
            <h2>{demo ? samples[sample].question : market?.question || (snapshot.isLoading ? "Loading the round…" : "No active round")}</h2>
            {demo ? <p className="muted">This is a sample question, not a live market</p>
              : snapshot.isError ? <div className="market-error" role="status"><p className="muted">{readable(snapshot.error)}</p>
                <button className="btn small ghost" disabled={snapshot.isFetching} onClick={() => void snapshot.refetch()}>Retry connection</button></div>
              : !market ? <p className="muted">{waitingForActivation ? "Betting opens once the network confirms the round" : "No markets are open right now"}</p>
              : <details><summary>Resolution rules</summary><p className="rules muted">{market.rules}</p></details>}
            <div className="round-clock">
              <div><p className="mono muted">{demo || market ? "TIME LEFT TO BET" : "TIME UNTIL MIDNIGHT UTC"}</p><p className="timer">{now ? clock(deadline - now) : "··:··:··"}</p></div>
              <span className="mono muted">00:00 UTC</span>
            </div>
            <div className="bet-buttons">
              <button className="btn primary" disabled={noBet || busy} onClick={() => setBet({ side: true, market })}>Predict Yes <span aria-hidden="true">↗</span></button>
              <button className="btn ghost" disabled={noBet || busy} onClick={() => setBet({ side: false, market })}>Predict No <span aria-hidden="true">↘</span></button>
            </div>
            <p className="mono muted stake-note">1 to 1,000 tUSDC per bet, pick and stake encrypted</p>
            {market && wallet && correctNetwork && <div className="stake-privacy">
              <button className="btn small ghost" disabled={busy} onClick={() =>
                revealedStake?.owner === wallet && revealedStake.market === market.address ? setRevealedStake(undefined) : void revealStake()}>
                {revealedStake?.owner === wallet && revealedStake.market === market.address ? "Hide my stake" : "Reveal my stake"}
              </button>
              {revealedStake?.owner === wallet && revealedStake.market === market.address &&
                <span className="mono">Accepted: {formatUnits(revealedStake.value, 6)} tUSDC</span>}
            </div>}
          </article>
          <aside className="side-panel">
            <article className="panel"><p className="eyebrow">01 / WALLET</p><h2>Encrypted balance</h2>
              <p className="balance">{correctNetwork && revealed?.owner === wallet && revealed ? formatUnits(revealed.value, 6) : "••••••"} <span>tUSDC</span></p>
              <button className="btn small ghost" disabled={busy || invalidWallet || !data}
                onClick={() => revealed ? setRevealed(undefined) : void reveal()}>{revealed ? "Hide balance" : "Reveal balance"}</button>
              {Boolean(data && wallet && correctNetwork && market) && <button className="btn small text-btn" disabled={busy} onClick={() => void run(async () =>
                (await session(wallet)).writeContract({ chain: arbitrumSepolia, address: data!.token, abi: tokenAbi,
                  functionName: "setOperator", args: [market!.address, 0] }), "Removed this market’s permission to use your tokens")}>Revoke market operator</button>}
            </article>
            <article className="panel"><p className="eyebrow">02 / FAUCET</p><h2>Test tokens</h2>
              <p className="muted">Claim 200 tUSDC per wallet every 24 hours, with Arbitrum Sepolia ETH to pay gas</p>
              <button className="btn small ghost" disabled={busy || invalidWallet || !data || cooldown > 0} onClick={() => void getTokens()}>{cooldown > 0 ? `Refill in ${clock(cooldown)}` : "Get Test Tokens"}</button>
            </article>
          </aside>
        </div> : <div className="archive">
          <div className="row"><div><p className="eyebrow">ROUND ARCHIVE</p><h2>Past markets</h2></div></div>
          {archiveMarkets.map((round) => <ArchiveRow key={round.address} market={round} now={now} wallet={wallet}
            admin={false} adminView={false} disabled={invalidWallet || busy} run={run} client={client} />)}
          {!archiveMarkets.length && <p className="empty muted">{snapshot.isError ? readable(snapshot.error) : demo ? "This preview has no market history" : snapshot.isLoading ? "Loading past markets…" : "No markets on this page"}</p>}
          {(page > 0 || ((data?.totalHistory ?? 0) > (page + 1) * 12)) && <div className="archive-actions">
            <button className="btn small ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous page</button>
            <button className="btn small ghost" disabled={(data?.totalHistory ?? 0) <= (page + 1) * 12} onClick={() => setPage(page + 1)}>Next page</button>
          </div>}
        </div>}
      </section>
    </div>
    <MarqueeBanner />
    {bet && <BetModal side={bet.side} demo={demo} onClose={() => setBet(null)} onSubmit={place} />}
  </main>;
}
