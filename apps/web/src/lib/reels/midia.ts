export const TAMANHO_MAXIMO_MIDIA = 200 * 1024 * 1024; // 200MB

export const MAXIMO_FOTOS = 10; // o mesmo limite é conferido no servidor

export const EXTENSAO_POR_TIPO: Record<string, string> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
