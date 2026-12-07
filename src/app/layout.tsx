import { FlagPolyfill } from "@/components/flag-polyfill";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LifeOS", template: "%s | LifeOS" },
  description: "A life simulation that starts at eighteen. Make your choices hour by hour and see where your life goes.",
  appleWebApp: { title: "LifeOS", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  // "cover" lets the page reach under the notch and home indicator; layouts pad with safe-area insets.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-bg text-ink">
        <FlagPolyfill />
        {children}
      </body>
    </html>
  );
}
