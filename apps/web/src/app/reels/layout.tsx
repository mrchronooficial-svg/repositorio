import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond } from "next/font/google";
import "./reels.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-cormorant",
  display: "swap",
});

// Como no Instagram, os textos usam a fonte do próprio aparelho
const FONTE_DO_APARELHO =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const metadata: Metadata = {
  title: "@MrChrono — Relógios vintage",
  description: "Veja os relógios vintage disponíveis na Mr. Chrono.",
  openGraph: {
    title: "@MrChrono — Relógios vintage",
    description: "Veja os relógios vintage disponíveis na Mr. Chrono.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function ReelsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${cormorant.variable} bg-black text-white`}
      style={{ fontFamily: FONTE_DO_APARELHO }}
    >
      {children}
    </div>
  );
}
