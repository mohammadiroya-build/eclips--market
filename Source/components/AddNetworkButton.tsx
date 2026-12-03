"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { EXPLORER, RPC_URL } from "@/lib/market";

type Provider = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };

export function AddNetworkButton() {
  const { connector } = useAccount();
  const [notice, setNotice] = useState("");
  async function add() {
    setNotice("");
    try {
      const provider = (connector ? await connector.getProvider() : (window as Window & { ethereum?: Provider }).ethereum) as Provider | undefined;
      if (!provider) { setNotice("Open this page in a browser with a wallet"); return; }
      const chainId = "0x66eee";
      try {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
      } catch (error) {
        const e = error as { code?: number; data?: { originalError?: { code?: number } } };
        if (e.code !== 4902 && e.data?.originalError?.code !== 4902) throw error;
        await provider.request({ method: "wallet_addEthereumChain", params: [{
          chainId, chainName: "Arbitrum Sepolia", nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
          rpcUrls: [RPC_URL], blockExplorerUrls: [EXPLORER],
        }] });
      }
      setNotice("Arbitrum Sepolia is available in your wallet");
    } catch { setNotice("Couldn’t switch networks, so check your wallet and try again"); }
  }
  return <div className="network-control">
    <button className="btn small ghost" onClick={add}>Add Network</button>
    {notice && <div className="wallet-popover" role="status">{notice}<button aria-label="Dismiss network notice" onClick={() => setNotice("")}>×</button></div>}
  </div>;
}
