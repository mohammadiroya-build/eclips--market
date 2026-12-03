import { getAccount, getWalletClient } from "@wagmi/core";
import { BaseError, type Address } from "viem";
import { CHAIN_ID } from "./market";
import { wagmiConfig } from "./wagmi";

export function readable(error: unknown) {
  const message = (error instanceof BaseError ? error.shortMessage : error instanceof Error ? error.message : "")
    .split("\n")[0].trim();
  if (!message) return "Something went wrong, please try again";
  return message.length > 200 ? `${message.slice(0, 197).replace(/\s+\S*$/, "")}…` : message.replace(/\.+$/, "");
}

export async function session(expected: Address | undefined) {
  const account = getAccount(wagmiConfig);
  if (!expected || account.address !== expected || account.chainId !== CHAIN_ID || !account.connector) {
    throw new Error("Connect your wallet and switch to Arbitrum Sepolia");
  }
  const wallet = await getWalletClient(wagmiConfig, { chainId: CHAIN_ID, connector: account.connector });
  if (await wallet.getChainId() !== CHAIN_ID || wallet.account.address.toLowerCase() !== expected.toLowerCase()) {
    throw new Error("Your wallet or network changed, reconnect before trying again");
  }
  return wallet;
}
