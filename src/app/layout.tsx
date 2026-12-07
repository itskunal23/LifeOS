import { FlagPolyfill } from "@/components/flag-polyfill";
import type { Metadata, Viewport } from "next";
import { Nunito, Shantell_Sans } from "next/font/google";
import "./globals.css";

// A storybook pair: Shantell Sans is hand lettering for names, titles and the narration;
// Nunito's rounded letters carry everything else and stay readable at small sizes.
const hand = Shantell_Sans({ subsets: ["latin"], variable: "--font-shantell", display: "swap" });
const body = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: { default: "LifeOS", template: "%s | LifeOS" },
  description: "A life simulation that starts at eighteen. Make your choices hour by hour and see where your life goes.",
  appleWebApp: { title: "LifeOS", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // "cover" lets the page reach under the notch and home indicator; layouts pad with safe-area insets.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff6e3" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1730" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${hand.variable} ${body.variable}`}>
      <body className="min-h-dvh bg-bg text-ink">
        <FlagPolyfill />
        {children}
      </body>
    </html>
  );
}
