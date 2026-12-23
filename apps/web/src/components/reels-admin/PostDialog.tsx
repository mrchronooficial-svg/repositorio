"use client";

import { useState } from "react";
import { useDropzone } from "react-dropzone";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, Images, Loader2, Upload, Video, X } from "lucide-react";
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
import { MAXIMO_FOTOS } from "@/lib/reels/midia";
import { enviarMidia, type MidiaEnviada } from "@/lib/reels/upload";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import type { PostAdmin } from "./tipos";

const numeroOuNulo = (valor: string) => {
  const n = Number(valor.replace(",", "."));
  return valor.trim() && Number.isFinite(n) ? n : null;
};

const ACEITOS = {
  VIDEO: { "video/mp4": [".mp4"], "video/quicktime": [".mov"], "video/webm": [".webm"] },
  IMAGEM: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] },
};

const TIPOS = [
  ["VIDEO", "Vídeo", Video],
  ["IMAGEM", "Fotos", Images],
] as const;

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
  const [tipo, setTipo] = useState<"VIDEO" | "IMAGEM">(post?.midiaTipo ?? "VIDEO");
  // Vídeo e fotos ficam separados: trocar o tipo não perde o que já foi enviado
  const [video, setVideo] = useState<MidiaEnviada | null>(
    post?.midiaTipo === "VIDEO" && post.midiaUrl
      ? { midiaTipo: "VIDEO", midiaUrl: post.midiaUrl, capaUrl: post.capaUrl }
      : null,
  );
  const [fotos, setFotos] = useState<string[]>(
    post?.midiaTipo === "IMAGEM" && post.midiaUrl ? [post.midiaUrl, ...post.fotosExtras] : [],
  );
  const temMidia = tipo === "VIDEO" ? video !== null : fotos.length > 0;
  const sobraDoOutroTipo = tipo === "VIDEO" ? fotos.length > 0 : video !== null;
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

  const enviarVideo = async (arquivo: File) => {
    const enviada = await enviarMidia(arquivo, setProgresso);
    setVideo(enviada);
    if (enviada.precisaConverter) {
      toast.warning(
        "Vídeo enviado, mas ainda precisa ser convertido. Até lá, alguns celulares não mostram o vídeo.",
        { duration: 10_000 },
      );
    }
  };

  // Uma por vez: se alguma falhar, as anteriores já entraram no post
  const enviarFotos = async (arquivos: File[]) => {
    const vagas = MAXIMO_FOTOS - fotos.length;
    if (arquivos.length > vagas) {
      toast.warning(`Cada post aceita até ${MAXIMO_FOTOS} fotos. As que passaram do limite ficaram de fora.`);
    }
    const aceitas = arquivos.slice(0, vagas);
    for (const [i, arquivo] of aceitas.entries()) {
      const { midiaUrl } = await enviarMidia(arquivo, (pct) =>
        setProgresso((i * 100 + pct) / aceitas.length),
      );
      setFotos((atuais) => [...atuais, midiaUrl]);
    }
  };

  const moverFoto = (de: number, para: number) =>
    setFotos((atuais) => {
      const novas = [...atuais];
      novas.splice(para, 0, ...novas.splice(de, 1));
      return novas;
    });

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: tipo === "IMAGEM",
    accept: ACEITOS[tipo],
    noClick: true,
    noKeyboard: true,
    disabled: enviando,
    onDropRejected: () => {
      toast.error(
        tipo === "VIDEO"
          ? "Envie um vídeo por vez, em MP4, MOV ou WebM. Para fotos, mude o tipo do post."
          : "Algum arquivo não foi aceito. Use fotos JPG, PNG ou WebP.",
      );
    },
    onDropAccepted: async (arquivos) => {
      const [primeiro] = arquivos;
      if (!primeiro) return;
      setProgresso(0);
      try {
        await (tipo === "VIDEO" ? enviarVideo(primeiro) : enviarFotos(arquivos));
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
                midiaTipo: temMidia ? tipo : null,
                midiaUrl: (tipo === "VIDEO" ? video?.midiaUrl : fotos[0]) ?? null,
                capaUrl: (tipo === "VIDEO" && video?.capaUrl) || null,
                fotosExtras: tipo === "IMAGEM" ? fotos.slice(1) : [],
                publicado: publicado && temMidia,
                // Com peça vinculada, o selo segue o estoque
                vendido: !post?.peca && vendido,
              },
            });
          }}
          className="space-y-6"
        >
          <div className="grid gap-6 sm:grid-cols-[220px_1fr]">
            <div className="space-y-3">
              <div role="group" aria-label="Tipo do post" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
                {TIPOS.map(([valor, rotulo, Icone]) => (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={tipo === valor}
                    disabled={enviando}
                    onClick={() => setTipo(valor)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-md py-1.5 text-sm font-medium text-muted-foreground transition-colors disabled:opacity-50",
                      tipo === valor && "bg-background text-foreground shadow-xs",
                    )}
                  >
                    <Icone className="size-4" /> {rotulo}
                  </button>
                ))}
              </div>

              <div
                {...getRootProps()}
                className={cn(
                  "relative w-full overflow-hidden rounded-xl border bg-muted",
                  (tipo === "VIDEO" || !temMidia) && "aspect-[9/16]",
                  !temMidia && "border-dashed",
                  isDragActive && "border-primary ring-2 ring-primary/30",
                )}
              >
                <input {...getInputProps()} aria-label={tipo === "VIDEO" ? "Vídeo do post" : "Fotos do post"} />
                {!temMidia ? (
                  <button
                    type="button"
                    onClick={open}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-5 text-center"
                  >
                    <Upload className="size-6 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      {tipo === "VIDEO" ? "Enviar vídeo" : "Enviar fotos"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {tipo === "VIDEO"
                        ? "De preferência na vertical (9:16), até 200 MB"
                        : `Até ${MAXIMO_FOTOS}. Pode escolher várias de uma vez.`}
                    </span>
                  </button>
                ) : tipo === "VIDEO" ? (
                  <>
                    <video
                      key={video?.midiaUrl}
                      src={video?.midiaUrl}
                      poster={video?.capaUrl ?? undefined}
                      controls
                      muted
                      playsInline
                      className="size-full object-cover"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={open}
                      className="absolute top-3 left-3"
                    >
                      <Upload /> Trocar
                    </Button>
                  </>
                ) : (
                  <ol className="grid grid-cols-2 gap-2 p-2">
                    {fotos.map((url, i) => (
                      <li key={url} className="overflow-hidden rounded-lg border bg-background">
                        <div className="relative aspect-square">
                          <img src={url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                          <span className="absolute top-1 left-1 rounded bg-black/60 px-1.5 text-xs text-white tabular-nums">
                            {i === 0 ? "Capa" : i + 1}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={i === 0 || enviando}
                            onClick={() => moverFoto(i, i - 1)}
                            aria-label={`Mostrar a foto ${i + 1} antes`}
                            title="Mostrar antes"
                          >
                            <ArrowLeft />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={enviando}
                            onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                            aria-label={`Remover a foto ${i + 1}`}
                            title="Remover"
                          >
                            <X />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={i === fotos.length - 1 || enviando}
                            onClick={() => moverFoto(i, i + 1)}
                            aria-label={`Mostrar a foto ${i + 1} depois`}
                            title="Mostrar depois"
                          >
                            <ArrowRight />
                          </Button>
                        </div>
                      </li>
                    ))}
                    {fotos.length < MAXIMO_FOTOS && (
                      <li>
                        <button
                          type="button"
                          onClick={open}
                          className="flex size-full min-h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed bg-background text-xs font-medium"
                        >
                          <ImagePlus className="size-5 text-muted-foreground" />
                          Adicionar
                        </button>
                      </li>
                    )}
                  </ol>
                )}

                {enviando && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 px-6">
                    <Loader2 className="size-6 animate-spin" />
                    <p className="text-sm tabular-nums">Enviando {Math.round(progresso)}%</p>
                  </div>
                )}
              </div>

              {sobraDoOutroTipo && (
                <p className="text-xs text-muted-foreground">
                  {tipo === "VIDEO"
                    ? "Ao salvar com vídeo, as fotos saem deste post."
                    : "Ao salvar com fotos, o vídeo sai deste post."}
                </p>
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
                  checked={publicado && temMidia}
                  disabled={!temMidia}
                  onCheckedChange={(valor) => setPublicado(valor)}
                />
                {temMidia ? "Publicar no catálogo" : "Envie um vídeo ou foto para poder publicar"}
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
