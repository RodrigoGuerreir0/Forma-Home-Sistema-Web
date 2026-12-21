// Ajudas para classificar compras do cartão: categorias mais usadas e sugestão pela descrição.

export const SEM = "__sem";
export const PAG = "__pagamento";

/** Descrição sem número de parcela, datas e espaços extras ("LOJA X 02/10" -> "loja x"). */
export const chaveDescricao = (d) => String(d || "").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\b(parc(ela)?\.?\s*)?\d{1,2}\s*(\/|de)\s*\d{1,2}\b/g, " ")
  .replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/**
 * As `n` categorias mais usadas: primeiro pelo uso neste cartão, depois pelo uso geral (campo `usos` da lista de categorias).
 * Devolve [{ id, nome }].
 */
export function maisUsadas(itens, categorias, n = 9) {
  const cont = {};
  for (const i of itens) if (i.categoria_id && !i.pagamento) cont[i.categoria_id] = (cont[i.categoria_id] || 0) + 1;
  const porId = Object.fromEntries((categorias || []).map((c) => [c.id, c]));
  const ordem = Object.keys(cont).filter((id) => porId[id]).sort((a, b) => cont[b] - cont[a]);
  const resto = (categorias || []).filter((c) => !cont[c.id]).sort((a, b) => (b.usos || 0) - (a.usos || 0)).map((c) => c.id);
  return [...ordem, ...resto].slice(0, n).map((id) => ({ id, nome: porId[id].nome }));
}

/** Mapa descrição -> categoria mais usada para ela (das compras já classificadas). */
export function mapaSugestoes(itens) {
  const g = {};
  for (const i of itens) {
    if (!i.categoria_id || i.pagamento) continue;
    const k = chaveDescricao(i.descricao);
    if (!k) continue;
    const m = (g[k] ||= {});
    m[i.categoria_id] = (m[i.categoria_id] || 0) + 1;
  }
  const out = {};
  for (const [k, m] of Object.entries(g)) out[k] = Object.entries(m).sort((a, b) => b[1] - a[1])[0][0];
  return out;
}
