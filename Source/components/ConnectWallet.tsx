"use client";

import { useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";

export function ConnectWallet({ compact = false }: { compact?: boolean }) {
  const { address, isConnected } = useAccount();
  const { connectors, connectAsync, isPending, reset } = useConnect();
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const choices = connectors.length > 1 ? connectors.filter((item) => item.id !== "injected") : connectors;
  if (isConnected && address) {
    return <div className="wallet-connected">
      {!compact && <code title={address}>{address.slice(0, 6)}…{address.slice(-4)}</code>}
      <button className="btn small ghost" onClick={() => { disconnect(); reset(); setOpen(false); setNotice(""); }}>Disconnect</button>
    </div>;
  }
  return <div className="network-control">
    <button className={`btn small ${compact ? "primary" : "ghost"}`} aria-expanded={open} onClick={() => { setOpen(!open); setNotice(""); }}>Connect wallet</button>
    {open && <div className="wallet-popover" role="group" aria-label="Wallet options">
      <strong>Choose a browser wallet</strong>
      {choices.map((item) => <button key={item.uid} className="btn small ghost" disabled={isPending} onClick={async () => {
        try {
          setNotice("");
          await connectAsync({ connector: item });
          setOpen(false);
        } catch { setNotice("Unlock your wallet and try again, or open this site in your wallet’s browser on mobile"); }
      }}>{item.id === "injected" ? "Browser wallet" : item.name}</button>)}
      {notice && <small role="status">{notice}</small>}
    </div>}
  </div>;
}
