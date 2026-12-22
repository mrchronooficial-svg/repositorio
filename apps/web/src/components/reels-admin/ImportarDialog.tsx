"use client";

import { useDeferredValue, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search, Watch } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { formatarPreco } from "@/lib/catalogo/price";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";

export function ImportarDialog({
  aberto,
  aoFechar,
}: {
  aberto: boolean;
  aoFechar: () => void;
}) {
  const queryClient = useQueryClient();
  const [busca, setBusca] = useState("");
  const buscaAdiada = useDeferredValue(busca);
  const [vendidas, setVendidas] = useState(false);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set());

  const pecas = useQuery({
    ...trpc.reelsAdmin.listarEstoque.queryOptions({ busca: buscaAdiada, vendidas }),
    enabled: aberto,
    placeholderData: (anterior) => anterior,
  });

  const fechar = () => {
    setSelecionadas(new Set());
    setBusca("");
    setVendidas(false);
    aoFechar();
  };

  const importar = useMutation(
    trpc.reelsAdmin.importar.mutationOptions({
      onSuccess: ({ count }) => {
        queryClient.invalidateQueries(trpc.reelsAdmin.pathFilter());
        toast.success(
          count === 1 ? "1 peça trazida como rascunho" : `${count} peças trazidas como rascunho`,
        );
        fechar();
      },
      onError: (erro) => toast.error(erro.message),
    }),
  );

  const alternar = (id: string) => {
    const novo = new Set(selecionadas);
    if (!novo.delete(id)) novo.add(id);
    setSelecionadas(novo);
  };

  return (
    <Dialog open={aberto} onOpenChange={(a) => !a && fechar()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Trazer do estoque</DialogTitle>
          <DialogDescription>
            As peças entram como rascunho, com uma cópia dos dados e da primeira foto.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          {[
            { rotulo: "À venda", valor: false },
            { rotulo: "Vendidas", valor: true },
          ].map(({ rotulo, valor }) => (
            <Button
              key={rotulo}
              size="sm"
              variant={vendidas === valor ? "default" : "outline"}
              aria-pressed={vendidas === valor}
              onClick={() => setVendidas(valor)}
            >
              {rotulo}
            </Button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por marca, modelo ou SKU"
            aria-label="Buscar no estoque"
            className="pl-9"
          />
        </div>

        <div className="h-[50vh] overflow-y-auto rounded-lg border">
          {pecas.isPending ? (
            <Loader2 className="mx-auto mt-16 size-6 animate-spin text-muted-foreground" />
          ) : !pecas.data?.length ? (
            <p className="mt-16 px-6 text-center text-sm text-muted-foreground">
              {buscaAdiada
                ? "Nenhuma peça encontrada."
                : vendidas
                  ? "Nenhuma peça vendida para trazer."
                  : "Todas as peças à venda já estão no Catálogo Reels."}
            </p>
          ) : (
            <ul className="divide-y">
              {pecas.data.map((peca) => (
                <li key={peca.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-4 px-4 py-3 hover:bg-muted/50",
                      selecionadas.has(peca.id) && "bg-primary/5",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selecionadas.has(peca.id)}
                      onChange={() => alternar(peca.id)}
                      className="size-4 accent-primary"
                    />
                    {peca.fotoUrl ? (
                      <img
                        src={peca.fotoUrl}
                        alt=""
                        loading="lazy"
                        className="size-12 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex size-12 items-center justify-center rounded-md bg-muted">
                        <Watch className="size-5 text-muted-foreground" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {peca.marca} {peca.modelo}
                        {peca.ano ? ` (${peca.ano})` : ""}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {peca.sku}, {formatarPreco(peca.preco)}
                      </span>
                    </span>
                    <StatusBadge type="peca" status={peca.status} size="sm" />
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={fechar}>
            Cancelar
          </Button>
          <Button
            disabled={selecionadas.size === 0 || importar.isPending}
            onClick={() => importar.mutate({ pecaIds: [...selecionadas] })}
          >
            {importar.isPending && <Loader2 className="animate-spin" />}
            {selecionadas.size > 0 ? `Trazer ${selecionadas.size}` : "Trazer peças"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
