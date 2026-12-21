"use client";
import { TrendingUp } from "lucide-react";
import { Anel } from "@/components/Anel";
import { Contador } from "@/components/Contador";
import { brl, dataBR } from "@/lib/format";

const fmtPct = (n) => `${Math.round(n)}%`;
const un = (q) => (Number(q) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/**
 * Margem do produto num anel: preço médio de venda dos SKUs ligados − CMV.
 * cmv é o do rascunho (a margem acompanha a ficha enquanto edita); cmvSalvo mostra o "era".
 */
export function Margem({ venda, cmv, cmvSalvo }) {
  if (!venda) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed bg-card p-3" data-testid="produto-margem">
        <Anel partes={[]} total={1} tamanho="h-14 w-14" espessura={4}><TrendingUp className="h-4 w-4 text-neutro-300" /></Anel>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-neutro-700">Margem</p>
          <p className="text-xs text-neutro-500">Sem vendas nos últimos 180 dias pelos SKUs ligados. Ligue um SKU para ver a margem.</p>
        </div>
      </div>
    );
  }
  const preco = venda.preco_medio;
  const margem = preco - cmv;
  const pct = preco > 0 ? (margem / preco) * 100 : 0;
  const pctSalvo = preco > 0 && cmvSalvo != null ? ((preco - cmvSalvo) / preco) * 100 : null;
  const mudou = pctSalvo != null && Math.abs(pctSalvo - pct) >= 0.05;
  const negativa = margem < 0;
  const cor = negativa ? "text-red-700" : pct < 30 ? "text-amber-700" : "text-green-700";
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card p-3" data-testid="produto-margem">
      <Anel total={preco} tamanho="h-14 w-14" espessura={4} rotulo={`Margem de ${Math.round(pct)}%`}
        partes={negativa ? [{ valor: preco, cor: "stroke-red-500" }] : [{ valor: preco, cor: "stroke-argila-300" }, { valor: margem, cor: "stroke-green-500" }]}>
        <span className={`text-xs font-bold ${cor}`}><Contador valor={pct} formato={fmtPct} /></span>
      </Anel>
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-neutro-500">Margem por unidade</span>
          <b className={`tnum ${cor}`} data-testid="produto-margem-valor"><Contador valor={margem} formato={brl} /></b>
        </div>
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="text-neutro-500">Preço médio de venda</span>
          <span className="tnum text-neutro-700">{brl(preco)}</span>
        </div>
        <p className="mt-0.5 text-[11px] text-neutro-400 leading-tight">
          {un(venda.unidades)} un. vendidas desde {dataBR(venda.desde)}
          {mudou && <span className="ml-1 text-neutro-500">· era {fmtPct(pctSalvo)}</span>}
        </p>
      </div>
    </div>
  );
}
