// Contas da baixa manual: o que cada item tira do estoque, o que a lista (carrinho) já reservou e o custo estimado.

export const DEVOLUCAO = "devolucao_fornecedor";

export const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};

/** Insumos que saem do estoque para baixar `qtd` do produto ou do insumo escolhido. */
export function calcularNecessidades(alvo, alvoId, qtd, insumos, produtos) {
  if (!alvoId || !(qtd > 0)) return [];
  if (alvo === "insumo") {
    const i = insumos.find((x) => x.id === alvoId);
    return i ? [{ ...i, necessario: qtd }] : [];
  }
  const p = produtos.find((x) => x.id === alvoId);
  return (p?.ficha || [])
    .map((f) => ({ ...insumos.find((i) => i.id === f.insumo_id), necessario: f.quantidade * qtd }))
    .filter((l) => l.id);
}

/** Quanto de cada insumo os itens da lista já vão tirar: { insumo_id: quantidade }. */
export function reservas(carrinho) {
  const r = {};
  for (const it of carrinho) for (const [id, q] of Object.entries(it.consumo)) r[id] = (r[id] || 0) + q;
  return r;
}

/** Linhas com o estoque disponível descontando a lista; `falta` quando sai mais do que há. */
export function comDisponivel(linhas, reservado) {
  return linhas.map((l) => {
    const disponivel = (l.estoque_atual || 0) - (reservado[l.id] || 0);
    return { ...l, disponivel, falta: l.necessario > disponivel + 1e-9 };
  });
}

export const custoLinhas = (linhas) => linhas.reduce((s, l) => s + l.necessario * (l.custo_medio || 0), 0);
