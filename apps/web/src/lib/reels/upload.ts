import { upload } from "@vercel/blob/client";
import { EXTENSAO_POR_TIPO, TAMANHO_MAXIMO_MIDIA } from "./midia";

const ROTA = "/api/reels-upload";

export interface MidiaEnviada {
  midiaTipo: "VIDEO" | "IMAGEM";
  midiaUrl: string;
  capaUrl: string | null;
}

function enviarLocal(arquivo: Blob, onProgresso: (pct: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", ROTA);
    xhr.setRequestHeader("content-type", arquivo.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgresso((e.loaded / e.total) * 100);
    };
    xhr.onerror = () => reject(new Error("Falha na conexão durante o envio"));
    xhr.onload = () => {
      const resposta: { url?: string; error?: string } = JSON.parse(
        xhr.responseText || "{}",
      );
      if (xhr.status === 200 && resposta.url) resolve(resposta.url);
      else reject(new Error(resposta.error ?? "Erro ao enviar o arquivo"));
    };
    xhr.send(arquivo);
  });
}

async function enviarArquivo(arquivo: Blob, onProgresso: (pct: number) => void) {
  const res = await fetch(ROTA);
  if (!res.ok) throw new Error("Sem permissão para enviar arquivos");
  const { destino }: { destino: "local" | "blob" } = await res.json();

  if (destino === "local") return enviarLocal(arquivo, onProgresso);

  const blob = await upload(`reels/midia.${EXTENSAO_POR_TIPO[arquivo.type]}`, arquivo, {
    access: "public",
    handleUploadUrl: ROTA,
    contentType: arquivo.type,
    multipart: arquivo.size > 20 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgresso(percentage),
  });
  return blob.url;
}

// Extrai um quadro do vídeo para a capa. Também serve de teste: se o navegador
// não decodifica o vídeo (ex.: HEVC do iPhone), parte dos clientes também não veria.
function gerarCapa(arquivo: File) {
  return new Promise<Blob>((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(arquivo);
    const encerrar = () => {
      clearTimeout(limite);
      URL.revokeObjectURL(url);
    };
    const falhar = () => {
      encerrar();
      reject(
        new Error(
          "Este vídeo não toca em todos os celulares. Exporte em MP4 (H.264) e envie de novo.",
        ),
      );
    };
    const limite = setTimeout(falhar, 20_000);

    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = falhar;
    video.onloadeddata = () => {
      if (!video.videoWidth) return falhar();
      video.currentTime = Number.isFinite(video.duration)
        ? Math.min(0.1, video.duration / 2)
        : 0.1;
    };
    video.onseeked = () => {
      const escala = Math.min(1, 1080 / video.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(video.videoWidth * escala);
      canvas.height = Math.round(video.videoHeight * escala);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (capa) => {
          if (!capa) return falhar();
          encerrar();
          resolve(capa);
        },
        "image/jpeg",
        0.82,
      );
    };
    video.src = url;
  });
}

export async function enviarMidia(
  arquivo: File,
  onProgresso: (pct: number) => void,
): Promise<MidiaEnviada> {
  if (!EXTENSAO_POR_TIPO[arquivo.type]) {
    throw new Error("Formato não aceito. Use vídeo MP4, MOV ou WebM, ou foto JPG, PNG ou WebP.");
  }
  if (arquivo.size > TAMANHO_MAXIMO_MIDIA) {
    throw new Error("Arquivo muito grande (máximo 200 MB)");
  }

  if (arquivo.type.startsWith("image/")) {
    return {
      midiaTipo: "IMAGEM",
      midiaUrl: await enviarArquivo(arquivo, onProgresso),
      capaUrl: null,
    };
  }

  const capa = await gerarCapa(arquivo);
  const capaUrl = await enviarArquivo(capa, () => {});
  return {
    midiaTipo: "VIDEO",
    midiaUrl: await enviarArquivo(arquivo, onProgresso),
    capaUrl,
  };
}
