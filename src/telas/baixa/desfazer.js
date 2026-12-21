// Desfazer baixas recém-registradas.
// POST /baixas não devolve o id da movimentação; então procuramos a operação nas movimentações do dia
// (mais recentes primeiro) e excluímos pela rota DELETE /baixas/:id, que devolve tudo ao estoque.

const combina = (g, s, comValor) => {
  if (g.motivo !== s.item.motivo) return false;
  if (comValor && Math.abs(Math.abs(g.valor) - Number(s.r?.custo_total || 0)) > 0.02) return false;
  if (s.item.alvo === "produto") return g.produtos.some((p) => p.nome === s.item.nome && Math.abs(p.quantidade - s.item.quantidade) < 1e-6);
  return g.produtos.length === 0 && g.itens.some((i) => i.insumo_id === s.item.alvo_id);
};

/** Devolve, para cada baixa registrada, o id de uma movimentação dela (ou null se não achou). */
export async function localizar(api, sucessos) {
  const ids = sucessos.map((s) => s.r?.mov_id || s.r?.movimentacao_id || null);
  if (ids.every(Boolean)) return ids;
  const porData = {};
  for (const d of [...new Set(sucessos.map((s) => s.item.data))]) {
    const r = await api("get", "/movimentacoes/operacoes", null, { inicio: d, fim: d, limite: 500 });
    porData[d] = r.operacoes.filter((g) => (g.tipo === "baixa_manual" || g.tipo === "ajuste") && g.valor <= 0 && !g.documento);
  }
  const usados = new Set();
  return sucessos.map((s, k) => {
    if (ids[k]) return ids[k];
    const ops = porData[s.item.data] || [];
    const g = ops.find((x) => !usados.has(x.id) && combina(x, s, true)) || ops.find((x) => !usados.has(x.id) && combina(x, s, false));
    if (!g) return null;
    usados.add(g.id);
    return g.itens[0]?.id || null;
  });
}

/** Exclui as baixas; devolve quantas foram desfeitas e quantas não deu. */
export async function desfazer(api, sucessos) {
  const ids = await localizar(api, sucessos);
  let ok = 0;
  let falhou = 0;
  for (const id of ids) {
    if (!id) { falhou++; continue; }
    try { await api("delete", `/baixas/${id}`); ok++; } catch { falhou++; }
  }
  return { ok, falhou };
}
