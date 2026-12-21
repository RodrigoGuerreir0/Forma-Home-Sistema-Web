import { brl } from "@/lib/format";
import { temConsumo, nomeConsumo, nomeCompra, FATOR, MENOR, compativeis } from "@/lib/unidades";

// Contas da ficha técnica (CMV de 1 unidade), comparação de rascunho e busca, usadas pelas peças da tela de Produtos.

export const brl4min = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4, maximumFractionDigits: 6 });

export const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};
export const textoValor = (v) => (v ? String(v).replace(".", ",") : "");
export const qtdTexto = (q) => String(Number(Number(q || 0).toPrecision(6))).replace(".", ",");

// ignora acentos e maiúsculas
export const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const casaBusca = (busca, texto) => {
  const t = simples(texto);
  return simples(busca).split(/\s+/).filter(Boolean).every((w) => t.includes(w));
};

/** Unidades de uso aceitas e quanto cada uma vale na unidade do cadastro do insumo. */
export function unidadesDe(ins) {
  if (temConsumo(ins)) return { [nomeConsumo(ins)]: 1, [nomeCompra(ins)]: ins.embalagem_qtd };
  return Object.fromEntries((FATOR[ins.unidade] ? compativeis(ins.unidade) : [ins.unidade]).map((u) => [u, (FATOR[u] || 1) / (FATOR[ins.unidade] || 1)]));
}
export const menorDe = (ins) => (temConsumo(ins) ? nomeConsumo(ins) : MENOR[ins.unidade] || ins.unidade);

export function calcLinha(linha, insumos) {
  const ins = insumos.find((i) => i.id === linha.insumo_id);
  if (!ins) return { ins: null };
  const fatores = unidadesDe(ins);
  const uso = linha.unidade_uso || menorDe(ins);
  if (!(uso in fatores)) return { ins, uso, erro: `Unidade ${uso} incompatível com a do cadastro (${nomeConsumo(ins)})` };
  const custoUso = ins.custo_medio * fatores[uso];
  const qtdUso = paraNumero(linha.quantidade);
  return { ins, uso, custoUso, qtdUso, qtdBase: qtdUso * fatores[uso], custo: qtdUso * custoUso, semCusto: !(ins.custo_medio > 0) };
}

let seq = 0;
export const novaChave = () => `l${++seq}`;

export function linhaInicial(f, insumos) {
  const ins = insumos.find((i) => i.id === f.insumo_id);
  if (!ins) return { k: novaChave(), insumo_id: f.insumo_id, quantidade: qtdTexto(f.quantidade), unidade_uso: "" };
  const uso = menorDe(ins);
  return { k: novaChave(), insumo_id: f.insumo_id, quantidade: qtdTexto(f.quantidade / unidadesDe(ins)[uso]), unidade_uso: uso };
}

/** Totais do rascunho: custo de cada linha, insumos, mão de obra, corte do isopor e CMV. */
export function resumoFicha(d, insumos) {
  const calcs = d.ficha.map((l) => calcLinha(l, insumos));
  const custoInsumos = calcs.reduce((s, c) => s + (c.custo || 0), 0);
  const maoNum = paraNumero(d.mao);
  const corteNum = paraNumero(d.corte);
  const usaIsopor = calcs.some((c) => c.ins?.corte_isopor);
  const custoCorte = calcs.reduce((s, c) => s + (c.ins?.corte_isopor && c.qtdBase ? (c.qtdBase * corteNum) / c.ins.embalagem_qtd : 0), 0);
  return { calcs, custoInsumos, maoNum, corteNum, usaIsopor, custoCorte, cmv: custoInsumos + maoNum + custoCorte };
}

/** Estado editável de um produto (o "salvo", base da comparação). */
export function estadoDe(p, codigos, insumos, corteGlobal) {
  return {
    nome: p?.nome || "", sku: p?.sku || "", mao: textoValor(p?.mao_de_obra), corte: textoValor(corteGlobal),
    ficha: (p?.ficha || []).map((f) => linhaInicial(f, insumos)), codigos: codigos || [],
  };
}

const quase = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-9;
export const variacao = (de, para) => (de > 0 ? ((para - de) / de) * 100 : null);
export const pctTexto = (v) => `${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;

/** Lista do que mudou entre o salvo e o rascunho, no formato da BarraAlteracoes. */
export function mudancas(o, d, insumos) {
  const r = [];
  if (o.nome.trim() !== d.nome.trim()) r.push({ chave: "nome", rotulo: "Nome", de: o.nome || "—", para: d.nome.trim() || "—" });
  if (o.sku.trim() !== d.sku.trim()) r.push({ chave: "sku", rotulo: "SKU interno", de: o.sku || "—", para: d.sku.trim() || "—" });
  const m0 = paraNumero(o.mao), m1 = paraNumero(d.mao);
  if (!quase(m0, m1)) r.push({ chave: "mao", rotulo: "Mão de obra", de: brl(m0), para: brl(m1), piora: m1 > m0 });
  const res1 = resumoFicha(d, insumos);
  const c0 = paraNumero(o.corte), c1 = paraNumero(d.corte);
  if (res1.usaIsopor && !quase(c0, c1)) r.push({ chave: "corte", rotulo: "Corte do isopor (todos os produtos)", de: brl(c0), para: brl(c1), piora: c1 > c0 });
  const base = (ficha) => {
    const m = new Map();
    for (const l of ficha) {
      if (!l.insumo_id) continue;
      const c = calcLinha(l, insumos);
      m.set(l.insumo_id, { c, l });
    }
    return m;
  };
  const a = base(o.ficha), b = base(d.ficha);
  const desc = (x) => (x.c.ins ? `${qtdTexto(x.c.qtdUso)} ${x.c.uso}` : x.l.quantidade);
  const nomeDe = (iid, x) => x?.c.ins?.nome || iid;
  for (const [iid, x] of b) {
    const y = a.get(iid);
    if (!y) r.push({ chave: `ins-${iid}`, rotulo: `Entra ${nomeDe(iid, x)}`, de: null, para: desc(x), piora: false });
    else if (!quase(y.c.qtdBase, x.c.qtdBase)) r.push({ chave: `ins-${iid}`, rotulo: nomeDe(iid, x), de: desc(y), para: desc(x), piora: (x.c.qtdBase || 0) > (y.c.qtdBase || 0) });
  }
  for (const [iid, y] of a) if (!b.has(iid)) r.push({ chave: `ins-${iid}`, rotulo: `Sai ${nomeDe(iid, y)}`, de: desc(y), para: "sai", piora: true });
  for (const c of d.codigos) if (!o.codigos.includes(c)) r.push({ chave: `sku-${c}`, rotulo: `SKU ${c}`, de: null, para: "ligado" });
  for (const c of o.codigos) if (!d.codigos.includes(c)) r.push({ chave: `sku-${c}`, rotulo: `SKU ${c}`, de: null, para: "desligado", piora: true });
  return r;
}

/** O que entra, sai e muda na ficha de um destino ao receber a ficha da origem (fichas no formato da API). */
export function diffFicha(origem, destino) {
  const a = new Map((destino || []).map((f) => [f.insumo_id, f]));
  const b = new Map((origem || []).map((f) => [f.insumo_id, f]));
  const entra = [], sai = [], muda = [];
  for (const [iid, f] of b) {
    const x = a.get(iid);
    if (!x) entra.push(f);
    else if (!quase(x.quantidade, f.quantidade)) muda.push({ de: x, para: f });
  }
  for (const [iid, f] of a) if (!b.has(iid)) sai.push(f);
  return { entra, sai, muda };
}

// cores dos pedaços da barra de CMV (insumos); mão de obra e corte têm cor fixa
export const CORES_INSUMO = ["bg-brand-700", "bg-brand-500", "bg-brand-300", "bg-neutro-500", "bg-brand-600", "bg-brand-400", "bg-neutro-400", "bg-brand-200", "bg-brand-800", "bg-neutro-300"];
export const COR_MAO = "bg-argila-400";
export const COR_CORTE = "bg-green-500";
export const corInsumo = (i) => CORES_INSUMO[i % CORES_INSUMO.length];

/** Sugestão de produto para um SKU sem vínculo: parecença das palavras com o nome/SKU do produto e com os SKUs já ligados a ele. */
const palavras = (t) => simples(t).replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean);
export function indiceSugestao(produtos, skus) {
  return (produtos || []).map((p) => ({
    p,
    conjuntos: [
      new Set(palavras(`${p.nome} ${p.sku}`)),
      ...(skus || []).filter((s) => s.produto_id === p.id && s.descricao).map((s) => new Set(palavras(s.descricao))),
    ],
  }));
}
export function sugerir(sku, indice) {
  const alvo = new Set(palavras(sku.descricao || sku.codigo));
  if (!alvo.size) return null;
  const dice = (c) => {
    if (!c.size) return 0;
    let comum = 0;
    for (const w of c) if (alvo.has(w)) comum++;
    return (2 * comum) / (c.size + alvo.size);
  };
  let melhor = null;
  for (const it of indice) {
    let s = it.p.sku && simples(it.p.sku) === simples(sku.codigo) ? 1 : 0;
    for (const c of it.conjuntos) s = Math.max(s, dice(c));
    if (s > (melhor?.s || 0)) melhor = { produto: it.p, s };
  }
  return melhor && melhor.s >= 0.5 ? melhor : null;
}
