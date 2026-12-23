import type { Metadata, Viewport } from "next";
import { Libre_Franklin } from "next/font/google";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { ThemeSync, themeBootScript } from "@/components/ThemeSync";
import { AccountProvider } from "@/lib/account";
import { StoreProvider } from "@/lib/store";

const franklin = Libre_Franklin({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-franklin",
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
    { media: "(prefers-color-scheme: dark)", color: "#191919" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={franklin.variable} suppressHydrationWarning>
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
