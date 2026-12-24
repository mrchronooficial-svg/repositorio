import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../index";
import prisma from "@gestaomrchrono/db";
import { registrarAcessoReels, whereReelVisivel } from "../services/reels.service";
import {
  checkRateLimit,
  maybeCleanupBuckets,
} from "../services/rate-limit.service";

// ============================================
// CATÁLOGO REELS — Router público (sem login)
// ============================================

function limitarPorIp(acao: string, ip: string, max: number, windowMs: number) {
  maybeCleanupBuckets();
  const { allowed } = checkRateLimit(`reels:${acao}:${ip}`, { max, windowMs });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Muitas tentativas. Aguarde um pouco e tente de novo.",
    });
  }
}

async function exigirReelVisivel(postId: string) {
  const post = await prisma.reelPost.findFirst({
    where: { id: postId, ...whereReelVisivel },
    select: { id: true },
  });
  if (!post) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Este relógio não está mais disponível.",
    });
  }
}

export const reelsRouter = router({
  // Uma chamada por abertura da página. O limite é alto porque, na rede de celular,
  // muitos clientes diferentes chegam com o mesmo IP.
  registrarAcesso: publicProcedure
    .input(z.object({ visitanteId: z.string().uuid() }))
    .mutation(async ({ input, ctx }) => {
      limitarPorIp("acesso", ctx.ip, 300, 60_000);
      await registrarAcessoReels(input.visitanteId);
      return { success: true };
    }),

  // Define o estado da curtida (repetir a chamada não duplica)
  curtir: publicProcedure
    .input(
      z.object({
        postId: z.string().cuid(),
        visitanteId: z.string().uuid(),
        curtido: z.boolean(),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      limitarPorIp("curtir", ctx.ip, 120, 60_000);
      const { postId, visitanteId, curtido } = input;

      if (curtido) {
        await exigirReelVisivel(postId);
        await prisma.reelCurtida.createMany({
          data: [{ postId, visitanteId }],
          skipDuplicates: true,
        });
      } else {
        await prisma.reelCurtida.deleteMany({ where: { postId, visitanteId } });
      }
      return { success: true };
    }),

  listarComentarios: publicProcedure
    .input(z.object({ postId: z.string().cuid() }))
    .query(({ input }) =>
      prisma.reelComentario.findMany({
        where: { aprovado: true, post: { id: input.postId, ...whereReelVisivel } },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, nome: true, texto: true, createdAt: true },
      }),
    ),

  // Fica pendente até ser aprovado na aba Catálogo Reels
  comentar: publicProcedure
    .input(
      z.object({
        postId: z.string().cuid(),
        nome: z.string().trim().min(2, "Informe seu nome").max(40),
        texto: z.string().trim().min(1, "Escreva um comentário").max(300),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      limitarPorIp("comentar", ctx.ip, 5, 5 * 60_000);
      await exigirReelVisivel(input.postId);
      return prisma.reelComentario.create({
        data: input,
        select: { id: true, nome: true, texto: true, createdAt: true },
      });
    }),
});
