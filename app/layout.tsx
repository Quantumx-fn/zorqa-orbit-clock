import type { Metadata, Viewport } from "next";
import { Jost, Source_Serif_4 } from "next/font/google";
import "./globals.css";

const SITE = "https://orbit.zorqa.space";
const OG_ALT = "Orbit Clock by Zorqa. How many of today's satellites will still be flying when today's encryption is retired.";

/** Jost follows Futura, the face on the Apollo 11 plaque. Used for headlines, numbers and controls. */
const display = Jost({ subsets: ["latin"], variable: "--font-display", display: "swap" });
/** Source Serif 4 for reading text. */
const text = Source_Serif_4({ subsets: ["latin"], variable: "--font-text", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Orbit Clock by Zorqa", template: "%s, Orbit Clock" },
  description:
    "Every active satellite in orbit, and how many will still be flying when today's public key encryption is retired. Live from open data.",
  openGraph: {
    title: "Orbit Clock by Zorqa",
    description: "Every active satellite in orbit, and how many will still be flying when today's encryption is retired.",
    url: SITE,
    siteName: "Orbit Clock",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: OG_ALT }],
  },
  twitter: { card: "summary_large_image", site: "@zorqaSpace", images: [{ url: "/og.png", alt: OG_ALT }] },
};

export const viewport: Viewport = { themeColor: "#0a1530", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
