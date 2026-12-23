import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { ThemeSync, themeBootScript } from "@/components/ThemeSync";
import { AccountProvider } from "@/lib/account";
import { StoreProvider } from "@/lib/store";

// Geist, bundled (SIL OFL, see app/fonts) so builds never depend on a font CDN.
const sans = localFont({
  src: [
    { path: "./fonts/Geist-latin-wght.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/Geist-latin-wght-italic.woff2", weight: "100 900", style: "italic" },
  ],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "if3t",
  description: "If this, then that. Cues for mathematics.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#161618" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={sans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>
        <AccountProvider cloud={!!process.env.DATABASE_URL}>
          <StoreProvider>
            <ThemeSync />
            <Shell>{children}</Shell>
          </StoreProvider>
        </AccountProvider>
      </body>
    </html>
  );
}
