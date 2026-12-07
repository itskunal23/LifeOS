import { FlagPolyfill } from "@/components/flag-polyfill";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Sora } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap" });

export const metadata: Metadata = {
  title: { default: "LifeOS", template: "%s | LifeOS" },
  description: "A life simulation that starts at eighteen. Make your choices hour by hour and see where your life goes.",
};

export const viewport: Viewport = {
  themeColor: "#0d1b2e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${sora.variable}`}>
      <body className="min-h-dvh bg-bg text-ink">
        <FlagPolyfill />
        {children}
      </body>
    </html>
  );
}
