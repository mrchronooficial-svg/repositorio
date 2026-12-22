import { headers } from "next/headers";

// Endereço público do site, para montar links absolutos no servidor
export async function obterOrigem() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3010";
  const protocolo = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

// Safari 26 ou mais novo no iPhone: barras translúcidas, com a página por trás
export async function temBarrasTranslucidas(): Promise<boolean> {
  const navegador = (await headers()).get("user-agent") ?? "";
  const versao = /iPhone.*Version\/(\d+).*Safari/.exec(navegador)?.[1];
  return Number(versao ?? 0) >= 26;
}
