"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";

const ATUALIZAR_A_CADA = 5000;

export function AcessosAoVivo() {
  const { data, isError } = useQuery(
    trpc.reelsAdmin.acessosUltimaHora.queryOptions(undefined, {
      refetchInterval: ATUALIZAR_A_CADA,
      staleTime: 0,
    }),
  );
  const acessos = data?.acessos.toLocaleString("pt-BR") ?? "–";

  return (
    <section
      aria-label="Acessos ao Catálogo Reels"
      className="w-full max-w-xs rounded-2xl border bg-gradient-to-br from-white to-rose-50 p-6"
    >
      <div
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
          isError ? "bg-muted text-muted-foreground" : "bg-red-50 text-red-600",
        )}
      >
        <span className="relative flex size-2" aria-hidden="true">
          {!isError && (
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75 motion-reduce:animate-none" />
          )}
          <span
            className={cn(
              "relative inline-flex size-2 rounded-full",
              isError ? "bg-muted-foreground" : "bg-red-500",
            )}
          />
        </span>
        {isError ? "Reconectando" : "Ao vivo"}
      </div>

      {/* A chave refaz a entrada do número sempre que ele muda */}
      <p
        key={acessos}
        className="mt-4 text-5xl font-semibold tracking-tight tabular-nums duration-500 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
      >
        {acessos}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {data?.acessos === 1 ? "acesso" : "acessos"} na última hora
      </p>
      {data && data.pessoas > 0 && (
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
          {data.pessoas.toLocaleString("pt-BR")}{" "}
          {data.pessoas === 1 ? "pessoa diferente" : "pessoas diferentes"}
        </p>
      )}
    </section>
  );
}
