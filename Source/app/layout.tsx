import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eclips Market | Confidential Prediction Market",
  description: "Five daily crypto markets on Arbitrum Sepolia, with picks and stakes encrypted by Fhenix CoFHE",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" data-theme="dark"><body><Shell>{children}</Shell></body></html>;
}
