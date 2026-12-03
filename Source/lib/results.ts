import type { Address, PublicClient } from "viem";
import { factoryAbi, marketAbi } from "./abi";
import { DAY, readMarket, type Market } from "./market";

export interface RoundResults {
  day: number;
  markets: Market[];
}

export async function loadResults(client: PublicClient, factory: Address): Promise<RoundResults | null> {
  const block = await client.getBlock();
  const base = { address: factory, abi: factoryAbi, blockNumber: block.number } as const;
  const today = block.timestamp / BigInt(DAY);
  const [count, current] = await Promise.all([
    client.readContract({ ...base, functionName: "marketCount" }),
    client.readContract({ ...base, functionName: "dayMarkets", args: [today] }),
  ]);
  const earlier = Number(count) - current.length;
  if (earlier <= 0) return null;
  const last = await client.readContract({ ...base, functionName: "markets", args: [BigInt(earlier - 1)] });
  const closesAt = await client.readContract({ address: last, abi: marketAbi, functionName: "closesAt", blockNumber: block.number });
  const day = BigInt(closesAt) / BigInt(DAY) - 1n;
  const addresses = await client.readContract({ ...base, functionName: "dayMarkets", args: [day] });
  const markets = await Promise.all(addresses.map((item) => readMarket(client, item, block.number)));
  return { day: Number(day), markets };
}
