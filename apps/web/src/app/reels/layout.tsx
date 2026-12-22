import type { Metadata, Viewport } from "next";
import "./reels.css";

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
      className="reels-pagina bg-black text-white"
      style={{ fontFamily: FONTE_DO_APARELHO }}
    >
      {children}
    </div>
  );
}
