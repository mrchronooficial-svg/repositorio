// Identidade anônima do cliente, guardada apenas no navegador dele.
const CHAVE_ID = "reels_visitante";
const CHAVE_CURTIDOS = "reels_curtidos";
const CHAVE_NOME = "reels_nome";

function ler(chave: string) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null; // armazenamento bloqueado (ex.: navegação privada)
  }
}

function gravar(chave: string, valor: string) {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // sem armazenamento, vale só para esta visita
  }
}

let idEmMemoria: string | null = null;

// crypto.randomUUID só existe em HTTPS/localhost; getRandomValues existe sempre
function novoUuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export function obterVisitanteId() {
  idEmMemoria ??= ler(CHAVE_ID);
  if (!idEmMemoria) {
    idEmMemoria = novoUuid();
    gravar(CHAVE_ID, idEmMemoria);
  }
  return idEmMemoria;
}

export function lerCurtidos(): Set<string> {
  try {
    const lista: unknown = JSON.parse(ler(CHAVE_CURTIDOS) ?? "[]");
    return new Set(Array.isArray(lista) ? lista.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export const gravarCurtidos = (ids: Set<string>) =>
  gravar(CHAVE_CURTIDOS, JSON.stringify([...ids]));

export const lerNome = () => ler(CHAVE_NOME) ?? "";
export const gravarNome = (nome: string) => gravar(CHAVE_NOME, nome);
