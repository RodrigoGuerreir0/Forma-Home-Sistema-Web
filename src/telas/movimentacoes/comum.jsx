import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { presets } from "@/telas/vendas/Periodo";

let ultimo = null;
export const periodoMov = () => ultimo || (() => { const [, , i, f] = presets()[0]; return { inicio: i, fim: f }; })();
export const lembrarMov = (p) => { ultimo = p; };

export const BotaoRelatorio = ({ periodo }) => (
  <Button asChild title="Planilha Excel com resumo do CMV, inventário de insumos, CMV por produto, compras e movimentações" data-testid="relatorio-excel">
    <a href={`/api/relatorios/estoque.xlsx?inicio=${periodo.inicio}&fim=${periodo.fim}`}><FileSpreadsheet className="h-4 w-4" />Relatório para a contabilidade</a>
  </Button>
);
