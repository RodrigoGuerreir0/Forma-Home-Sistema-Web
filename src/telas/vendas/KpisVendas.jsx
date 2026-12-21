import { ShoppingBag, Undo2, Wallet, Receipt, Package, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Contador } from "@/components/Contador";
import { Sparkline, COR } from "@/components/graficos";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { nomePeriodo } from "./Periodo";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Math.round(Number(v) || 0));
const pct = (v) => `${String(Math.abs(Math.round(v * 10) / 10)).replace(".", ",")}%`;

/** Junta os dias em semanas quando o período é longo (a linha fica legível). */
function serie(dias, f) {
  if (dias.length <= 62) return dias.map(f);
  const out = [];
  for (let i = 0; i < dias.length; i += 7) {
    const g = dias.slice(i, i + 7);
    out.push(f(g.reduce((a, d) => ({ vendas: a.vendas + d.vendas, devolucoes: a.devolucoes + d.devolucoes, qtd: a.qtd + d.qtd, pecas: a.pecas + (d.pecas || 0) }), { vendas: 0, devolucoes: 0, qtd: 0, pecas: 0 })));
  }
  return out;
}

/** Selo "+12% vs período anterior". `inverso`: subir é ruim (devoluções). */
function Comparacao({ atual, anterior, inverso, rotulo, formato }) {
  if (anterior == null) return null;
  const base = Number(anterior) || 0;
  const v = Number(atual) || 0;
  if (!base && !v) return <span className="text-xs text-neutro-400">igual ao período anterior</span>;
  if (!base) return <span className="text-xs text-neutro-500" title={`${rotulo}: ${formato(0)}`}>sem movimento no período anterior</span>;
  const d = ((v - base) / Math.abs(base)) * 100;
  const igual = Math.abs(d) < 0.5;
  const bom = inverso ? d < 0 : d > 0;
  const Ic = igual ? Minus : d > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs" title={`${rotulo}: ${formato(base)}`} data-testid="kpi-comparacao">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tnum
        ${igual ? "bg-neutro-100 text-neutro-600" : bom ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
        <Ic className="h-3 w-3" />{igual ? "0%" : `${d > 0 ? "+" : "−"}${pct(d)}`}
      </span>
      <span className="text-neutro-500">vs. anterior</span>
    </span>
  );
}

function Kpi({ i, label, valor, formato, icon: Icon, detalhe, anterior, inverso, pontos, cor, negativo, rotuloAnterior, testid }) {
  const e = entrada(i, { passo: 60 });
  return (
    <Card className={`shadow-none min-w-0 ${e.className}`} style={e.style} data-testid={testid}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className="h-4 w-4 shrink-0 text-neutro-400" />
        </div>
        <div className={`mt-2 text-2xl xl:text-xl 2xl:text-2xl font-semibold ${negativo ? "text-red-600" : "text-neutro-900"}`}>
          <Contador valor={valor} formato={formato} />
        </div>
        <div className="mt-1.5 min-h-[20px]"><Comparacao atual={valor} anterior={anterior} inverso={inverso} rotulo={rotuloAnterior} formato={formato} /></div>
        <div className="mt-2 flex items-end justify-between gap-2">
          {detalhe ? <span className="text-xs text-neutro-500 leading-tight">{detalhe}</span> : <span />}
          {pontos?.length > 1 && <span className="shrink-0 opacity-80"><Sparkline valores={pontos} cor={cor} largura={64} altura={22} /></span>}
        </div>
      </CardContent>
    </Card>
  );
}

/** Os cinco números do painel, cada um comparado com o período anterior e com a linha do período. */
export function KpisVendas({ t, anterior, dias }) {
  const a = anterior?.totais;
  const rot = anterior ? `Período anterior (${nomePeriodo(anterior)})` : "";
  const porNota = t.vendas.qtd ? String(Math.round((t.pecas / t.vendas.qtd) * 10) / 10).replace(".", ",") : "";
  return (
    <div className="grid gap-3 sm:gap-4 grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" data-testid="kpis-vendas">
      <Kpi i={0} testid="kpi-faturamento" label="Faturamento (vendas)" valor={t.vendas.valor} formato={brl} icon={ShoppingBag} anterior={a?.vendas.valor} rotuloAnterior={rot}
        detalhe={`${num(t.vendas.qtd)} notas de venda`} pontos={serie(dias, (d) => d.vendas)} cor={COR.entradas} />
      <Kpi i={1} testid="kpi-devolucoes" label="Devoluções" valor={t.devolucoes.valor} formato={brl} icon={Undo2} anterior={a?.devolucoes.valor} rotuloAnterior={rot} inverso
        detalhe={`${num(t.devolucoes.qtd)} notas · ${String(t.taxa_devolucao).replace(".", ",")}% das vendas`} pontos={serie(dias, (d) => d.devolucoes)} cor={COR.saidas} />
      <Kpi i={2} testid="kpi-liquido" label="Receita líquida" valor={t.liquido} formato={brl} icon={Wallet} anterior={a?.liquido} rotuloAnterior={rot} negativo={t.liquido < 0}
        detalhe="vendas − devoluções" pontos={serie(dias, (d) => d.vendas - d.devolucoes)} cor={COR.saldo} />
      <Kpi i={3} testid="kpi-ticket" label="Ticket médio" valor={t.ticket_medio} formato={brl} icon={Receipt} anterior={a?.ticket_medio} rotuloAnterior={rot}
        detalhe="valor médio por nota de venda" pontos={serie(dias, (d) => (d.qtd ? d.vendas / d.qtd : 0))} cor={COR.saldo} />
      <Kpi i={4} testid="kpi-pecas" label="Peças vendidas" valor={t.pecas} formato={num} icon={Package} anterior={a?.pecas} rotuloAnterior={rot}
        detalhe={porNota ? `${porNota} por nota` : ""} pontos={serie(dias, (d) => d.pecas || 0)} cor={COR.entradas} />
    </div>
  );
}
