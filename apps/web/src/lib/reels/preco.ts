const PARCELAS = 12;

// Regra do Catálogo Reels: a parcela é sempre o valor à vista dividido por 10
export function textoPrecoReels(valorAVista: number): { parcelado: string; aVista: string } {
  return {
    parcelado: `${PARCELAS}x de ${formatarReais(valorAVista / 10)}`,
    aVista: `ou ${formatarReais(valorAVista)} à vista`,
  };
}

// Centavos só aparecem quando existem: R$ 1.000, mas R$ 1.234,50
function formatarReais(valor: number): string {
  const centavos = Math.round(valor * 100);
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: centavos % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
