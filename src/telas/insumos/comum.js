import { useEffect, useState } from "react";
import { num } from "@/lib/format";
import { temConsumo, nomeConsumo, nomeCompra, plural, compraTexto, consumoTexto } from "@/lib/unidades";

// Peças comuns da área Insumos: grupos, unidades exibidas e o nível do estoque.

export const GRUPOS = {
  producao: { titulo: "Produção (CMV)", curto: "Produção", ajuda: "Vira vaso. A baixa entra no CMV.", ativo: "border-brand-600 bg-brand-50 text-brand-900" },
  uso_consumo: { titulo: "Uso e consumo", curto: "Uso e consumo", ajuda: "Material da empresa. A baixa é despesa, fora do CMV.", ativo: "border-brand-600 bg-brand-50 text-brand-900" },
};

export const grupoDe = (i) => i.grupo || "producao";

export const embalagemTexto = (i) => (i.embalagem_qtd ? `1 ${i.embalagem_nome || "embalagem"} = ${num(i.embalagem_qtd)} ${temConsumo(i) ? plural(nomeConsumo(i), i.embalagem_qtd) : i.unidade}` : "");

// ---------- unidade única na tela ----------
// Insumo com embalagem aparece na unidade de compra (rolos, placas); o resto na unidade de uso.
// Estoque, mínimo, falta e histórico usam sempre a mesma unidade.

/** "2,4 rolos" ou "350 g" */
export const qtdTexto = (i, q) => (i.embalagem_qtd ? compraTexto(i, q) : `${num(q)} ${i.unidade}`);
/** detalhe na unidade de consumo ("2.400 g"); vazio quando não há embalagem */
export const qtdDetalhe = (i, q) => (i.embalagem_qtd ? consumoTexto(i, q) : "");
/** nome da unidade exibida ("rolos", "g") */
export const unidadeExib = (i) => (i.embalagem_qtd ? plural(nomeCompra(i), 2) : i.unidade);
const limpo = (v) => String(Number((Number(v) || 0).toPrecision(10)));
/** valor gravado (unidade de uso) → número no campo (unidade exibida) */
export const paraExib = (i, q) => limpo(i.embalagem_qtd ? q / i.embalagem_qtd : q);
/** número do campo (unidade exibida) → valor a gravar (unidade de uso) */
export const deExib = (i, v) => Number(((Number(v) || 0) * (i.embalagem_qtd || 1)).toPrecision(12));

// ---------- nível do estoque ----------

/** crítico: abaixo do mínimo · atenção: até 1,5× o mínimo · ok: acima · sem: sem mínimo cadastrado */
export function nivelDe(estoque, minimo) {
  if (!(minimo > 0)) return "sem";
  if (estoque < minimo) return "critico";
  if (estoque <= minimo * 1.5) return "atencao";
  return "ok";
}
export const nivel = (i, minimo = i.estoque_minimo) => nivelDe(i.estoque_atual, minimo);
export const pctMinimo = (i, minimo = i.estoque_minimo) => (minimo > 0 ? i.estoque_atual / minimo : null);
export const PESO_NIVEL = { critico: 0, atencao: 1, ok: 2, sem: 3 };

export const NIVEL = {
  critico: { label: "Crítico", barra: "bg-red-500", selo: "bg-red-50 text-red-700 border-red-200", ponto: "bg-red-500", texto: "text-red-700" },
  atencao: { label: "Atenção", barra: "bg-amber-500", selo: "bg-amber-50 text-amber-800 border-amber-200", ponto: "bg-amber-500", texto: "text-amber-800" },
  ok: { label: "OK", barra: "bg-green-500", selo: "bg-green-50 text-green-800 border-green-200", ponto: "bg-green-500", texto: "text-green-700" },
  sem: { label: "Sem mínimo", barra: "bg-neutro-300", selo: "bg-neutro-50 text-neutro-600 border-neutro-200", ponto: "bg-neutro-300", texto: "text-neutro-500" },
};

/** Ordenações da lista. */
export const ORDENS = {
  nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR"),
  nivel: (a, b) => {
    const pa = pctMinimo(a), pb = pctMinimo(b);
    if (pa === null || pb === null) return (pa === null) - (pb === null) || a.nome.localeCompare(b.nome, "pt-BR");
    return pa - pb;
  },
  valor: (a, b) => b.valor_estoque - a.valor_estoque,
};

/** Corpo completo do PUT /insumos/:id a partir do insumo gravado (a API exige todos os campos). */
export const corpoInsumo = (i, extra = {}) => ({
  nome: i.nome, unidade: i.unidade, estoque_minimo: i.estoque_minimo, embalagem_nome: i.embalagem_qtd ? i.embalagem_nome || "" : "",
  embalagem_qtd: i.embalagem_qtd || null, unidade_consumo_nome: i.embalagem_qtd ? i.unidade_consumo_nome || "" : "",
  corte_isopor: !!i.corte_isopor, grupo: grupoDe(i), ...extra,
});

/** true quando a tela tem pelo menos a largura dada (decide tabela ou cartões sem duplicar elementos). */
export function useLargura(minPx = 768) {
  const consulta = `(min-width: ${minPx}px)`;
  const [ok, setOk] = useState(() => (typeof window === "undefined" ? true : window.matchMedia(consulta).matches));
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const f = (e) => setOk(e.matches);
    setOk(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, [consulta]);
  return ok;
}
