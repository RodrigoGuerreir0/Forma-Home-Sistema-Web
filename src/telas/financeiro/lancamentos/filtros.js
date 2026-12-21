import { hojeISO } from "@/lib/format";

// Filtros da tela de Lançamentos: o que fica salvo no navegador, o que vem pela URL e os períodos prontos.

export const TODOS = "todos";
export const CHAVE_FILTROS = "financeiro_lancamentos_filtros";
export const PADRAO = { conta: TODOS, inicio: "", fim: "", tipo: TODOS, situacao: TODOS, busca: "", valor: "", categoria: TODOS };
export const SITUACOES = [
  [TODOS, "Todas"], ["sem_identificacao", "Sem identificação"], ["com_nota", "Com nota"], ["com_categoria", "Com categoria"],
  ["sem_categoria", "Sem categoria"], ["aplicacao_sugerida", "Aplicações sugeridas"], ["aplicacao", "Aplicações/resgates"],
];

// "1.234,56", "1234,56" ou "1234.56" viram 1234.56
export const valorFiltro = (t) => {
  const s = String(t || "").replace(/[R$\s-]/g, "");
  if (!s) return 0;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s);
  return Number.isFinite(n) ? n : 0;
};

/** A busca digitada é um valor em dinheiro? ("150", "R$ 1.234,56", "-89,90") */
export const buscaEhValor = (t) => /^\s*[-+]?\s*(R\$)?\s*\d[\d.]*(,\d{1,2})?\s*$/i.test(String(t || "")) && valorFiltro(t) > 0;

export function filtrosSalvos() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE_FILTROS));
    if (!s || typeof s !== "object") return PADRAO;
    return Object.fromEntries(Object.keys(PADRAO).map((k) => [k, typeof s[k] === "string" ? s[k] : PADRAO[k]]));
  } catch {
    return PADRAO;
  }
}

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const ultimoDia = (ano, mes) => new Date(ano, mes, 0).getDate();

/**
 * Filtros vindos da URL (links do Dashboard, da Visão geral, da Conferência contábil, do Importar extrato).
 * Devolve null quando a URL não traz filtro: aí valem os filtros salvos.
 * Parâmetros: conta_id, categoria_id, situacao, sem_categoria=1, sem_identificacao=1, tipo (entrada|saida),
 * inicio, fim (AAAA-MM-DD), mes (AAAA-MM), busca, valor. Extras: conciliar=1 e lanc=<id> (abre o painel).
 */
export function filtrosDaUrl(sp) {
  if (!sp) return null;
  const g = (k) => (sp.get(k) || "").trim();
  const f = { ...PADRAO };
  let tem = false;
  const por = (k, v) => { if (v) { f[k] = v; tem = true; } };
  por("conta", g("conta_id"));
  por("categoria", g("categoria_id"));
  const sit = g("situacao");
  if (SITUACOES.some(([v]) => v === sit)) por("situacao", sit);
  if (g("sem_categoria") === "1") por("situacao", "sem_categoria");
  if (g("sem_identificacao") === "1") por("situacao", "sem_identificacao");
  if (["entrada", "saida"].includes(g("tipo"))) por("tipo", g("tipo"));
  if (DATA.test(g("inicio"))) por("inicio", g("inicio"));
  if (DATA.test(g("fim"))) por("fim", g("fim"));
  const mes = g("mes");
  if (/^\d{4}-\d{2}$/.test(mes)) {
    const [a, m] = mes.split("-").map(Number);
    por("inicio", `${mes}-01`);
    por("fim", `${mes}-${String(ultimoDia(a, m)).padStart(2, "0")}`);
  }
  por("busca", g("busca"));
  por("valor", g("valor"));
  const extras = { conciliar: g("conciliar") === "1", lanc: g("lanc") || null };
  return tem || extras.conciliar || extras.lanc ? { filtros: tem ? f : null, ...extras } : null;
}

/** Períodos prontos da pílula. */
export function periodos(hoje = hojeISO()) {
  const [a, m] = hoje.split("-").map(Number);
  const iso = (y, mm, d) => `${y}-${String(mm).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const pa = m === 1 ? a - 1 : a;
  const pm = m === 1 ? 12 : m - 1;
  const d30 = new Date(`${hoje}T12:00:00`);
  d30.setDate(d30.getDate() - 29);
  return {
    mes: { inicio: iso(a, m, 1), fim: "" },
    anterior: { inicio: iso(pa, pm, 1), fim: iso(pa, pm, ultimoDia(pa, pm)) },
    "30d": { inicio: d30.toISOString().slice(0, 10), fim: "" },
    tudo: { inicio: "", fim: "" },
  };
}

/** Qual período pronto bate com as datas escolhidas ("outro" quando nenhum). */
export function periodoAtual(f) {
  const p = periodos();
  return Object.keys(p).find((k) => p[k].inicio === f.inicio && p[k].fim === f.fim) || "outro";
}

/** Parâmetros do GET /fin/lancamentos. A busca que parece valor vira filtro de valor. */
export function paramsLista(f) {
  const valorBusca = buscaEhValor(f.busca) ? valorFiltro(f.busca) : 0;
  const valor = valorFiltro(f.valor) || valorBusca;
  return {
    ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }),
    ...(f.tipo !== TODOS && { tipo: f.tipo }), ...(f.situacao !== TODOS && { situacao: f.situacao }),
    ...(f.busca && !valorBusca && { busca: f.busca }),
    ...(valor > 0 && { valor }),
    ...(f.categoria !== TODOS && { categoria_id: f.categoria }),
  };
}

/** O lançamento já está identificado (categoria, nota, nota do Fiscal ou aplicação)? */
export const identificado = (l) => !!(l.categoria_id || l.vinculos?.length || l.docs_fiscais?.length || l.transferencia);
