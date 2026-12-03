"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { WagmiProvider } from "wagmi";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { wagmiConfig } from "@/lib/wagmi";
import { Logo } from "./Logo";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function Shell({ children }: { children: ReactNode }) {
  const [query] = useState(() => new QueryClient());
  return <WagmiProvider config={wagmiConfig} reconnectOnMount={false}>
    <QueryClientProvider client={query}>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="frame nav">
          <Logo />
          <nav className="nav-links" aria-label="Main navigation">
            <Link href="/" prefetch={false}>Home</Link>
            <Link href="/dashboard/" prefetch={false}>Market</Link>
            <Link href="/results/" prefetch={false}>Results</Link>
            <Link href="/admin/" prefetch={false} className="nav-admin">Admin <span aria-hidden="true">↗</span></Link>
          </nav>
          <div className="nav-actions"><ThemeSwitcher /></div>
        </div>
      </header>
      {children}
      <footer className="frame footer">
        <span>ECLIPS MARKET <span className="muted"> / TESTNET</span></span>
        <nav aria-label="Resources"><a href="https://docs.fhenix.io/" target="_blank" rel="noreferrer">Fhenix docs ↗</a></nav>
      </footer>
    </QueryClientProvider>
  </WagmiProvider>;
}
