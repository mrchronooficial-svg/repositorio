"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, ExternalLink, Link2, Loader2, PackagePlus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AcessosAoVivo } from "@/components/reels-admin/AcessosAoVivo";
import { ComentariosAdmin } from "@/components/reels-admin/ComentariosAdmin";
import { ImportarDialog } from "@/components/reels-admin/ImportarDialog";
import { PostCard } from "@/components/reels-admin/PostCard";
import { PostDialog } from "@/components/reels-admin/PostDialog";
import type { PostAdmin } from "@/components/reels-admin/tipos";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";

type Aba = "posts" | "comentarios";

export function CatalogoReelsPage() {
  const queryClient = useQueryClient();
  const [aba, setAba] = useState<Aba>("posts");
  const [importando, setImportando] = useState(false);
  // "novo" abre o formulário vazio
  const [editando, setEditando] = useState<PostAdmin | "novo" | null>(null);

  const [arrastado, setArrastado] = useState<string | null>(null);
  const [destino, setDestino] = useState<{ id: string; lado: "antes" | "depois" } | null>(null);

  const posts = useQuery(trpc.reelsAdmin.listar.queryOptions());
  const comentarios = useQuery(trpc.reelsAdmin.listarComentarios.queryOptions());
  const vendidosOcultos = useQuery(trpc.reelsAdmin.vendidosOcultos.queryOptions());
  const pendentes = comentarios.data?.filter((c) => !c.aprovado).length ?? 0;
  const noAr = posts.data?.filter((p) => p.publicado && !p.foraDoFeed).length ?? 0;

  const opcoes = {
    onSettled: () => queryClient.invalidateQueries(trpc.reelsAdmin.pathFilter()),
    onError: (erro: { message: string }) => {
      toast.error(erro.message);
    },
  };
  const publicar = useMutation(trpc.reelsAdmin.publicar.mutationOptions(opcoes));
  const condicaoNatal = useMutation(
    trpc.reelsAdmin.condicaoNatal.mutationOptions({
      ...opcoes,
      // Muda na hora, para desligar vários posts em sequência sem esperar
      onMutate: async ({ id, ligada }) => {
        const chave = trpc.reelsAdmin.listar.queryKey();
        await queryClient.cancelQueries({ queryKey: chave });
        queryClient.setQueryData(chave, (atuais) =>
          atuais?.map((p) => (p.id === id ? { ...p, condicaoNatal: ligada } : p)),
        );
      },
      // Só recarrega a lista depois do último da sequência
      onSettled: () => {
        if (queryClient.isMutating() === 1) return opcoes.onSettled();
      },
    }),
  );
  const mover = useMutation(trpc.reelsAdmin.mover.mutationOptions(opcoes));
  const posicionar = useMutation(
    trpc.reelsAdmin.posicionar.mutationOptions({
      ...opcoes,
      // Mostra a nova ordem na hora; se falhar, a lista volta ao que está salvo
      onMutate: async ({ id, alvoId, lado }) => {
        const chave = trpc.reelsAdmin.listar.queryKey();
        await queryClient.cancelQueries({ queryKey: chave });
        queryClient.setQueryData(chave, (atuais) => {
          const movido = atuais?.find((p) => p.id === id);
          if (!atuais || !movido) return atuais;
          const nova = atuais.filter((p) => p.id !== id);
          const alvo = nova.findIndex((p) => p.id === alvoId);
          if (alvo === -1) return atuais;
          nova.splice(lado === "antes" ? alvo : alvo + 1, 0, movido);
          return nova;
        });
      },
    }),
  );
  const soltar = () => {
    if (arrastado && destino && destino.id !== arrastado) {
      posicionar.mutate({ id: arrastado, alvoId: destino.id, lado: destino.lado });
    }
    setArrastado(null);
    setDestino(null);
  };
  const excluir = useMutation(trpc.reelsAdmin.excluir.mutationOptions(opcoes));
  const ocultarVendidos = useMutation(trpc.reelsAdmin.ocultarVendidos.mutationOptions(opcoes));
  // Durante o salvamento, já mostra a posição escolhida
  const ocultos = ocultarVendidos.isPending
    ? ocultarVendidos.variables.ocultar
    : (vendidosOcultos.data ?? false);
  const ocupado = publicar.isPending || mover.isPending || posicionar.isPending || excluir.isPending;

  const copiarLink = async () => {
    const link = `${window.location.origin}/reels`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link do catálogo copiado");
    } catch {
      toast.error(`Não foi possível copiar. O link é ${link}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Catálogo Reels</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {posts.data
              ? `${noAr} de ${posts.data.length} posts no ar. Editar aqui não altera o estoque nem o catálogo antigo.`
              : "Editar aqui não altera o estoque nem o catálogo antigo."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={copiarLink}>
            <Link2 /> Copiar link
          </Button>
          <a
            href="/reels"
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "ghost" })}
          >
            <ExternalLink /> Ver catálogo
          </a>
          <Button variant="outline" onClick={() => setImportando(true)}>
            <PackagePlus /> Trazer do estoque
          </Button>
          <Button onClick={() => setEditando("novo")}>
            <Plus /> Criar post
          </Button>
        </div>
      </div>

      <AcessosAoVivo />

      <label className="flex items-center justify-between gap-4 rounded-xl border p-4">
        <span>
          <span className="block text-sm font-medium">Ocultar selo Vendido</span>
          <span className="mt-1 block text-sm text-muted-foreground">
            {ocultos
              ? "Ligado: para os clientes, os relógios vendidos aparecem como disponíveis. Nesta tela, o selo continua."
              : "Desligado: os clientes veem o selo Vendido nos relógios já vendidos."}
          </span>
        </span>
        <Switch
          checked={ocultos}
          disabled={vendidosOcultos.data === undefined || ocultarVendidos.isPending}
          onCheckedChange={(ocultar) => ocultarVendidos.mutate({ ocultar })}
        />
      </label>

      <div className="flex gap-6 border-b" role="tablist">
        {(
          [
            ["posts", "Posts"],
            ["comentarios", "Comentários"],
          ] as const
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={aba === valor}
            onClick={() => setAba(valor)}
            className={cn(
              "-mb-px flex items-center gap-2 border-b-2 border-transparent pb-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
              aba === valor && "border-primary text-foreground",
            )}
          >
            {rotulo}
            {valor === "comentarios" && pendentes > 0 && (
              <span
                className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground"
                aria-label={`${pendentes} aguardando aprovação`}
              >
                {pendentes}
              </span>
            )}
          </button>
        ))}
      </div>

      {aba === "comentarios" ? (
        <ComentariosAdmin comentarios={comentarios.data} />
      ) : posts.isError ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Não foi possível carregar os posts. Atualize a página.
        </p>
      ) : !posts.data ? (
        <Loader2 className="mx-auto my-16 size-6 animate-spin text-muted-foreground" />
      ) : posts.data.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center">
          <Clapperboard className="mx-auto size-8 text-muted-foreground" strokeWidth={1.5} />
          <h2 className="mt-3 font-medium">Nenhum post ainda</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Traga peças do estoque ou crie um post do zero. Só aparece para os clientes o que você
            publicar.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Arraste um post para mudar a ordem em que ele aparece no catálogo.
          </p>
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5"
            // O espaço entre os cards também aceita soltar, no último lugar marcado
            onDragOver={(e) => arrastado && e.preventDefault()}
            onDrop={soltar}
          >
            {posts.data.map((post, i) => (
              <PostCard
                key={post.id}
                post={post}
                primeiro={i === 0}
                ultimo={i === posts.data.length - 1}
                ocupado={ocupado}
                arrastando={arrastado === post.id}
                marca={destino?.id === post.id && arrastado !== post.id ? destino.lado : null}
                aoArrastar={() => setArrastado(post.id)}
                aoPassarPorCima={(lado) => {
                  if (arrastado && (destino?.id !== post.id || destino.lado !== lado)) {
                    setDestino({ id: post.id, lado });
                  }
                }}
                aoSoltar={soltar}
                aoTerminarArraste={() => {
                  setArrastado(null);
                  setDestino(null);
                }}
                aoEditar={() => setEditando(post)}
                aoPublicar={(publicado) => publicar.mutate({ id: post.id, publicado })}
                aoMudarNatal={(ligada) => condicaoNatal.mutate({ id: post.id, ligada })}
                aoMover={(direcao) => mover.mutate({ id: post.id, direcao })}
                aoExcluir={() => {
                  if (
                    window.confirm(
                      `Excluir o post "${post.marca} ${post.modelo}", com suas curtidas e comentários? A peça do estoque não é afetada.`,
                    )
                  ) {
                    excluir.mutate({ id: post.id });
                  }
                }}
              />
            ))}
          </div>
        </>
      )}

      <ImportarDialog aberto={importando} aoFechar={() => setImportando(false)} />
      {editando && (
        <PostDialog
          post={editando === "novo" ? null : editando}
          aoFechar={() => setEditando(null)}
        />
      )}
    </div>
  );
}
