import type { Metadata, Viewport } from "next";
import { DM_Mono, Funnel_Display, Funnel_Sans } from "next/font/google";
import { FxLayer } from "@/components/fx-layer";
import "./globals.css";

// The landing page's pairing (Funnel Display and Funnel Sans, DM Mono for figures). next/font
// downloads these at build time and serves them from this origin: no runtime requests to Google.
const funnelDisplay = Funnel_Display({ subsets: ["latin"], variable: "--font-funnel-display", display: "swap" });
const funnelSans = Funnel_Sans({ subsets: ["latin"], variable: "--font-funnel-sans", display: "swap" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "LifeOS: personal day planner", template: "%s · LifeOS" },
  description: "Plan tasks and time blocks, track habits, link work to goals and run focus sessions. No account; your plan stays on your device.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f5",
  colorScheme: "light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${funnelDisplay.variable} ${funnelSans.variable} ${dmMono.variable}`}>
      <body>
        {children}
        <FxLayer />
      </body>
    </html>
  );
}
