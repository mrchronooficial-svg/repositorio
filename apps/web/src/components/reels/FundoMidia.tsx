import { cn } from "@/lib/utils";

export const classeMidia = (horizontal: boolean) =>
  cn(
    "absolute inset-x-0 top-[var(--video-topo,0px)] h-[var(--video-altura,100%)] w-full",
    horizontal ? "object-contain" : "object-cover",
  );

// Mídia quadrada ou deitada aparece inteira sobre o próprio fundo desfocado;
// a vertical ganha a continuação sob a barra do Safari (ver reels.css)
export function FundoMidia({ src, horizontal }: { src: string | null; horizontal: boolean }) {
  if (!src) return null;
  if (horizontal) {
    return (
      <img
        src={src}
        alt=""
        className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-2xl"
      />
    );
  }
  return (
    <div className="reel-continuacao" aria-hidden="true">
      <div>
        <img src={src} alt="" />
        <img src={src} alt="" />
      </div>
    </div>
  );
}
