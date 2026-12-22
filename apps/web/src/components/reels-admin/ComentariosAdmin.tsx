"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import type { ComentarioAdmin } from "./tipos";

export function ComentariosAdmin({
  comentarios,
}: {
  comentarios: ComentarioAdmin[] | undefined;
}) {
  const queryClient = useQueryClient();
  const opcoes = {
    onSettled: () => queryClient.invalidateQueries(trpc.reelsAdmin.pathFilter()),
    onError: (erro: { message: string }) => {
      toast.error(erro.message);
    },
  };
  const aprovar = useMutation(trpc.reelsAdmin.aprovarComentario.mutationOptions(opcoes));
  const excluir = useMutation(trpc.reelsAdmin.excluirComentario.mutationOptions(opcoes));
  const ocupado = aprovar.isPending || excluir.isPending;

  if (!comentarios) {
    return <Loader2 className="mx-auto my-16 size-6 animate-spin text-muted-foreground" />;
  }
  if (comentarios.length === 0) {
    return (
      <p className="py-16 text-center text-sm text-muted-foreground">
        Nenhum comentário recebido ainda.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-xl border">
      {comentarios.map((c) => (
        <li key={c.id} className="flex items-start gap-4 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-medium">{c.nome}</span>{" "}
              <span className="text-muted-foreground">
                em {c.post.marca} {c.post.modelo},{" "}
                {new Date(c.createdAt).toLocaleString("pt-BR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </span>
            </p>
            <p className="mt-1 text-sm break-words">{c.texto}</p>
          </div>
          {c.aprovado ? (
            <span className="py-2 text-sm text-muted-foreground">Aprovado</span>
          ) : (
            <Button size="sm" disabled={ocupado} onClick={() => aprovar.mutate({ id: c.id })}>
              <Check /> Aprovar
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={ocupado}
            onClick={() => excluir.mutate({ id: c.id })}
            aria-label={`Excluir comentário de ${c.nome}`}
            title="Excluir comentário"
          >
            <Trash2 />
          </Button>
        </li>
      ))}
    </ul>
  );
}
