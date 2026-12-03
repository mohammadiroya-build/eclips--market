"use client";

import { useEffect, useRef, useState } from "react";
import { parseUnits } from "viem";

export function BetModal({ side, demo, onClose, onSubmit }: {
  side: boolean; demo: boolean; onClose: () => void; onSubmit: (amount: bigint) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    if (el && typeof el.showModal === "function") el.showModal(); else el?.setAttribute("open", "");
    return () => { if (el && typeof el.close === "function") el.close(); };
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^\d{1,4}(?:\.\d{1,6})?$/.test(amount)) { setError("Enter an amount with up to six decimal places"); return; }
    const stake = parseUnits(amount, 6);
    if (stake < 1_000_000n || stake > 1_000_000_000n) { setError("Enter between 1 and 1,000 tUSDC"); return; }
    setBusy(true);
    try { await onSubmit(stake); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn’t submit your bet"); }
    finally { setBusy(false); }
  }
  return <dialog aria-labelledby="bet-title" ref={dialog} className="bet-dialog" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <div className="row"><p className="eyebrow">PLACE A BET</p><button type="button" aria-label="Close bet form" className="btn small ghost" disabled={busy} onClick={onClose}>×</button></div>
      <h2 id="bet-title">Predict {side ? "Yes" : "No"}</h2>
      <label htmlFor="stake">Stake (tUSDC)</label>
      <input id="stake" autoFocus inputMode="decimal" placeholder="0.00" value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} required />
      <div className="stake-presets">{[1, 25, 100].map((value) => <button type="button" className="btn small ghost" disabled={busy} key={value} onClick={() => setAmount(String(value))}>{value}</button>)}</div>
      <p className="muted">Bet 1 to 1,000 tUSDC, with your pick and stake encrypted in your browser</p>
      {demo && <p className="notice">This is a preview, nothing will be sent to the network</p>}
      {error && <p className="notice" role="alert">{error.replace(/\.+$/, "")}</p>}
      <button className="btn primary" disabled={busy || demo}>{busy ? "Waiting for proof or wallet…" : "Encrypt and submit"}</button>
    </form>
  </dialog>;
}
