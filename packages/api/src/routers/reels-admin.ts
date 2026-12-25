import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, socioOuAdminProcedure } from "../index";
import prisma from "@gestaomrchrono/db";
import { registrarAuditoria } from "../services/auditoria.service";
import {
  acessosReelsUltimaHora,
  CHAVE_OCULTAR_VENDIDOS,
  definirCondicaoNatal,
  estaVendido,
  MAXIMO_FOTOS,
  postsSemNatal,
  STATUS_FORA_DO_FEED,
  vendidosOcultos,
} from "../services/reels.service";

// ============================================
// CATÁLOGO REELS — Router administrativo (Admin/Sócio)
// Nenhuma operação daqui altera a peça do estoque ou suas fotos.
// ============================================

const urlMidia = z
  .string()
  .regex(/^(https:\/\/|\/uploads)/, "Endereço de mídia inválido");

const dadosPost = z
  .object({
    marca: z.string().trim().min(1, "Informe a marca").max(80),
    modelo: z.string().trim().min(1, "Informe o modelo").max(120),
    ano: z.number().int().min(1800).max(2100).nullable(),
    tamanhoCaixa: z.number().positive().max(100).nullable(),
    materialCaixa: z.string().trim().max(80).nullable(),
    preco: z.number().positive().max(99_999_999).nullable(),
    legenda: z.string().trim().max(1000).nullable(),
    midiaTipo: z.enum(["VIDEO", "IMAGEM"]).nullable(),
    midiaUrl: urlMidia.nullable(),
    capaUrl: urlMidia.nullable(),
    fotosExtras: z.array(urlMidia).max(MAXIMO_FOTOS - 1).optional(), // ausente em abas antigas
    publicado: z.boolean(),
    vendido: z.boolean().optional(), // ausente em abas abertas antes de uma atualizacao: mantem o valor atual
  })
  .refine((d) => (d.midiaTipo === null) === (d.midiaUrl === null), {
    message: "Mídia inválida",
  })
  .refine((d) => !d.publicado || d.midiaUrl !== null, {
    message: "Adicione um vídeo ou uma foto antes de publicar",
  });

async function proximaOrdemNoTopo() {
  const { _min } = await prisma.reelPost.aggregate({ _min: { ordem: true } });
  return (_min.ordem ?? 1) - 1;
}

export const reelsAdminRouter = router({
  listar: socioOuAdminProcedure.query(async () => {
    const [semNatal, posts] = await Promise.all([
      postsSemNatal(),
      prisma.reelPost.findMany({
        orderBy: [{ ordem: "asc" }, { createdAt: "desc" }],
        include: {
          peca: { select: { id: true, sku: true, status: true, arquivado: true } },
          _count: {
            select: { curtidas: true, comentarios: { where: { aprovado: true } } },
          },
        },
      }),
    ]);

    return posts.map(({ peca, preco, _count, ...post }) => ({
      ...post,
      preco: preco === null ? null : Number(preco),
      peca: peca && { id: peca.id, sku: peca.sku },
      vendido: estaVendido({ vendido: post.vendido, peca }),
      condicaoNatal: !semNatal.has(post.id),
      foraDoFeed:
        peca !== null &&
        (peca.arquivado ||
          STATUS_FORA_DO_FEED.some((status) => status === peca.status)),
      curtidas: _count.curtidas,
      comentarios: _count.comentarios,
    }));
  }),

  vendidosOcultos: socioOuAdminProcedure.query(() => vendidosOcultos()),

  acessosUltimaHora: socioOuAdminProcedure.query(() => acessosReelsUltimaHora()),

  // Esconde ou volta a mostrar o selo "Vendido" para os clientes, em todos os posts
  ocultarVendidos: socioOuAdminProcedure
    .input(z.object({ ocultar: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const valor = String(input.ocultar);
      await prisma.configuracao.upsert({
        where: { chave: CHAVE_OCULTAR_VENDIDOS },
        update: { valor },
        create: { chave: CHAVE_OCULTAR_VENDIDOS, valor },
      });
      await registrarAuditoria({
        userId: ctx.user.id,
        acao: input.ocultar ? "OCULTAR_VENDIDOS" : "MOSTRAR_VENDIDOS",
        entidade: "REEL_POST",
      });
      return { success: true };
    }),

  // Peças do estoque que ainda não têm post
  listarEstoque: socioOuAdminProcedure
    .input(z.object({ busca: z.string().trim().max(100), vendidas: z.boolean().default(false) }))
    .query(async ({ input }) => {
      const contem = { contains: input.busca, mode: "insensitive" as const };
      const pecas = await prisma.peca.findMany({
        where: {
          arquivado: false,
          status: input.vendidas
            ? "VENDIDA"
            : { notIn: ["VENDIDA", ...STATUS_FORA_DO_FEED] },
          reelPost: null,
          ...(input.busca && {
            OR: [{ marca: contem }, { modelo: contem }, { sku: contem }],
          }),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true,
          sku: true,
          marca: true,
          modelo: true,
          ano: true,
          status: true,
          valorEstimadoVenda: true,
          fotos: { take: 1, orderBy: { ordem: "asc" }, select: { url: true } },
        },
      });
      return pecas.map(({ fotos, valorEstimadoVenda, ...peca }) => ({
        ...peca,
        preco: Number(valorEstimadoVenda),
        fotoUrl: fotos[0]?.url ?? null,
      }));
    }),

  // Copia os dados da peça para um rascunho independente
  importar: socioOuAdminProcedure
    .input(z.object({ pecaIds: z.array(z.string().cuid()).min(1).max(200) }))
    .mutation(async ({ input, ctx }) => {
      const pecas = await prisma.peca.findMany({
        where: {
          id: { in: input.pecaIds },
          arquivado: false,
          status: { notIn: [...STATUS_FORA_DO_FEED] },
        },
        orderBy: { createdAt: "asc" },
        include: { fotos: { take: MAXIMO_FOTOS, orderBy: { ordem: "asc" } } },
      });
      const topo = await proximaOrdemNoTopo();

      const { count } = await prisma.reelPost.createMany({
        data: pecas.map((peca, i) => {
          const [fotoUrl = null, ...fotosExtras] = peca.fotos.map((foto) => foto.url);
          return {
            pecaId: peca.id,
            marca: peca.marca,
            modelo: peca.modelo,
            ano: peca.ano,
            tamanhoCaixa: peca.tamanhoCaixa,
            materialCaixa: peca.materialCaixa,
            preco: peca.valorEstimadoVenda,
            midiaTipo: fotoUrl ? ("IMAGEM" as const) : null,
            midiaUrl: fotoUrl,
            fotosExtras,
            ordem: topo - i,
          };
        }),
        skipDuplicates: true,
      });

      await registrarAuditoria({
        userId: ctx.user.id,
        acao: "IMPORTAR",
        entidade: "REEL_POST",
        detalhes: { skus: pecas.map((p) => p.sku) },
      });
      return { count };
    }),

  salvar: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid().nullable(), dados: dadosPost }))
    .mutation(async ({ input, ctx }) => {
      const post = input.id
        ? await prisma.reelPost.update({
            where: { id: input.id },
            data: input.dados,
          })
        : await prisma.reelPost.create({
            data: { ...input.dados, ordem: await proximaOrdemNoTopo() },
          });

      await registrarAuditoria({
        userId: ctx.user.id,
        acao: input.id ? "EDITAR" : "CRIAR",
        entidade: "REEL_POST",
        entidadeId: post.id,
      });
      return { id: post.id };
    }),

  publicar: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid(), publicado: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      const post = await prisma.reelPost.findUniqueOrThrow({
        where: { id: input.id },
      });
      if (input.publicado && !post.midiaUrl) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Adicione um vídeo ou uma foto antes de publicar",
        });
      }
      await prisma.reelPost.update({
        where: { id: input.id },
        data: { publicado: input.publicado },
      });
      await registrarAuditoria({
        userId: ctx.user.id,
        acao: input.publicado ? "PUBLICAR" : "DESPUBLICAR",
        entidade: "REEL_POST",
        entidadeId: input.id,
      });
      return { success: true };
    }),

  // Liga ou desliga a pílula "Condição Natal" do post para os clientes
  condicaoNatal: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid(), ligada: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      await prisma.reelPost.findUniqueOrThrow({ where: { id: input.id }, select: { id: true } });
      await definirCondicaoNatal(input.id, input.ligada);
      await registrarAuditoria({
        userId: ctx.user.id,
        acao: input.ligada ? "LIGAR_CONDICAO_NATAL" : "DESLIGAR_CONDICAO_NATAL",
        entidade: "REEL_POST",
        entidadeId: input.id,
      });
      return { success: true };
    }),

  // Troca de posição com o vizinho, renumerando a lista
  mover: socioOuAdminProcedure
    .input(
      z.object({ id: z.string().cuid(), direcao: z.enum(["antes", "depois"]) }),
    )
    .mutation(async ({ input }) => {
      const posts = await prisma.reelPost.findMany({
        orderBy: [{ ordem: "asc" }, { createdAt: "desc" }],
        select: { id: true, ordem: true },
      });
      const de = posts.findIndex((p) => p.id === input.id);
      const para = input.direcao === "antes" ? de - 1 : de + 1;
      const atual = posts[de];
      const vizinho = posts[para];
      if (!atual || !vizinho) return { success: true };

      posts[de] = vizinho;
      posts[para] = atual;
      await prisma.$transaction(
        posts.flatMap((p, ordem) =>
          p.ordem === ordem
            ? []
            : [prisma.reelPost.update({ where: { id: p.id }, data: { ordem } })],
        ),
      );
      return { success: true };
    }),

  // Arrastar e soltar: põe o post antes ou depois de outro, renumerando a lista
  posicionar: socioOuAdminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        alvoId: z.string().cuid(),
        lado: z.enum(["antes", "depois"]),
      }),
    )
    .mutation(async ({ input }) => {
      const posts = await prisma.reelPost.findMany({
        orderBy: [{ ordem: "asc" }, { createdAt: "desc" }],
        select: { id: true, ordem: true },
      });
      const movido = posts.find((p) => p.id === input.id);
      const nova = posts.filter((p) => p.id !== input.id);
      const alvo = nova.findIndex((p) => p.id === input.alvoId);
      if (!movido || alvo === -1) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "A lista mudou. Atualize a página e tente de novo.",
        });
      }
      nova.splice(input.lado === "antes" ? alvo : alvo + 1, 0, movido);
      await prisma.$transaction(
        nova.flatMap((p, ordem) =>
          p.ordem === ordem
            ? []
            : [prisma.reelPost.update({ where: { id: p.id }, data: { ordem } })],
        ),
      );
      return { success: true };
    }),

  // Remove só o post; a peça continua no estoque
  excluir: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ input, ctx }) => {
      const post = await prisma.reelPost.delete({ where: { id: input.id } });
      await definirCondicaoNatal(input.id, true); // limpa a configuração do post
      await registrarAuditoria({
        userId: ctx.user.id,
        acao: "EXCLUIR",
        entidade: "REEL_POST",
        entidadeId: input.id,
        detalhes: { marca: post.marca, modelo: post.modelo },
      });
      return { success: true };
    }),

  listarComentarios: socioOuAdminProcedure.query(() =>
    prisma.reelComentario.findMany({
      orderBy: [{ aprovado: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: { post: { select: { marca: true, modelo: true } } },
    }),
  ),

  aprovarComentario: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ input }) => {
      await prisma.reelComentario.update({
        where: { id: input.id },
        data: { aprovado: true },
      });
      return { success: true };
    }),

  excluirComentario: socioOuAdminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ input }) => {
      await prisma.reelComentario.delete({ where: { id: input.id } });
      return { success: true };
    }),
});
