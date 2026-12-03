import Link from "next/link";
import { AnimatedHero } from "@/components/AnimatedHero";
import { MarqueeBanner } from "@/components/MarqueeBanner";

export default function Home() {
  return <main id="main">
    <section className="frame hero">
      <div className="hero-copy">
        <p className="eyebrow"><i className="signal" /> ARBITRUM SEPOLIA TESTNET</p>
        <h1>Predict in<br /> <span>private</span></h1>
        <p className="hero-description">Five crypto questions a day, with your pick and stake encrypted while betting is open</p>
        <div className="hero-actions"><Link className="btn primary" href="/dashboard/" prefetch={false}>See today’s markets <span aria-hidden="true">↗</span></Link>
          <Link className="btn ghost" href="/results/" prefetch={false}>Yesterday’s results</Link></div>
      </div>
      <AnimatedHero />
    </section>
    <MarqueeBanner />
    <section className="frame explainer">
      <div><p className="eyebrow">THE DAILY ROUND</p><h2>What stays private?</h2></div>
      <dl>
        <div><dt>While betting is open</dt><dd>Your wallet address is public, but your pick and stake stay encrypted</dd></div>
        <div><dt>After settlement</dt><dd>The result and pool totals are public, though in a small pool those totals may give away individual bets</dd></div>
        <div><dt>On this testnet</dt><dd>Bet with free tUSDC and pay gas with Arbitrum Sepolia ETH, with no real money at stake</dd></div>
      </dl>
    </section>
  </main>;
}
