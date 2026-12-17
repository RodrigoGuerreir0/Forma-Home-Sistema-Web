const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const brl4Fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 4 });
const numFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

export const brl = (v) => brlFmt.format(Number(v) || 0);
export const brl4 = (v) => brl4Fmt.format(Number(v) || 0);
export const num = (v) => numFmt.format(Number(v) || 0);

export const dataBR = (iso) => {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};

export const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const UNIDADES = ["un", "g", "kg", "ml", "l", "m", "cm"];

export const TIPOS = { entrada_nf: "Entrada NF", baixa_manual: "Baixa manual", ajuste: "Ajuste", baixa_venda: "Venda (NF)", devolucao_venda: "Devolução de venda" };

export const MOTIVOS = { venda: "Venda", perda: "Perda", uso_interno: "Uso interno", ajuste: "Ajuste", devolucao_fornecedor: "Devolução ao fornecedor", compra: "Compra", estoque_inicial: "Estoque inicial", devolucao_venda: "Devolução de venda" };

export const TIPO_CLASSE = {
  entrada_nf: "bg-green-50 text-green-800 border-green-200",
  baixa_manual: "bg-neutro-100 text-neutro-700 border-neutro-200",
  ajuste: "bg-amber-50 text-amber-800 border-amber-200",
  baixa_venda: "bg-brand-50 text-brand-800 border-brand-200",
  devolucao_venda: "bg-argila-50 text-argila-800 border-argila-200",
};
