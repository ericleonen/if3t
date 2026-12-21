import type { Metadata } from "next";
import { Libre_Franklin } from "next/font/google";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { StoreProvider } from "@/lib/store";

const franklin = Libre_Franklin({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-franklin",
});

export const metadata: Metadata = {
  title: "Q",
  description: "Cues for mathematics.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={franklin.variable}>
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
