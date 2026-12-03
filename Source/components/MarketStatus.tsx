import type { Market } from "@/lib/market";

export function MarketStatus({ market, now }: { market: Market; now: number }) {
  const phase = market.phase === 3 ? "Cancelled" : market.phase === 2 ? (market.outcome ? "Yes won" : "No won")
    : market.phase === 1 ? "Awaiting finalization" : market.closesAt <= now ? "Awaiting outcome" : "Open";
  return <span className="status-pill"><i className="signal" /> {phase}</span>;
}
