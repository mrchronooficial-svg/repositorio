"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Heart, MessageCircle, Play } from "lucide-react";
import { toast } from "sonner";
import type { ReelPublico } from "@gestaomrchrono/api/services/reels.service";
import { textoPrecoReels } from "@/lib/reels/preco";
import { cn } from "@/lib/utils";

const WHATSAPP = "5521995505427";
const INTERVALO_TOQUE_DUPLO = 260;

interface ReelSlideProps {
  post: ReelPublico;
  ativo: boolean;
  pausado: boolean;
  prioridade: boolean;
  mudo: boolean;
  aoBloquearSom: () => void;
  curtido: boolean;
  curtidas: number;
  aoCurtir: (curtido: boolean) => void;
  aoComentar: () => void;
  origem: string;
}

const compacto = new Intl.NumberFormat("pt-BR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function ReelSlide({
  post,
  ativo,
  pausado,
  prioridade,
  mudo,
  aoBloquearSom,
  curtido,
  curtidas,
  aoCurtir,
  aoComentar,
  origem,
}: ReelSlideProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressoRef = useRef<HTMLDivElement>(null);
  const toqueRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [parado, setParado] = useState(false); // pausado pelo cliente
  const [expandida, setExpandida] = useState(false);
  const [cortada, setCortada] = useState(false); // legenda não coube em uma linha
  const [horizontal, setHorizontal] = useState(false);
  const [coracao, setCoracao] = useState<{ x: number; y: number; id: number } | null>(null);

  const nome = `${post.marca} ${post.modelo}`;
  const nomeComAno = post.ano ? `${nome} (${post.ano})` : nome;
  const preco = post.preco === null ? null : textoPrecoReels(post.preco);
  const link = `${origem}/reels/${post.id}`;
  const mensagem = post.vendido
    ? `Olá! Vi no catálogo da Mr. Chrono que o ${nomeComAno} já foi vendido. Procuro um parecido.\n\n${link}`
    : `Olá! Tenho interesse no ${nomeComAno}. Vi no catálogo da Mr. Chrono.\n\n${link}`;
  const linkWhatsApp = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensagem)}`;
  const fundo = post.midiaTipo === "VIDEO" ? post.capaUrl : post.midiaUrl;
  const detalhes = [
    post.tamanhoCaixa && `${post.tamanhoCaixa.toLocaleString("pt-BR")} mm`,
    post.materialCaixa,
  ].filter(Boolean);

  // Ao sair da tela, o vídeo volta ao início para a próxima passagem
  useEffect(() => {
    if (ativo) return;
    setParado(false);
    setExpandida(false);
    if (videoRef.current) videoRef.current.currentTime = 0;
  }, [ativo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = mudo;
    if (!ativo || parado || pausado) {
      video.pause();
      return;
    }
    video.play().catch((erro: unknown) => {
      // O navegador pode recusar som sem interação: continua sem som
      if (erro instanceof DOMException && erro.name === "NotAllowedError" && !video.muted) {
        aoBloquearSom();
      }
    });
    // aoBloquearSom não muda o estado de reprodução
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativo, parado, pausado, mudo]);

  useEffect(
    () => () => {
      if (toqueRef.current) clearTimeout(toqueRef.current);
    },
    [],
  );

  // Um toque pausa; dois toques curtem
  const aoTocar = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (toqueRef.current) {
      clearTimeout(toqueRef.current);
      toqueRef.current = null;
      const area = e.currentTarget.getBoundingClientRect();
      setCoracao({ x: e.clientX - area.left, y: e.clientY - area.top, id: Date.now() });
      if (!curtido) aoCurtir(true);
      return;
    }
    toqueRef.current = setTimeout(() => {
      toqueRef.current = null;
      if (post.midiaTipo === "VIDEO") setParado((p) => !p);
    }, INTERVALO_TOQUE_DUPLO);
  };

  const compartilhar = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${nomeComAno} — Mr. Chrono`, url: link });
        return;
      } catch (erro) {
        if (erro instanceof DOMException && erro.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  const classeMidia = cn(
    "absolute inset-x-0 top-[var(--video-topo,0px)] h-[var(--video-altura,100%)] w-full",
    horizontal ? "object-contain" : "object-cover",
  );

  return (
    <article className="absolute inset-0 select-none" aria-label={nomeComAno}>
      {/* Mídia quadrada ou deitada aparece inteira sobre o próprio fundo desfocado */}
      {horizontal && fundo && (
        <img
          src={fundo}
          alt=""
          className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-2xl"
        />
      )}
      {post.midiaTipo === "VIDEO" ? (
        <video
          ref={videoRef}
          src={post.midiaUrl}
          poster={post.capaUrl ?? undefined}
          className={classeMidia}
          muted
          loop
          playsInline
          preload="auto"
          onLoadedMetadata={(e) =>
            setHorizontal(e.currentTarget.videoWidth / e.currentTarget.videoHeight > 0.8)
          }
          onTimeUpdate={(e) => {
            const { currentTime, duration } = e.currentTarget;
            if (progressoRef.current && duration) {
              progressoRef.current.style.transform = `scaleX(${currentTime / duration})`;
            }
          }}
        />
      ) : (
        <img
          // Foto em cache pode terminar de carregar antes do onLoad ser ligado
          ref={(img) => {
            if (img?.complete && img.naturalWidth) {
              setHorizontal(img.naturalWidth / img.naturalHeight > 0.8);
            }
          }}
          src={post.midiaUrl}
          alt={nomeComAno}
          fetchPriority={prioridade ? "high" : "auto"}
          draggable={false}
          className={classeMidia}
          onLoad={(e) =>
            setHorizontal(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight > 0.8)
          }
        />
      )}

      {!horizontal && fundo && (
        <div className="reel-continuacao" aria-hidden="true">
          <div>
            <img src={fundo} alt="" />
            <img src={fundo} alt="" />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={aoTocar}
        aria-label={
          post.midiaTipo === "VIDEO"
            ? parado
              ? "Reproduzir vídeo"
              : "Pausar vídeo"
            : `Foto de ${nomeComAno}`
        }
        className="absolute inset-0 touch-manipulation outline-none"
      >
        {parado && (
          <Play className="absolute top-1/2 left-1/2 size-16 -translate-1/2 fill-white/80 text-transparent" />
        )}
        {coracao && (
          <Heart
            key={coracao.id}
            onAnimationEnd={() => setCoracao(null)}
            className="reel-coracao pointer-events-none absolute size-24 fill-red-500 text-red-500"
            style={{ left: coracao.x - 48, top: coracao.y - 48 }}
          />
        )}
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 reel-rodape px-4 pt-28 pb-[calc(var(--barra-base,0px)+max(1rem,env(safe-area-inset-bottom)))]">
        <div className="flex items-end gap-4">
          <div className="min-w-0 flex-1">
            {post.vendido && (
              <span className="mb-3 inline-block rounded-md bg-red-600 px-2.5 py-1 text-sm font-semibold">
                Vendido
              </span>
            )}
            <div className="flex items-center gap-3">
              <img src="/logo-mrchrono.webp" alt="" className="size-8 rounded-full" />
              <span className="text-sm font-semibold">@MrChrono</span>
            </div>

            <h2 className="mt-2.5 text-sm font-semibold">{nomeComAno}</h2>
            {detalhes.length > 0 && (
              <p className="text-sm text-white/75">{detalhes.join(", ")}</p>
            )}
            {preco ? (
              <p className="mt-1.5 tabular-nums">
                <span className="block text-base font-semibold">{preco.parcelado}</span>
                <span className="block text-xs text-white/75">{preco.aVista}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-sm">Consulte o valor</p>
            )}

            {post.legenda && (
              <button
                type="button"
                onClick={() => setExpandida(!expandida)}
                aria-expanded={expandida}
                className={cn(
                  "pointer-events-auto mt-1.5 w-full text-left text-sm",
                  expandida
                    ? "block max-h-[35dvh] overflow-y-auto overscroll-contain whitespace-pre-line"
                    : "flex",
                )}
              >
                {expandida ? (
                  post.legenda
                ) : (
                  <>
                    <span
                      ref={(el) => {
                        if (el) setCortada(el.scrollWidth > el.clientWidth);
                      }}
                      className="truncate"
                    >
                      {post.legenda}
                    </span>
                    {cortada && <span className="shrink-0 pl-1 text-white/60">mais</span>}
                  </>
                )}
              </button>
            )}
          </div>

          <div className="pointer-events-auto -mr-[calc(var(--spacing)*3.375)] -mb-3.5 flex flex-col items-center">
            <Acao
              rotulo={curtido ? "Descurtir" : "Curtir"}
              valor={curtidas > 0 ? compacto.format(curtidas) : null}
              pressionado={curtido}
              onClick={() => aoCurtir(!curtido)}
            >
              <Heart
                className={cn(
                  "size-6 transition-transform duration-200",
                  curtido && "scale-110 fill-red-500 text-red-500",
                )}
              />
            </Acao>
            <Acao
              rotulo="Comentários"
              valor={post.comentarios > 0 ? compacto.format(post.comentarios) : null}
              onClick={aoComentar}
            >
              <MessageCircle className="size-6 -scale-x-100" />
            </Acao>
            <Acao rotulo="Compartilhar" valor={null} onClick={compartilhar}>
              <IconeEnviar className="size-6" />
            </Acao>
          </div>
        </div>

        <a
          href={linkWhatsApp}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "pointer-events-auto mt-3 flex h-11 items-center justify-between rounded-lg px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white",
            "bg-white/20 text-white backdrop-blur-md",
            // Como nos anúncios do Instagram: o botão acende depois de um instante
            ativo && "reel-cta",
          )}
        >
          {post.vendido ? "Quero um parecido" : "Tenho interesse"}
          <ChevronRight className="size-4" />
        </a>
      </div>

      {post.midiaTipo === "VIDEO" && (
        <div className="absolute inset-x-4 bottom-[calc(var(--barra-base,0px)+var(--spacing)*1.5)] h-0.5 overflow-hidden rounded-full bg-white/20">
          <div ref={progressoRef} className="h-full origin-left scale-x-0 bg-white" />
        </div>
      )}
    </article>
  );
}

// Aviãozinho no formato usado pelas redes sociais
function IconeEnviar({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.5 3.5h-19l7.3 6.9 3 10.1z" />
      <path d="M21.5 3.5 9.8 10.4" />
    </svg>
  );
}

function Acao({
  rotulo,
  valor,
  pressionado,
  onClick,
  children,
}: {
  rotulo: string;
  valor: string | null; // sem número, aparece só o ícone
  pressionado?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={rotulo}
      aria-pressed={pressionado}
      className={cn(
        "flex w-12 flex-col items-center gap-1 rounded-lg outline-none drop-shadow transition-transform active:scale-90 focus-visible:ring-2 focus-visible:ring-white",
        valor ? "py-2.5" : "py-3.5",
      )}
    >
      {children}
      {valor && <span className="text-xs tabular-nums">{valor}</span>}
    </button>
  );
}
