import prisma from "@gestaomrchrono/db";

// O cadastro de peças grava estes materiais sem acento; aqui muda só a exibição.
const MATERIAL_COM_ACENTO: Record<string, string> = {
  "Aco Inoxidavel": "Aço Inoxidável",
  "Aco com Ouro": "Aço com Ouro",
  "Plastico/Resina": "Plástico/Resina",
  Ceramica: "Cerâmica",
};

const acentuarMaterial = (material: string | null) =>
  material && (MATERIAL_COM_ACENTO[material] ?? material);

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
  fotos: string[]; // todas as fotos, na ordem; vazio nos posts de vídeo
  vendido: boolean;
  condicaoNatal: boolean; // mostra os gorros e a pílula "Condição Natal"
  curtidas: number;
  comentarios: number;
}

export const MAXIMO_FOTOS = 10;

// Peças com estes status não aparecem no feed. As vendidas aparecem, com o selo "Vendido".
export const STATUS_FORA_DO_FEED = ["DEFEITO", "PERDA"] as const;

// Com peça vinculada, quem decide é o estoque; sem peça, a marcação feita no post
export function estaVendido(post: { vendido: boolean; peca: { status: string } | null }) {
  return post.peca ? post.peca.status === "VENDIDA" : post.vendido;
}

// Botão "Ocultar selo Vendido" da aba Catálogo Reels. Muda só o que o cliente vê.
export const CHAVE_OCULTAR_VENDIDOS = "reels_ocultar_vendidos";

export async function vendidosOcultos() {
  const config = await prisma.configuracao.findUnique({
    where: { chave: CHAVE_OCULTAR_VENDIDOS },
  });
  return config?.valor === "true";
}

// Botão "Condição Natal" de cada post. Todos começam ligados: só os desligados têm
// uma linha nas configurações, então posts novos também já nascem com a condição.
const PREFIXO_SEM_NATAL = "reels_sem_natal:";

export async function postsSemNatal() {
  const linhas = await prisma.configuracao.findMany({
    where: { chave: { startsWith: PREFIXO_SEM_NATAL } },
    select: { chave: true },
  });
  return new Set(linhas.map((linha) => linha.chave.slice(PREFIXO_SEM_NATAL.length)));
}

export async function definirCondicaoNatal(postId: string, ligada: boolean) {
  const chave = PREFIXO_SEM_NATAL + postId;
  if (ligada) {
    await prisma.configuracao.deleteMany({ where: { chave } });
  } else {
    await prisma.configuracao.upsert({
      where: { chave },
      update: {},
      create: { chave, valor: "true" },
    });
  }
}

// Cada abertura do feed vira um evento na tabela de eventos do catálogo. O tipo próprio e
// o deviceType vazio mantêm estes acessos fora dos números do catálogo antigo.
const TIPO_ACESSO = "reels_pageview";
const UMA_HORA = 60 * 60 * 1000;

export async function registrarAcessoReels(visitanteId: string) {
  await prisma.catalogoEvento.create({ data: { tipo: TIPO_ACESSO, metadata: visitanteId } });
}

export async function acessosReelsUltimaHora() {
  const porVisitante = await prisma.catalogoEvento.groupBy({
    by: ["metadata"],
    where: { tipo: TIPO_ACESSO, createdAt: { gte: new Date(Date.now() - UMA_HORA) } },
    _count: { _all: true },
  });
  return {
    acessos: porVisitante.reduce((soma, v) => soma + v._count._all, 0),
    pessoas: porVisitante.length,
  };
}

// Post visível ao público: publicado, com mídia e com a peça vinculada
// (se houver) à venda ou vendida. O estoque é apenas consultado, nunca alterado.
export const whereReelVisivel = {
  publicado: true,
  midiaUrl: { not: null },
  midiaTipo: { not: null },
  OR: [
    { pecaId: null },
    {
      peca: {
        arquivado: false,
        status: { notIn: [...STATUS_FORA_DO_FEED] },
      },
    },
  ],
};

// Curtidas iniciais exibidas no feed: de 37 a 55, sorteadas pelo id do post para o
// número não mudar a cada visita. Não vão para o banco: o painel mostra só as reais.
function curtidasIniciais(postId: string) {
  let hash = 0;
  for (const letra of postId) hash = (hash * 31 + letra.charCodeAt(0)) >>> 0;
  return 37 + (hash % 19);
}

export async function listarReelsPublicos(): Promise<ReelPublico[]> {
  const [ocultarVendidos, semNatal, posts] = await Promise.all([
    vendidosOcultos(),
    postsSemNatal(),
    prisma.reelPost.findMany({
      where: whereReelVisivel,
      orderBy: [{ ordem: "asc" }, { createdAt: "desc" }],
      include: {
        peca: { select: { status: true } },
        _count: {
          select: { curtidas: true, comentarios: { where: { aprovado: true } } },
        },
      },
    }),
  ]);

  return posts.flatMap((post) =>
    post.midiaUrl && post.midiaTipo
      ? [
          {
            id: post.id,
            marca: post.marca,
            modelo: post.modelo,
            ano: post.ano,
            tamanhoCaixa: post.tamanhoCaixa,
            materialCaixa: acentuarMaterial(post.materialCaixa),
            preco: post.preco === null ? null : Number(post.preco),
            legenda: post.legenda,
            midiaTipo: post.midiaTipo,
            midiaUrl: post.midiaUrl,
            capaUrl: post.capaUrl,
            fotos: post.midiaTipo === "IMAGEM" ? [post.midiaUrl, ...post.fotosExtras] : [],
            vendido: !ocultarVendidos && estaVendido(post),
            // Vendido fica fora do Natal, mesmo com o selo "Vendido" oculto
            condicaoNatal: !semNatal.has(post.id) && !estaVendido(post),
            curtidas: curtidasIniciais(post.id) + post._count.curtidas,
            comentarios: post._count.comentarios,
          },
        ]
      : [],
  );
}
