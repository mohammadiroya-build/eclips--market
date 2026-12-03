import { createPublicClient, getAddress, http, isAddress, zeroAddress } from "viem";
import type { Address, PublicClient } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { factoryAbi, marketAbi } from "./abi";
import { arbitrumSepoliaDeployment } from "./deployment";

export const DAY = 86_400;
export const GRACE = 7 * DAY;
export const CHAIN_ID = arbitrumSepoliaDeployment.chainId;
export const RPC_URL = "https://sepolia-rollup.arbitrum.io/rpc";
export const EXPLORER = "https://sepolia.arbiscan.io";

export interface Market {
  address: Address;
  question: string;
  rules: string;
  closesAt: number;
  phase: number;
  outcome: boolean;
  poolSize: string;
  winningTotal: string;
}

export interface MarketSnapshot {
  date: string;
  day: number;
  dailyActive: boolean;
  scheduled: readonly { id: string; prompt: string; rules: string }[];
  today: Market[];
  history: Market[];
  totalHistory: number;
  factory: Address;
  token: Address;
  faucet: Address;
  owner: Address;
}

export function address(value?: string): Address | undefined {
  return value && isAddress(value) && value.toLowerCase() !== zeroAddress ? getAddress(value) : undefined;
}

export function readClient(rpc?: string) {
  return createPublicClient({
    chain: arbitrumSepolia,
    batch: { multicall: { batchSize: 1_500, wait: 12 } },
    transport: http(rpc || RPC_URL, { timeout: 12_000, retryCount: 1, batch: { batchSize: 20 } }),
  });
}

export type ReadClient = ReturnType<typeof readClient>;

export async function readMarket(client: PublicClient, address: Address, blockNumber: bigint): Promise<Market> {
  const read = <T extends "question" | "rules" | "closesAt" | "phase" | "outcome" | "poolSize" | "winningTotal">(functionName: T) =>
    client.readContract({ address, abi: marketAbi, functionName, blockNumber });
  const [question, rules, closesAt, phase, outcome, poolSize, winningTotal] = await Promise.all([
    read("question"), read("rules"), read("closesAt"), read("phase"), read("outcome"), read("poolSize"), read("winningTotal"),
  ]);
  return { address, question, rules, closesAt: Number(closesAt), phase, outcome, poolSize: String(poolSize), winningTotal: String(winningTotal) };
}

export async function loadSnapshot(client: PublicClient, factory: Address, offset = 0, size = 12): Promise<MarketSnapshot> {
  const block = await client.getBlock();
  const day = block.timestamp / BigInt(DAY);
  const base = { address: factory, abi: factoryAbi, blockNumber: block.number } as const;
  const [currentAddresses, count, token, faucet, owner, implementation, scheduled, firstDaily] = await Promise.all([
    client.readContract({ ...base, functionName: "dayMarkets", args: [day] }),
    client.readContract({ ...base, functionName: "marketCount" }),
    client.readContract({ ...base, functionName: "token" }),
    client.readContract({ ...base, functionName: "faucet" }),
    client.readContract({ ...base, functionName: "owner" }),
    client.readContract({ ...base, functionName: "implementation" }),
    client.readContract({ ...base, functionName: "dailyQuestions", args: [day] }),
    client.readContract({ ...base, functionName: "dailyMarkets", args: [day, 0n] }),
  ]);
  const configured = arbitrumSepoliaDeployment;
  if (factory === configured.factory && (
    token.toLowerCase() !== configured.token.toLowerCase() ||
    faucet.toLowerCase() !== configured.faucet.toLowerCase() ||
    implementation.toLowerCase() !== configured.implementation.toLowerCase()
  )) {
    throw new Error("The factory returned different contract addresses than this app expects");
  }
  const totalHistory = Number(count) - currentAddresses.length;
  const countPage = Math.min(size, Math.max(totalHistory - offset, 0));
  const historyAddresses = await Promise.all(Array.from({ length: countPage }, (_, i) =>
    client.readContract({ ...base, functionName: "markets", args: [BigInt(totalHistory - 1 - offset - i)] })));
  const [today, history] = await Promise.all([
    Promise.all(currentAddresses.map((item) => readMarket(client, item, block.number))),
    Promise.all(historyAddresses.map((item) => readMarket(client, item, block.number))),
  ]);
  return { date: new Date(Number(block.timestamp) * 1000).toISOString().slice(0, 10), day: Number(day),
    dailyActive: firstDaily !== zeroAddress, scheduled, today, history, totalHistory, factory, token, faucet, owner };
}
