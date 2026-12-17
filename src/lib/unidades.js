import { num } from "@/lib/format";

const num2Fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
export const num2 = (v) => num2Fmt.format(Number(v) || 0);

// unidades da mesma família convertem entre si (valor na menor unidade da família)
export const FATOR = { g: 1, kg: 1000, ml: 1, l: 1000, cm: 1, m: 100, un: 1 };
export const FAMILIA = { g: "massa", kg: "massa", ml: "volume", l: "volume", cm: "comprimento", m: "comprimento", un: "un" };
export const MENOR = { g: "g", kg: "g", ml: "ml", l: "ml", cm: "cm", m: "cm", un: "un" };
export const compativeis = (u) => Object.keys(FATOR).filter((x) => FAMILIA[x] === FAMILIA[u]);
export const converter = (de, para) => (FAMILIA[de] && FAMILIA[de] === FAMILIA[para] ? FATOR[de] / FATOR[para] : null);

// quantas unidades novas valem 1 unidade antiga ao trocar unidade de uso / quantidade por compra (null = imposs\u00edvel)
export function fatorTroca(antes, depois) {
  const fis = converter(antes.unidade, depois.unidade);
  if (fis !== null) return fis;
  const qa = antes.embalagem_qtd || (antes.unidade === "un" ? 1 : null);
  const qd = depois.embalagem_qtd || (depois.unidade === "un" ? 1 : null);
  return qa && qd ? qd / qa : null;
}

export const plural = (nome, q) => (Math.abs(q) < 2 || !/[a-z]$/i.test(nome) || nome in FATOR ? nome : `${nome}s`);

// insumo com unidade de compra (ex.: placa) e unidade de consumo nomeada (ex.: bolinha)
export const temConsumo = (i) => !!(i?.embalagem_qtd && i?.unidade_consumo_nome);
export const nomeConsumo = (i) => (temConsumo(i) ? i.unidade_consumo_nome : i?.unidade || "");
export const nomeCompra = (i) => i?.embalagem_nome || "embalagem";

export const consumoTexto = (i, q) => `${num(q)} ${plural(nomeConsumo(i), q)}`;
export const compraTexto = (i, q) => `${num2(q / i.embalagem_qtd)} ${plural(nomeCompra(i), q / i.embalagem_qtd)}`;
export const estoqueDuplo = (i, q) => `${compraTexto(i, q)} (${consumoTexto(i, q)})`;
