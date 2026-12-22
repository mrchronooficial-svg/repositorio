import { createWriteStream } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { nanoid } from "nanoid";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@gestaomrchrono/auth";
import prisma from "@gestaomrchrono/db";
import { EXTENSAO_POR_TIPO, TAMANHO_MAXIMO_MIDIA } from "@/lib/reels/midia";

// Upload de videos e fotos do Catalogo Reels.
// Producao: o navegador envia direto para o Vercel Blob; aqui so autorizamos (POST),
// porque a Vercel limita o corpo de uma requisicao a 4,5MB.
// Localhost sem token do Blob: o arquivo e gravado em public/uploads-local (PUT).

const usaDiscoLocal = () =>
  !process.env.BLOB_READ_WRITE_TOKEN && process.env.NODE_ENV !== "production";

async function podeEnviar(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return false;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { ativo: true, nivel: true },
  });
  return user?.ativo === true && user.nivel !== "FUNCIONARIO";
}

const semPermissao = () =>
  NextResponse.json({ error: "Sem permissão para enviar arquivos" }, { status: 403 });

export async function GET(request: NextRequest) {
  if (!(await podeEnviar(request))) return semPermissao();
  return NextResponse.json({ destino: usaDiscoLocal() ? "local" : "blob" });
}

export async function POST(request: NextRequest) {
  if (!(await podeEnviar(request))) return semPermissao();
  try {
    const resposta = await handleUpload({
      body: (await request.json()) as HandleUploadBody,
      request,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: Object.keys(EXTENSAO_POR_TIPO),
        maximumSizeInBytes: TAMANHO_MAXIMO_MIDIA,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(resposta);
  } catch (error) {
    console.error("Erro ao autorizar upload do reel:", error);
    return NextResponse.json({ error: "Erro ao autorizar o envio" }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  if (!usaDiscoLocal()) {
    return NextResponse.json({ error: "Não disponível" }, { status: 404 });
  }
  if (!(await podeEnviar(request))) return semPermissao();

  const extensao = EXTENSAO_POR_TIPO[request.headers.get("content-type") ?? ""];
  if (!extensao || !request.body) {
    return NextResponse.json({ error: "Tipo de arquivo não permitido" }, { status: 400 });
  }

  const dir = path.join(process.cwd(), "public", "uploads-local");
  const nome = `${nanoid()}.${extensao}`;
  const destino = path.join(dir, nome);
  let recebido = 0;
  const limite = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      recebido += chunk.length;
      if (recebido > TAMANHO_MAXIMO_MIDIA) callback(new Error("Arquivo muito grande"));
      else callback(null, chunk);
    },
  });

  try {
    await mkdir(dir, { recursive: true });
    await pipeline(
      Readable.fromWeb(request.body as NodeReadableStream<Uint8Array>),
      limite,
      createWriteStream(destino),
    );
    return NextResponse.json({ url: `/uploads-local/${nome}` });
  } catch (error) {
    await rm(destino, { force: true });
    console.error("Erro no upload local do reel:", error);
    return NextResponse.json({ error: "Erro ao enviar o arquivo" }, { status: 500 });
  }
}
