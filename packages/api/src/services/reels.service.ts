import prisma from "@gestaomrchrono/db";

export interface ReelPublico {
  id: string;
  marca: string;
  modelo: string;
  ano: number | null;
  tamanhoCaixa: number | null;
  materialCaixa: string | null;
  preco: number | null;
  legenda: string | null;
  midiaTipo: "VIDEO" | "IMAGEM";
  midiaUrl: string;
  capaUrl: string | null;
  curtidas: number;
  comentarios: number;
}

// Status em que a peça vinculada deixa de estar à venda
export const STATUS_FORA_DE_VENDA = ["VENDIDA", "DEFEITO", "PERDA"] as const;

// Post visível ao público: publicado, com mídia e com a peça vinculada
// (se houver) ainda à venda. O estoque é apenas consultado, nunca alterado.
export const whereReelVisivel = {
  publicado: true,
  midiaUrl: { not: null },
  midiaTipo: { not: null },
  OR: [
    { pecaId: null },
    {
      peca: {
        arquivado: false,
        status: { notIn: [...STATUS_FORA_DE_VENDA] },
      },
    },
  ],
};

export async function listarReelsPublicos(): Promise<ReelPublico[]> {
  const posts = await prisma.reelPost.findMany({
    where: whereReelVisivel,
    orderBy: [{ ordem: "asc" }, { createdAt: "desc" }],
    include: {
      _count: {
        select: { curtidas: true, comentarios: { where: { aprovado: true } } },
      },
    },
  });

  return posts.flatMap((post) =>
    post.midiaUrl && post.midiaTipo
      ? [
          {
            id: post.id,
            marca: post.marca,
            modelo: post.modelo,
            ano: post.ano,
            tamanhoCaixa: post.tamanhoCaixa,
            materialCaixa: post.materialCaixa,
            preco: post.preco === null ? null : Number(post.preco),
            legenda: post.legenda,
            midiaTipo: post.midiaTipo,
            midiaUrl: post.midiaUrl,
            capaUrl: post.capaUrl,
            curtidas: post._count.curtidas,
            comentarios: post._count.comentarios,
          },
        ]
      : [],
  );
}
