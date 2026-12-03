import { createConfig, http, injected } from "@wagmi/core";
import { arbitrumSepolia } from "wagmi/chains";
import { RPC_URL } from "./market";

export const rpc = process.env.NEXT_PUBLIC_RPC_URL || RPC_URL;
export const wagmiConfig = createConfig({
  chains: [arbitrumSepolia],
  connectors: [injected({ shimDisconnect: false })],
  storage: null,
  // Wagmi's SSR hydration expects a persist store; this app intentionally has none.
  ssr: false,
  transports: { [arbitrumSepolia.id]: http(rpc) },
});
