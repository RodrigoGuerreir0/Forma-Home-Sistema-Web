import { PackagePlus, ShoppingCart, Undo2, PackageMinus, SlidersHorizontal } from "lucide-react";
import { COR } from "@/components/graficos";

export const num = (v, d = 3) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);

// cada tipo tem cor fixa (a mesma na faixa, no filtro e na etiqueta da linha)
export const TIPOS = [
  { valor: "entrada_nf", nome: "Entradas (NF)", icone: PackagePlus, chip: "bg-green-50 text-green-800 ring-green-200", cor: COR.entradas },
  { valor: "baixa_venda", nome: "Vendas (NF)", icone: ShoppingCart, chip: "bg-brand-50 text-brand-800 ring-brand-200", cor: COR.saldo },
  { valor: "devolucao_venda", nome: "Devoluções", icone: Undo2, chip: "bg-argila-50 text-argila-800 ring-argila-200", cor: COR.saidas },
  { valor: "baixa_manual", nome: "Baixas manuais", icone: PackageMinus, chip: "bg-neutro-100 text-neutro-700 ring-neutro-200", cor: "#7A808C" },
  { valor: "ajuste", nome: "Ajustes", icone: SlidersHorizontal, chip: "bg-amber-50 text-amber-800 ring-amber-200", cor: "#C98A12" },
];
const OUTRO = { valor: "", nome: "", icone: null, chip: "bg-neutro-100 text-neutro-700 ring-neutro-200", cor: "#7A808C" };
export const tipoInfo = (t) => TIPOS.find((x) => x.valor === t) || { ...OUTRO, valor: t, nome: t };

/** Baixa manual ou ajuste de saída sem nota: pode ser excluída (devolve ao estoque). */
export const ehBaixaExcluivel = (g) => (g.tipo === "baixa_manual" || g.tipo === "ajuste") && g.valor < 0 && !g.documento;
