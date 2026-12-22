"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { ReelPublico } from "@gestaomrchrono/api/services/reels.service";
import { gravarNome, lerNome } from "@/lib/reels/visitante";
import { trpc } from "@/utils/trpc";

interface Comentario {
  id: string;
  nome: string;
  texto: string;
  createdAt: string | Date;
}

export function ComentariosSheet({
  post,
  container,
  aoFechar,
}: {
  post: ReelPublico | null;
  container: HTMLElement | null;
  aoFechar: () => void;
}) {
  // Comentários desta visita que ainda aguardam aprovação
  const [pendentes, setPendentes] = useState<Record<string, Comentario[]>>({});

  return (
    <Dialog.Root open={post !== null} onOpenChange={(aberto) => !aberto && aoFechar()}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[70dvh] w-full flex-col rounded-t-2xl bg-white text-[#0a1628] outline-none duration-300 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom sm:max-w-[calc(100dvh*9/16)]"
        >
          <div className="flex items-center justify-between border-b border-black/5 py-2 pr-2 pl-5">
            <Dialog.Title className="text-base font-semibold">Comentários</Dialog.Title>
            <Dialog.Close
              aria-label="Fechar comentários"
              className="flex size-11 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>
          {post && (
            <Conteudo
              postId={post.id}
              pendentes={pendentes[post.id] ?? []}
              aoEnviar={(novo) =>
                setPendentes((atual) => ({
                  ...atual,
                  [post.id]: [novo, ...(atual[post.id] ?? [])],
                }))
              }
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Conteudo({
  postId,
  pendentes,
  aoEnviar,
}: {
  postId: string;
  pendentes: Comentario[];
  aoEnviar: (novo: Comentario) => void;
}) {
  const [nome, setNome] = useState("");
  const [texto, setTexto] = useState("");
  useEffect(() => setNome(lerNome()), []);

  const { data, isPending, isError } = useQuery(
    trpc.reels.listarComentarios.queryOptions({ postId }),
  );
  const comentar = useMutation(
    trpc.reels.comentar.mutationOptions({
      onSuccess: (novo) => {
        aoEnviar(novo);
        setTexto("");
        gravarNome(nome.trim());
      },
      onError: (erro) => toast.error(erro.message),
    }),
  );

  const podeEnviar = nome.trim().length >= 2 && texto.trim().length > 0 && !comentar.isPending;
  const aprovados = data ?? [];
  const idsAprovados = new Set(aprovados.map((c) => c.id));
  const aguardando = pendentes.filter((c) => !idsAprovados.has(c.id));

  return (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {isPending ? (
          <Loader2 className="mx-auto mt-8 size-5 animate-spin text-black/40" />
        ) : isError ? (
          <p className="mt-8 text-center text-sm text-black/60">
            Não foi possível carregar os comentários.
          </p>
        ) : aprovados.length + aguardando.length === 0 ? (
          <div className="mt-8 text-center">
            <p className="font-semibold">Nenhum comentário ainda</p>
            <p className="mt-1 text-sm text-black/60">Seja a primeira pessoa a comentar.</p>
          </div>
        ) : (
          <ul className="space-y-5">
            {aguardando.map((c) => (
              <Item key={c.id} comentario={c} aguardando />
            ))}
            {aprovados.map((c) => (
              <Item key={c.id} comentario={c} />
            ))}
          </ul>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (podeEnviar) comentar.mutate({ postId, nome, texto });
        }}
        className="space-y-2 border-t border-black/5 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {/* text-base evita o zoom automático do iPhone ao focar o campo */}
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={40}
          autoComplete="given-name"
          aria-label="Seu nome"
          placeholder="Seu nome"
          className="h-11 w-full rounded-full bg-black/5 px-4 text-base outline-none placeholder:text-black/50"
        />
        <div className="flex gap-2">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={300}
            aria-label="Seu comentário"
            placeholder="Escreva um comentário"
            className="h-11 min-w-0 flex-1 rounded-full bg-black/5 px-4 text-base outline-none placeholder:text-black/50"
          />
          <button
            type="submit"
            disabled={!podeEnviar}
            aria-label="Enviar comentário"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#0a1628] text-white transition-opacity disabled:opacity-30"
          >
            {comentar.isPending ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ArrowUp className="size-5" />
            )}
          </button>
        </div>
      </form>
    </>
  );
}

function Item({
  comentario,
  aguardando = false,
}: {
  comentario: Comentario;
  aguardando?: boolean;
}) {
  return (
    <li className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0a1628]/10 text-xs font-semibold uppercase">
        {comentario.nome.charAt(0)}
      </span>
      <div className="min-w-0">
        <p className="text-sm">
          <span className="font-semibold">{comentario.nome}</span>{" "}
          <span className="text-black/50">
            {aguardando
              ? "aguardando aprovação"
              : formatDistanceToNowStrict(new Date(comentario.createdAt), {
                  locale: ptBR,
                  addSuffix: true,
                })}
          </span>
        </p>
        <p className="mt-0.5 text-sm break-words">{comentario.texto}</p>
      </div>
    </li>
  );
}
