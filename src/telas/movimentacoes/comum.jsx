import { FileSpreadsheet, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { presets } from "@/telas/vendas/Periodo";

let ultimo = null;
export const periodoMov = () => ultimo || (() => { const [, , i, f] = presets()[0]; return { inicio: i, fim: f }; })();
export const lembrarMov = (p) => { ultimo = p; };

const isoD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Período anterior para comparar. Começando no dia 1: o mesmo trecho dos meses anteriores
 * (1 a 21 deste mês → 1 a 21 do mês passado; mês inteiro → mês inteiro). Senão: o mesmo número de dias logo antes.
 */
export function periodoAnterior({ inicio, fim }) {
  const a = new Date(inicio + "T12:00:00");
  const b = new Date(fim + "T12:00:00");
  if (a.getDate() === 1) {
    const meses = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1;
    const ultimoB = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
    const ultimoAnt = new Date(b.getFullYear(), b.getMonth() - meses + 1, 0).getDate();
    const dia = b.getDate() === ultimoB ? ultimoAnt : Math.min(b.getDate(), ultimoAnt);
    return { inicio: isoD(new Date(a.getFullYear(), a.getMonth() - meses, 1, 12)), fim: isoD(new Date(b.getFullYear(), b.getMonth() - meses, dia, 12)) };
  }
  const dias = Math.round((b - a) / 864e5) + 1;
  const f = new Date(a); f.setDate(f.getDate() - 1);
  const i = new Date(f); i.setDate(i.getDate() - (dias - 1));
  return { inicio: isoD(i), fim: isoD(f) };
}

/**
 * ▲▼ contra o período anterior. `bom`: "sobe" quando subir é bom (margem), "desce" quando descer é bom (custo), "neutro" sem cor de bom/ruim.
 * `pp`: mostra a diferença em pontos percentuais (para valores que já são %).
 */
export function Delta({ atual, anterior, bom = "desce", pp = false, testid, compacto = false, fmt }) {
  if (atual == null || anterior == null || (!pp && !anterior)) return compacto ? null : <span className="text-xs text-neutro-400">sem base para comparar</span>;
  const dif = pp ? atual - anterior : ((atual - anterior) / Math.abs(anterior)) * 100;
  if (Math.abs(dif) < 0.05) return <span className="text-xs text-neutro-500" data-testid={testid}>= igual ao período anterior</span>;
  const sobe = dif > 0;
  const cor = bom === "neutro" ? "text-neutro-600" : (bom === "sobe" ? sobe : !sobe) ? "text-green-700" : "text-red-700";
  const Ic = sobe ? TrendingUp : TrendingDown;
  const txt = `${sobe ? "▲" : "▼"} ${Math.abs(dif).toFixed(1).replace(".", ",")}${pp ? " p.p." : "%"}`;
  return (
    <span data-testid={testid} title={`Período anterior: ${pp ? `${String(anterior).replace(".", ",")}%` : fmt ? fmt(anterior) : anterior.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`}
      className={`inline-flex items-center gap-1 text-xs font-semibold tnum ${cor}`}>
      <Ic className="h-3.5 w-3.5" aria-hidden />{txt}{!compacto && <span className="font-normal text-neutro-500">vs anterior</span>}
    </span>
  );
}

export const BotaoRelatorio = ({ periodo }) => (
  <Button asChild title="Planilha Excel com resumo do CMV, inventário de insumos, CMV por produto, compras e movimentações" data-testid="relatorio-excel">
    <a href={`/api/relatorios/estoque.xlsx?inicio=${periodo.inicio}&fim=${periodo.fim}`}><FileSpreadsheet className="h-4 w-4" />Relatório para a contabilidade</a>
  </Button>
);
