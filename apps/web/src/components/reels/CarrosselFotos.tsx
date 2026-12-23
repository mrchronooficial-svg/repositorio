"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { classeMidia, FundoMidia } from "./FundoMidia";

interface CarrosselFotosProps {
  fotos: string[];
  nome: string;
  ativo: boolean;
  pausado: boolean;
  prioridade: boolean;
  atual: number;
  aoMudar: (indice: number) => void;
  aoTocar: (e: React.MouseEvent<HTMLElement>) => void;
}

// Arrastar para o lado troca a foto; para cima e para baixo, o feed troca de relógio.
export function CarrosselFotos({
  fotos,
  nome,
  ativo,
  pausado,
  prioridade,
  atual,
  aoMudar,
  aoTocar,
}: CarrosselFotosProps) {
  const trilhoRef = useRef<HTMLDivElement>(null);
  const varias = fotos.length > 1;

  const irPara = useCallback((indice: number) => {
    const trilho = trilhoRef.current;
    trilho?.scrollTo({ left: indice * trilho.clientWidth, behavior: "smooth" });
  }, []);

  // Ao sair da tela, volta à primeira foto para a próxima passagem
  useEffect(() => {
    if (!ativo) trilhoRef.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [ativo]);

  useEffect(() => {
    if (!ativo || pausado || !varias) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") irPara(atual + 1);
      if (e.key === "ArrowLeft") irPara(atual - 1);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [ativo, pausado, varias, atual, irPara]);

  return (
    <>
      <div
        ref={trilhoRef}
        role="group"
        aria-label={varias ? `${fotos.length} fotos de ${nome}` : `Foto de ${nome}`}
        onClick={aoTocar}
        onScroll={(e) => {
          const { scrollLeft, clientWidth } = e.currentTarget;
          const indice = Math.round(scrollLeft / clientWidth);
          if (indice !== atual) aoMudar(indice);
        }}
        className="absolute inset-0 flex touch-manipulation snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {fotos.map((url, i) => (
          <div key={i} className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden">
            <Foto
              src={url}
              alt={varias ? `${nome}, foto ${i + 1} de ${fotos.length}` : nome}
              prioridade={prioridade && i === 0}
              // As seguintes só baixam quando o cliente chega neste relógio
              carregar={i === 0 || (ativo && i <= atual + 1)}
            />
          </div>
        ))}
      </div>

      {varias && (
        <>
          <p className="pointer-events-none absolute top-[calc(var(--barra-topo,0px)+max(0.5rem,env(safe-area-inset-top)))] right-4 z-10 flex h-11 items-center">
            <span className="rounded-full bg-black/50 px-2.5 py-1 text-xs font-medium tabular-nums">
              {atual + 1}/{fotos.length}
            </span>
          </p>
          {atual > 0 && (
            <Seta lado="esquerda" onClick={() => irPara(atual - 1)} />
          )}
          {atual < fotos.length - 1 && <Seta lado="direita" onClick={() => irPara(atual + 1)} />}
        </>
      )}
    </>
  );
}

function Foto({
  src,
  alt,
  prioridade,
  carregar,
}: {
  src: string;
  alt: string;
  prioridade: boolean;
  carregar: boolean;
}) {
  const [horizontal, setHorizontal] = useState(false);
  const [pedida, setPedida] = useState(carregar);
  if (carregar && !pedida) setPedida(true); // depois de baixada, a foto continua
  if (!pedida) return null;

  const medir = (img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth) {
      setHorizontal(img.naturalWidth / img.naturalHeight > 0.8);
    }
  };
  return (
    <>
      {horizontal && <FundoMidia src={src} horizontal />}
      <img
        // Foto em cache pode terminar de carregar antes do onLoad ser ligado
        ref={medir}
        src={src}
        alt={alt}
        fetchPriority={prioridade ? "high" : "auto"}
        draggable={false}
        className={classeMidia(horizontal)}
        onLoad={(e) => medir(e.currentTarget)}
      />
      {!horizontal && <FundoMidia src={src} horizontal={false} />}
    </>
  );
}

// Só com mouse: no celular, o gesto de arrastar basta
function Seta({ lado, onClick }: { lado: "esquerda" | "direita"; onClick: () => void }) {
  const Icone = lado === "esquerda" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={lado === "esquerda" ? "Foto anterior" : "Próxima foto"}
      className={`absolute top-[42%] hidden size-9 items-center justify-center rounded-full bg-black/40 outline-none hover:bg-black/60 focus-visible:ring-2 focus-visible:ring-white [@media(hover:hover)]:flex ${lado === "esquerda" ? "left-3" : "right-3"}`}
    >
      <Icone className="size-5" />
    </button>
  );
}
