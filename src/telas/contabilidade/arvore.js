// Árvore do plano de contas a partir dos códigos ("1", "1.1", "1.1.3", "1.1.3.01"...).
// O pai de uma conta é o maior código da lista que é prefixo dela (funciona mesmo se faltar um nível).

/** { pai: {codigo: codigoPai|null}, filhos: {codigo: [codigos]}, prof: {codigo: profundidade} } */
export function montarArvore(itens) {
  const codigos = new Set(itens.map((i) => i.codigo));
  const pai = {}, filhos = {}, prof = {};
  for (const i of itens) {
    const partes = i.codigo.split(".");
    let p = null;
    for (let k = partes.length - 1; k > 0; k--) {
      const c = partes.slice(0, k).join(".");
      if (codigos.has(c)) { p = c; break; }
    }
    pai[i.codigo] = p;
    if (p) (filhos[p] ||= []).push(i.codigo);
  }
  for (const i of itens) {
    let d = 0, c = pai[i.codigo];
    while (c) { d++; c = pai[c]; }
    prof[i.codigo] = d;
  }
  return { pai, filhos, prof };
}

/** Ancestrais de um código (do pai até a raiz). */
export function ancestrais(arv, codigo) {
  const r = [];
  let c = arv.pai[codigo];
  while (c) { r.push(c); c = arv.pai[c]; }
  return r;
}

/**
 * Linhas que aparecem: sem busca, só as que têm todos os ancestrais abertos;
 * com busca (casa(item) => bool), as que casam e os ancestrais delas (que ficam "abertos" à força).
 */
export function visiveis(itens, arv, abertos, casa) {
  if (casa) {
    const mostrar = new Set();
    for (const i of itens) if (casa(i)) { mostrar.add(i.codigo); for (const a of ancestrais(arv, i.codigo)) mostrar.add(a); }
    return itens.filter((i) => mostrar.has(i.codigo));
  }
  return itens.filter((i) => ancestrais(arv, i.codigo).every((a) => abertos.has(a)));
}

/** Texto sem acento e minúsculo, para busca. */
export const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
