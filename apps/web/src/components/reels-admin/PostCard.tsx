import {
  ArrowLeft,
  ArrowRight,
  Heart,
  ImageOff,
  Images,
  MessageCircle,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { formatarPreco } from "@/lib/catalogo/price";
import { cn } from "@/lib/utils";
import type { PostAdmin } from "./tipos";

interface PostCardProps {
  post: PostAdmin;
  primeiro: boolean;
  ultimo: boolean;
  ocupado: boolean;
  aoEditar: () => void;
  aoPublicar: (publicado: boolean) => void;
  aoMudarNatal: (ligada: boolean) => void;
  aoMover: (direcao: "antes" | "depois") => void;
  aoExcluir: () => void;
  arrastando: boolean; // este é o post que está sendo arrastado
  marca: "antes" | "depois" | null; // onde o post arrastado vai entrar
  aoArrastar: () => void;
  aoPassarPorCima: (lado: "antes" | "depois") => void;
  aoSoltar: () => void;
  aoTerminarArraste: () => void;
}

export function PostCard({
  post,
  primeiro,
  ultimo,
  ocupado,
  aoEditar,
  aoPublicar,
  aoMudarNatal,
  aoMover,
  aoExcluir,
  arrastando,
  marca,
  aoArrastar,
  aoPassarPorCima,
  aoSoltar,
  aoTerminarArraste,
}: PostCardProps) {
  const nome = `${post.marca} ${post.modelo}`;
  const miniatura = post.midiaTipo === "VIDEO" ? post.capaUrl : post.midiaUrl;

  return (
    <article
      draggable={!ocupado}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", nome); // o Firefox só arrasta se houver dados
        aoArrastar();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        const area = e.currentTarget.getBoundingClientRect();
        aoPassarPorCima(e.clientX < area.left + area.width / 2 ? "antes" : "depois");
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        aoSoltar();
      }}
      onDragEnd={aoTerminarArraste}
      className={cn(
        "relative cursor-grab rounded-xl border bg-card active:cursor-grabbing",
        arrastando && "opacity-40",
      )}
    >
      {marca && (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 w-1 rounded-full bg-primary",
            marca === "antes" ? "-left-3" : "-right-3",
          )}
        />
      )}
      <button
        type="button"
        onClick={aoEditar}
        aria-label={`Editar ${nome}`}
        className="relative block aspect-[4/5] w-full cursor-[inherit] overflow-hidden rounded-t-[inherit] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {miniatura ? (
          <img src={miniatura} alt="" draggable={false} className="size-full object-cover" />
        ) : (
          <span className="flex size-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <ImageOff className="size-6" strokeWidth={1.5} />
            Sem foto ou vídeo
          </span>
        )}
        {post.midiaTipo === "VIDEO" && (
          <Play
            className="absolute top-3 right-3 size-5 fill-white text-white drop-shadow-md"
            aria-label="Vídeo"
          />
        )}
        {post.midiaTipo === "IMAGEM" && post.fotosExtras.length > 0 && (
          <span className="absolute top-3 right-3 flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white tabular-nums">
            <Images className="size-3.5" aria-hidden="true" />
            {post.fotosExtras.length + 1} fotos
          </span>
        )}
        {post.vendido && (
          <span className="absolute top-3 left-3 rounded-md bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
            Vendido
          </span>
        )}
        {post.foraDoFeed && (
          <span className="absolute inset-x-0 bottom-0 bg-black/75 px-3 py-2 text-left text-xs text-white">
            Fora do feed: peça arquivada, com defeito ou perdida
          </span>
        )}
      </button>

      <div className="space-y-3 p-3">
        <div>
          <h3 className="truncate text-sm font-medium" title={nome}>
            {nome}
          </h3>
          <p className="truncate text-xs text-muted-foreground">
            {post.preco === null ? "Consulte o valor" : formatarPreco(post.preco)}
            {post.peca && `, ${post.peca.sku}`}
          </p>
        </div>

        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Switch
              checked={post.publicado}
              disabled={ocupado}
              onCheckedChange={(publicado) => aoPublicar(publicado)}
            />
            {post.publicado ? "Publicado" : "Rascunho"}
          </label>
          <div className="flex gap-2.5 text-xs text-muted-foreground tabular-nums">
            <span className="flex items-center gap-1" title="Curtidas">
              <Heart className="size-3.5" /> {post.curtidas}
            </span>
            <span className="flex items-center gap-1" title="Comentários aprovados">
              <MessageCircle className="size-3.5" /> {post.comentarios}
            </span>
          </div>
        </div>

        <label
          className={cn(
            "flex items-center gap-2 text-sm",
            post.vendido ? "text-muted-foreground" : "cursor-pointer",
          )}
          title={post.vendido ? "Relógio vendido não mostra a condição Natal" : undefined}
        >
          <Switch
            checked={post.condicaoNatal && !post.vendido}
            disabled={post.vendido}
            onCheckedChange={(ligada) => aoMudarNatal(ligada)}
          />
          Condição Natal
        </label>

        <div className="-mx-1 flex justify-between border-t pt-2">
          <div className="flex">
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={primeiro || ocupado}
              onClick={() => aoMover("antes")}
              aria-label="Mostrar antes no feed"
              title="Mostrar antes no feed"
            >
              <ArrowLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={ultimo || ocupado}
              onClick={() => aoMover("depois")}
              aria-label="Mostrar depois no feed"
              title="Mostrar depois no feed"
            >
              <ArrowRight />
            </Button>
          </div>
          <div className="flex">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={aoEditar}
              aria-label="Editar post"
              title="Editar post"
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon-xs"
              disabled={ocupado}
              onClick={aoExcluir}
              aria-label="Excluir post"
              title="Excluir post"
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
