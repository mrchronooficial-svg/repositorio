"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Volume2, VolumeX, Watch } from "lucide-react";
import { toast } from "sonner";
import type { ReelPublico } from "@gestaomrchrono/api/services/reels.service";
import { gravarCurtidos, lerCurtidos, obterVisitanteId } from "@/lib/reels/visitante";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import { ComentariosSheet } from "./ComentariosSheet";
import { LogoInstachrono } from "./LogoInstachrono";
import { ReelSlide } from "./ReelSlide";

interface ReelsFeedProps {
  posts: ReelPublico[];
  origem: string;
  telaCheia: boolean; // vídeo atrás das barras do Safari (ver reels.css)
}

const LOTE = 10;

export function ReelsFeed({ posts, origem, telaCheia }: ReelsFeedProps) {
  const feedRef = useRef<HTMLDivElement>(null);
  // Os comentários abrem dentro do feed para herdar as fontes desta página
  const [raiz, setRaiz] = useState<HTMLElement | null>(null);
  const [ativo, setAtivo] = useState(0);
  // Scroll infinito: a lista só cresce e o post exibido é `indice % posts.length`,
  // então depois da última peça vem a primeira, sem saltos na rolagem.
  const [total, setTotal] = useState(posts.length > 1 ? LOTE : posts.length);
  const [mudo, setMudo] = useState(true);
  const [comentando, setComentando] = useState<ReelPublico | null>(null);
  const [curtidos, setCurtidos] = useState<Set<string>>(new Set());
  const [ajusteCurtidas, setAjusteCurtidas] = useState<Record<string, number>>({});

  useEffect(() => setCurtidos(lerCurtidos()), []);

  // Conta a abertura da página uma única vez (ver o contador na aba Catálogo Reels)
  const { mutate: registrarAcesso } = useMutation(trpc.reels.registrarAcesso.mutationOptions());
  const acessoRegistrado = useRef(false);
  useEffect(() => {
    if (acessoRegistrado.current) return;
    acessoRegistrado.current = true;
    registrarAcesso({ visitanteId: obterVisitanteId() });
  }, [registrarAcesso]);

  // Em tela cheia quem rola é o documento; nos demais casos, a área do feed
  const medir = useCallback(() => {
    const feed = feedRef.current;
    const altura = feed?.querySelector<HTMLElement>(".reel-post")?.offsetHeight;
    if (!feed || !altura) return null;
    const topo = telaCheia ? -feed.getBoundingClientRect().top : feed.scrollTop;
    return { altura, indice: Math.max(0, Math.floor(topo / altura + (telaCheia ? 0.45 : 0.5))) };
  }, [telaCheia]);

  const aoRolar = () => {
    const indice = medir()?.indice;
    if (indice === undefined || indice === ativo) return;
    setAtivo(indice);
    if (posts.length > 1 && indice >= total - 5) setTotal(total + LOTE);
  };

  const irPara = useCallback((passo: 1 | -1) => {
    const medida = medir();
    if (!medida) return;
    feedRef.current
      ?.querySelectorAll(".reel-parada")
      [medida.indice + passo]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [medir]);

  const aoRolarRef = useRef(aoRolar);
  aoRolarRef.current = aoRolar;
  useEffect(() => {
    if (!telaCheia) return;
    const rolar = () => aoRolarRef.current();
    history.scrollRestoration = "manual";
    feedRef.current?.querySelector(".reel-parada")?.scrollIntoView({ block: "start" });
    window.addEventListener("scroll", rolar, { passive: true });
    return () => {
      history.scrollRestoration = "auto";
      window.removeEventListener("scroll", rolar);
    };
  }, [telaCheia]);

  useEffect(() => {
    if (comentando) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      irPara(e.key === "ArrowDown" ? 1 : -1);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [comentando, irPara]);

  const { mutate: enviarCurtida } = useMutation(trpc.reels.curtir.mutationOptions());

  const aplicarCurtida = useCallback((postId: string, curtido: boolean) => {
    setCurtidos((atual) => {
      const novo = new Set(atual);
      if (curtido) novo.add(postId);
      else novo.delete(postId);
      gravarCurtidos(novo);
      return novo;
    });
    setAjusteCurtidas((atual) => ({
      ...atual,
      [postId]: (atual[postId] ?? 0) + (curtido ? 1 : -1),
    }));
  }, []);

  const definirCurtida = useCallback(
    (postId: string, curtido: boolean) => {
      aplicarCurtida(postId, curtido);
      enviarCurtida(
        { postId, visitanteId: obterVisitanteId(), curtido },
        {
          onError: (erro) => {
            aplicarCurtida(postId, !curtido);
            toast.error(erro.message);
          },
        },
      );
    },
    [aplicarCurtida, enviarCurtida],
  );

  if (posts.length === 0) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-3 px-8 text-center">
        <Watch className="size-9 text-white/50" strokeWidth={1.5} />
        <h1 className="text-lg font-semibold">Novos relógios em breve</h1>
        <p className="max-w-xs text-sm text-white/60">
          Estamos preparando as próximas peças. Volte daqui a pouco.
        </p>
      </main>
    );
  }

  const postAtivo = posts[ativo % posts.length];
  const cabecalho = (post: ReelPublico | undefined) => (
    <Cabecalho
      temSom={post?.midiaTipo === "VIDEO"}
      mudo={mudo}
      aoAlternarSom={() => setMudo(!mudo)}
      condicaoNatal={post?.condicaoNatal ?? false}
    />
  );

  return (
    <main
      ref={setRaiz}
      className={cn(
        "reel-escala relative flex justify-center bg-black",
        telaCheia ? "reel-tela-cheia" : "h-dvh overflow-hidden",
      )}
    >
      <div className="relative h-full w-full sm:max-w-[calc(100dvh*9/16)]">
        <div
          ref={feedRef}
          onScroll={telaCheia ? undefined : aoRolar}
          className={cn(
            !telaCheia &&
              "h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          )}
        >
          {Array.from({ length: total }, (_, i) => {
            const post = posts[i % posts.length];
            return (
              <section
                key={i}
                className="reel-post relative h-full snap-start snap-always overflow-hidden"
                aria-hidden={i !== ativo}
                inert={i !== ativo}
              >
                <div className="reel-parada h-full w-0" aria-hidden="true" />
                {/* Só o post atual e os vizinhos existem na página */}
                {post && Math.abs(i - ativo) <= 1 && (
                  <ReelSlide
                    post={post}
                    ativo={i === ativo}
                    pausado={comentando !== null}
                    prioridade={i === 0}
                    mudo={mudo}
                    aoBloquearSom={() => setMudo(true)}
                    curtido={curtidos.has(post.id)}
                    curtidas={post.curtidas + (ajusteCurtidas[post.id] ?? 0)}
                    aoCurtir={(curtido) => definirCurtida(post.id, curtido)}
                    aoComentar={() => setComentando(post)}
                    origem={origem}
                  />
                )}
                {telaCheia && Math.abs(i - ativo) <= 1 && cabecalho(post)}
              </section>
            );
          })}
        </div>

        {!telaCheia && cabecalho(postAtivo)}
      </div>

      {posts.length > 1 && (
        <nav className="absolute top-1/2 right-6 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
          <button
            type="button"
            onClick={() => irPara(-1)}
            disabled={ativo === 0}
            aria-label="Relógio anterior"
            className="flex size-12 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20 disabled:opacity-30"
          >
            <ChevronUp className="size-6" />
          </button>
          <button
            type="button"
            onClick={() => irPara(1)}
            aria-label="Próximo relógio"
            className="flex size-12 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
          >
            <ChevronDown className="size-6" />
          </button>
        </nav>
      )}

      <ComentariosSheet
        post={comentando}
        container={raiz}
        aoFechar={() => setComentando(null)}
      />
    </main>
  );
}

function Cabecalho({
  temSom,
  mudo,
  aoAlternarSom,
  condicaoNatal,
}: {
  condicaoNatal: boolean; // botão do post na aba Catálogo Reels: gorro e pílula
  temSom: boolean;
  mudo: boolean;
  aoAlternarSom: () => void;
}) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/50 to-transparent px-4 pt-[calc(var(--barra-topo,0px)+max(0.5rem,env(safe-area-inset-top)))] pb-8">
      <div className="flex flex-col items-start">
        <div className="flex h-11 items-center">
          <LogoInstachrono className="h-6.5 w-auto" gorro={condicaoNatal} />
        </div>
        {/* Logo abaixo do nome do relógio, que faz parte do vídeo e termina a uns 12,5%
            da altura dele */}
        {condicaoNatal && (
          <span className="absolute top-[calc(var(--video-topo,0px)+var(--video-altura,100dvh)*0.135)] rounded-full bg-red-700 px-2.5 py-1 text-[0.6875rem] leading-none font-semibold whitespace-nowrap text-white">
            Condição Natal
          </span>
        )}
      </div>
      {temSom && (
        <button
          type="button"
          onClick={aoAlternarSom}
          aria-label={mudo ? "Ativar som" : "Desativar som"}
          className="pointer-events-auto -mr-2 flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {mudo ? <VolumeX className="size-6" /> : <Volume2 className="size-6" />}
        </button>
      )}
    </header>
  );
}
