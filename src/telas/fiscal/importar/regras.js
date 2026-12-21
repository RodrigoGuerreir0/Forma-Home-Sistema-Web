import { sugerirFator } from "@/lib/nfe";

export const NOVO = "__novo__";
export const IMOB = "__imobilizado__";
export const CONTAS_IMOB = [["1.2.3.01", "Máquinas e equipamentos", 10], ["1.2.3.02", "Móveis e utensílios", 10], ["1.2.3.03", "Computadores e periféricos", 5],
  ["1.2.3.04", "Veículos", 5], ["1.2.3.05", "Instalações e benfeitorias", 10], ["1.2.3.06", "Ferramentas", 5]];

const vida = (v) => Number(String(v ?? "").replace(",", "."));

/** O item já tem tudo para dar entrada? */
export function itemPronto(i) {
  if (i.insumo_id === IMOB) return !!(i.imobNome || "").trim() && vida(i.imobVida) > 0;
  return !!i.insumo_id && Number(i.fator) > 0 && (i.insumo_id !== NOVO || !!(i.novoNome || "").trim());
}

/** O que falta no item, em poucas palavras. */
export function faltaNoItem(i) {
  if (!i.insumo_id) return "escolher o insumo";
  if (i.insumo_id === IMOB) return !(i.imobNome || "").trim() ? "dar nome ao bem" : "informar a vida útil";
  if (i.insumo_id === NOVO && !(i.novoNome || "").trim()) return "dar nome ao insumo novo";
  if (!(Number(i.fator) > 0)) return "informar o fator";
  return "";
}

/** Item com o insumo escolhido (v = id do insumo, NOVO ou IMOB), já com o fator sugerido. */
export function aplicarInsumo(item, v, insumos) {
  if (v === IMOB) {
    return { ...item, insumo_id: IMOB, auto: false, sugerido: false, fator: "1", imobNome: item.imobNome || item.xProd, imobConta: item.imobConta || "1.2.3.01", imobVida: item.imobVida || "10" };
  }
  const sel = insumos.find((i) => i.id === v);
  const u = v === NOVO ? item.novoUnidade : sel?.unidade;
  return { ...item, insumo_id: v, auto: false, sugerido: false, fator: String(sugerirFator(item.uCom, u, sel)) };
}

// ---------- sugestão de insumo pelo nome do produto da nota ----------

const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const PARADAS = new Set(["de", "da", "do", "das", "dos", "com", "para", "em", "e", "a", "o", "p", "c", "x", "un", "und", "pc", "cx", "kg", "gr", "mm", "cm", "ml", "lt"]);
const palavras = (t) => simples(t).replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 2 && !PARADAS.has(w));
const parecidas = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

/** Insumo cujo nome mais se parece com o produto da nota (ou null se nenhum chega perto). */
export function sugerirInsumo(xProd, insumos) {
  const a = palavras(xProd);
  if (!a.length || !insumos?.length) return null;
  let melhor = null;
  let nota = 0;
  for (const ins of insumos) {
    const b = palavras(ins.nome);
    if (!b.length) continue;
    const comum = b.filter((w) => a.some((x) => parecidas(x, w))).length;
    if (!comum) continue;
    const s = (comum / b.length) * 0.7 + (comum / a.length) * 0.3;
    if (s > nota) { nota = s; melhor = ins; }
  }
  return nota >= 0.45 ? melhor : null;
}
