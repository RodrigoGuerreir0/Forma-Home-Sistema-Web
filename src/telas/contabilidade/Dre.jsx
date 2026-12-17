import { useState } from "react";
import { ChevronDown, ChevronRight, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useResource } from "@/lib/api";
import { brl } from "@/lib/format";
import { PeriodoContabil, usePeriodoContabil, BotaoExcel, fmt, nomeMes } from "./comum";

const Valor = ({ v, forte }) => <span className={`tnum ${v < 0 ? "text-red-600" : "text-neutro-900"} ${forte ? "font-semibold" : ""}`}>{Math.abs(v) < 0.005 ? "–" : fmt(v)}</span>;

function Kpi({ label, valor, detalhe }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardContent className="p-4">
        <div className="text-xs font-medium uppercase tracking-wide text-neutro-500">{label}</div>
        <div className={`mt-1 text-xl font-semibold tnum ${valor < 0 ? "text-red-600" : "text-neutro-900"}`}>{brl(valor)}</div>
        {detalhe && <div className="text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

export default function Dre() {
  const [p, setP] = usePeriodoContabil();
  const { data } = useResource("/contabil/dre", p);
  const [abertos, setAbertos] = useState({ receita: true, deducao: true, custo: true, vendas: true, administrativas: true });
  const linha = (id) => data?.linhas.find((l) => l.id === id);
  const pct = (v) => (v == null ? "" : `${String(v).replace(".", ",")}%`);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <PeriodoContabil valor={p} onChange={setP} />
        <BotaoExcel p={p} />
      </div>
      {!data ? <p className="text-sm text-neutro-500">Calculando...</p> : (
        <>
          <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
            <Kpi label="Receita líquida" valor={linha("receita_liquida").total} detalhe={`Receita bruta ${brl(linha("receita").total)}`} />
            <Kpi label="Lucro bruto" valor={linha("lucro_bruto").total} detalhe={`Margem bruta ${pct(linha("lucro_bruto").percentual)}`} />
            <Kpi label="Resultado operacional" valor={linha("operacional").total} detalhe={`${pct(linha("operacional").percentual)} da receita líquida`} />
            <Kpi label="Resultado líquido" valor={linha("liquido").total} detalhe={`Margem líquida ${pct(linha("liquido").percentual)}`} />
          </div>

          <Card className="shadow-none overflow-x-auto">
            <table className="w-full text-sm" style={{ minWidth: 560 + data.meses.length * 110 }} data-testid="tabela-dre">
              <thead>
                <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
                  <th className="text-left font-medium px-4 py-2.5 sticky left-0 bg-neutro-50 min-w-[380px]">Demonstração do resultado</th>
                  {data.meses.map((m) => <th key={m} className="text-right font-medium px-3 py-2.5 w-[110px] capitalize">{nomeMes(m)}</th>)}
                  <th className="text-right font-medium px-3 py-2.5 w-[120px]">Total</th>
                  <th className="text-right font-medium px-3 py-2.5 w-[64px]">% RL</th>
                </tr>
              </thead>
              <tbody>
                {data.linhas.map((l) => {
                  const total = l.tipo === "total";
                  const aberto = abertos[l.id];
                  return [
                    <tr key={l.id} className={`border-b ${total ? "bg-neutro-50 font-semibold" : "hover:bg-neutro-50/60"} ${l.id === "liquido" ? "bg-neutro-900 text-white" : ""}`}>
                      <td className={`px-4 py-2 sticky left-0 ${l.id === "liquido" ? "bg-neutro-900" : total ? "bg-neutro-50" : "bg-card"}`}>
                        {!total && l.detalhes.length > 0 ? (
                          <button className="inline-flex items-center gap-1 font-medium text-neutro-800" onClick={() => setAbertos({ ...abertos, [l.id]: !aberto })}>
                            {aberto ? <ChevronDown className="h-3.5 w-3.5 text-neutro-400" /> : <ChevronRight className="h-3.5 w-3.5 text-neutro-400" />}{l.nome}
                          </button>
                        ) : <span className={total ? "" : "pl-5 font-medium text-neutro-800"}>{l.nome}</span>}
                      </td>
                      {data.meses.map((m) => <td key={m} className="px-3 py-2 text-right">{l.id === "liquido" ? <span className={`tnum ${l.meses[m] < 0 ? "text-red-300" : ""}`}>{fmt(l.meses[m])}</span> : <Valor v={l.meses[m]} forte={total} />}</td>)}
                      <td className="px-3 py-2 text-right">{l.id === "liquido" ? <span className={`tnum ${l.total < 0 ? "text-red-300" : ""}`}>{fmt(l.total)}</span> : <Valor v={l.total} forte />}</td>
                      <td className={`px-3 py-2 text-right text-xs tnum ${l.id === "liquido" ? "" : "text-neutro-500"}`}>{pct(l.percentual)}</td>
                    </tr>,
                    ...(!total && aberto ? l.detalhes.map((d) => (
                      <tr key={`${l.id}-${d.codigo}`} className="border-b text-xs text-neutro-600 hover:bg-neutro-50/60">
                        <td className="pl-10 pr-4 py-1.5 sticky left-0 bg-card max-w-[380px]"><div className="truncate" title={`${d.codigo} ${d.nome}`}><span className="font-mono text-[11px] text-neutro-400 mr-2">{d.codigo}</span>{d.nome}</div></td>
                        {data.meses.map((m) => <td key={m} className="px-3 py-1.5 text-right"><Valor v={d.meses[m]} /></td>)}
                        <td className="px-3 py-1.5 text-right"><Valor v={d.total} /></td>
                        <td />
                      </tr>
                    )) : []),
                  ];
                })}
              </tbody>
            </table>
          </Card>
          <p className="text-xs text-neutro-500 flex items-start gap-1.5">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            Regime de competência (CPC 00 e ITG 1000): receita pela emissão da NF-e (CPC 47), CMV pela baixa do estoque (CPC 16), DAS calculado sobre a receita do mês pelo Anexo II do Simples Nacional,
            tarifas dos marketplaces pela diferença entre o faturado e os repasses recebidos, depreciação linear (CPC 27). Demais despesas pela data do pagamento no extrato.
            No Simples Nacional o IRPJ, a CSLL, o PIS, a COFINS, o IPI, o ICMS e a CPP já estão dentro do DAS, por isso não há provisão de IR/CS.
          </p>
        </>
      )}
    </div>
  );
}
