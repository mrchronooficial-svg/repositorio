import { cache } from "react";
import type { Metadata, Route } from "next";
import { redirect } from "next/navigation";
import { listarReelsPublicos } from "@gestaomrchrono/api/services/reels.service";
import { ReelsFeed } from "@/components/reels/ReelsFeed";
import { obterOrigem, temBarrasTranslucidas } from "@/lib/reels/origem";

const buscarPosts = cache(listarReelsPublicos);

type Props = { params: Promise<{ postId: string }> };

// Prévia do link compartilhado no WhatsApp
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postId } = await params;
  const post = (await buscarPosts()).find((p) => p.id === postId);
  if (!post) return {};

  const title = `${post.vendido ? "Vendido: " : ""}${post.marca} ${post.modelo}${post.ano ? ` (${post.ano})` : ""} — @MrChrono`;
  const description = post.legenda ?? "Veja este relógio no catálogo da Mr. Chrono.";
  const imagem = post.midiaTipo === "VIDEO" ? post.capaUrl : post.midiaUrl;
  return {
    metadataBase: new URL(await obterOrigem()),
    title,
    description,
    openGraph: { title, description, type: "website", images: imagem ? [imagem] : [] },
  };
}

export default async function ReelPage({ params }: Props) {
  const { postId } = await params;
  const [posts, origem, telaCheia] = await Promise.all([
    buscarPosts(),
    obterOrigem(),
    temBarrasTranslucidas(),
  ]);

  const inicio = posts.findIndex((p) => p.id === postId);
  if (inicio === -1) redirect("/reels" as Route);

  // O feed começa no relógio compartilhado e segue a ordem normal
  return (
    <ReelsFeed
      posts={[...posts.slice(inicio), ...posts.slice(0, inicio)]}
      origem={origem}
      telaCheia={telaCheia}
    />
  );
}
