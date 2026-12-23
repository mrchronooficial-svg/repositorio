"use client";

import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatarPreco } from "@/lib/catalogo/price";
import { enviarMidia, type MidiaEnviada } from "@/lib/reels/upload";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import type { PostAdmin } from "./tipos";

const numeroOuNulo = (valor: string) => {
  const n = Number(valor.replace(",", "."));
  return valor.trim() && Number.isFinite(n) ? n : null;
};

export function PostDialog({
  post,
  aoFechar,
}: {
  post: PostAdmin | null;
  aoFechar: () => void;
}) {
  const queryClient = useQueryClient();
  const [marca, setMarca] = useState(post?.marca ?? "");
  const [modelo, setModelo] = useState(post?.modelo ?? "");
  const [ano, setAno] = useState(post?.ano?.toString() ?? "");
  const [tamanho, setTamanho] = useState(post?.tamanhoCaixa?.toString().replace(".", ",") ?? "");
  const [material, setMaterial] = useState(post?.materialCaixa ?? "");
  const [centavos, setCentavos] = useState(post?.preco ? Math.round(post.preco * 100) : 0);
  const [legenda, setLegenda] = useState(post?.legenda ?? "");
  const [publicado, setPublicado] = useState(post?.publicado ?? false);
  const [vendido, setVendido] = useState(post?.vendido ?? false);
  const [midia, setMidia] = useState<MidiaEnviada | null>(
    post?.midiaTipo && post.midiaUrl
      ? { midiaTipo: post.midiaTipo, midiaUrl: post.midiaUrl, capaUrl: post.capaUrl }
      : null,
  );
  const [progresso, setProgresso] = useState<number | null>(null);
  const enviando = progresso !== null;

  const salvar = useMutation(
    trpc.reelsAdmin.salvar.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries(trpc.reelsAdmin.pathFilter());
        toast.success("Post salvo");
        aoFechar();
      },
      onError: () => toast.error("Não foi possível salvar. Confira os campos e tente de novo."),
    }),
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: false,
    noClick: true,
    noKeyboard: true,
    disabled: enviando,
    onDrop: async ([arquivo]) => {
      if (!arquivo) return;
      setProgresso(0);
      try {
        const enviada = await enviarMidia(arquivo, setProgresso);
        setMidia(enviada);
        if (enviada.precisaConverter) {
          toast.warning(
            "Vídeo enviado, mas ainda precisa ser convertido. Até lá, alguns celulares não mostram o vídeo.",
            { duration: 10_000 },
          );
        }
      } catch (erro) {
        toast.error(erro instanceof Error ? erro.message : "Erro ao enviar o arquivo");
      } finally {
        setProgresso(null);
      }
    },
  });

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && !enviando && aoFechar()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{post ? "Editar post" : "Criar post"}</DialogTitle>
          <DialogDescription>
            {post?.peca
              ? `Vinculado à peça ${post.peca.sku}. O que mudar aqui vale só para o Catálogo Reels.`
              : "Este post existe só no Catálogo Reels, sem peça vinculada no estoque."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            salvar.mutate({
              id: post?.id ?? null,
              dados: {
                marca,
                modelo,
                ano: numeroOuNulo(ano),
                tamanhoCaixa: numeroOuNulo(tamanho),
                materialCaixa: material.trim() || null,
                preco: centavos > 0 ? centavos / 100 : null,
                legenda: legenda.trim() || null,
                midiaTipo: midia?.midiaTipo ?? null,
                midiaUrl: midia?.midiaUrl ?? null,
                capaUrl: midia?.capaUrl ?? null,
                publicado: publicado && midia !== null,
                // Com peça vinculada, o selo segue o estoque
                vendido: !post?.peca && vendido,
              },
            });
          }}
          className="space-y-6"
        >
          <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
            <div
              {...getRootProps()}
              className={cn(
                "relative aspect-[9/16] w-full overflow-hidden rounded-xl border bg-muted",
                !midia && "border-dashed",
                isDragActive && "border-primary ring-2 ring-primary/30",
              )}
            >
              <input {...getInputProps()} aria-label="Vídeo ou foto do post" />
              {midia?.midiaTipo === "VIDEO" ? (
                <video
                  key={midia.midiaUrl}
                  src={midia.midiaUrl}
                  poster={midia.capaUrl ?? undefined}
                  controls
                  muted
                  playsInline
                  className="size-full object-cover"
                />
              ) : midia ? (
                <img src={midia.midiaUrl} alt="" className="size-full object-cover" />
              ) : null}

              {enviando ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 px-6">
                  <Loader2 className="size-6 animate-spin" />
                  <p className="text-sm tabular-nums">Enviando {Math.round(progresso)}%</p>
                </div>
              ) : midia ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={open}
                  className="absolute top-3 left-3"
                >
                  <Upload /> Trocar
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={open}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center"
                >
                  <Upload className="size-6 text-muted-foreground" />
                  <span className="text-sm font-medium">Enviar vídeo ou foto</span>
                  <span className="text-xs text-muted-foreground">
                    De preferência na vertical (9:16), até 200 MB
                  </span>
                </button>
              )}
            </div>

            <div className="grid content-start gap-4 sm:grid-cols-2">
              <Campo id="reel-marca" rotulo="Marca">
                <Input id="reel-marca" required value={marca} onChange={(e) => setMarca(e.target.value)} />
              </Campo>
              <Campo id="reel-modelo" rotulo="Modelo">
                <Input id="reel-modelo" required value={modelo} onChange={(e) => setModelo(e.target.value)} />
              </Campo>
              <Campo id="reel-preco" rotulo="Preço à vista">
                <Input
                  id="reel-preco"
                  inputMode="numeric"
                  placeholder="Vazio: Consulte o valor"
                  value={centavos ? formatarPreco(centavos / 100) : ""}
                  onChange={(e) =>
                    setCentavos(Number(e.target.value.replace(/\D/g, "").slice(0, 10)))
                  }
                />
              </Campo>
              <Campo id="reel-ano" rotulo="Ano (opcional)">
                <Input
                  id="reel-ano"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  title="Quatro números, como 1968"
                  value={ano}
                  onChange={(e) => setAno(e.target.value)}
                />
              </Campo>
              <Campo id="reel-tamanho" rotulo="Caixa em mm (opcional)">
                <Input
                  id="reel-tamanho"
                  inputMode="decimal"
                  pattern="[0-9]{1,2}([.,][0-9]+)?"
                  title="Um número, como 36 ou 34,5"
                  value={tamanho}
                  onChange={(e) => setTamanho(e.target.value)}
                />
              </Campo>
              <Campo id="reel-material" rotulo="Material (opcional)">
                <Input id="reel-material" value={material} onChange={(e) => setMaterial(e.target.value)} />
              </Campo>
              <div className="sm:col-span-2">
                <Campo id="reel-legenda" rotulo="Legenda (opcional)">
                  <Textarea
                    id="reel-legenda"
                    rows={5}
                    maxLength={1000}
                    placeholder="Conte a história deste relógio"
                    value={legenda}
                    onChange={(e) => setLegenda(e.target.value)}
                  />
                </Campo>
              </div>
              {post?.peca ? (
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  {post.vendido
                    ? "Aparece com o selo Vendido, porque a peça foi vendida no estoque."
                    : "Quando a peça for vendida no estoque, o selo Vendido aparece sozinho."}
                </p>
              ) : (
                <label className="flex items-center gap-3 text-sm sm:col-span-2">
                  <Switch checked={vendido} onCheckedChange={(valor) => setVendido(valor)} />
                  Marcar como vendida
                </label>
              )}
              <label className="flex items-center gap-3 text-sm sm:col-span-2">
                <Switch
                  checked={publicado && midia !== null}
                  disabled={!midia}
                  onCheckedChange={(valor) => setPublicado(valor)}
                />
                {midia ? "Publicar no catálogo" : "Envie um vídeo ou foto para poder publicar"}
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={enviando} onClick={aoFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || salvar.isPending}>
              {salvar.isPending && <Loader2 className="animate-spin" />}
              Salvar post
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Campo({
  id,
  rotulo,
  children,
}: {
  id: string;
  rotulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
    </div>
  );
}
