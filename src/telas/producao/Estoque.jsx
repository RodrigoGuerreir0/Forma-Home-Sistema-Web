import { useMemo } from "react";
import Link from "next/link";
import { Boxes, Printer, TrendingUp, AlertTriangle, Plus, Minus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useResource } from "@/lib/api";
import { useSessao } from "@/lib/sessao";
import { podeEditar } from "@/lib/permissoes";
import { BarrasDiarias, BarrasHorizontais, Legenda, COR } from "@/components/graficos";
import { num, Bolinha } from "./comum";

function Kpi({ label, valor, detalhe, icon: Icon, alerta }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{label}</span>
          <Icon className={`h-4 w-4 shrink-0 ${alerta ? "text-red-500" : "text-neutro-400"}`} />
        </div>
        <div className="mt-2 text-2xl font-semibold tnum text-neutro-900">{valor}</div>
        {detalhe && <div className="mt-1 text-xs text-neutro-500">{detalhe}</div>}
      </CardContent>
    </Card>
  );
}

export default function Estoque() {
  const { data } = useResource("/producao/estoque");
  const { usuario } = useSessao();
  // atalhos só para quem pode gravar nas abas de destino
  const podeBaixar = podeEditar(usuario, "/producao/baixa");
  const podeLancar = podeEditar(usuario, "/producao/lancar");

  // matriz modelo x cor
  const matriz = useMemo(() => {
    if (!data) return null;
    const cores = new Map();
    const modelos = new Map();
    for (const i of data.itens) {
      if (!cores.has(i.cor_id)) cores.set(i.cor_id, { id: i.cor_id, nome: i.cor, hex: i.hex, total: 0 });
      if (!modelos.has(i.modelo_id)) modelos.set(i.modelo_id, { id: i.modelo_id, nome: i.modelo, total: 0, celulas: {} });
      modelos.get(i.modelo_id).celulas[i.cor_id] = i.saldo;
      modelos.get(i.modelo_id).total += i.saldo;
      cores.get(i.cor_id).total += i.saldo;
    }
    const cs = [...cores.values()].filter((c) => data.itens.some((i) => i.cor_id === c.id && i.saldo !== 0)).sort((a, b) => b.total - a.total);
    const ms = [...modelos.values()].filter((m) => cs.some((c) => m.celulas[c.id])).sort((a, b) => a.nome.localeCompare(b.nome));
    return { cores: cs, modelos: ms };
  }, [data]);

  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const t = data.totais;
  const taxaDefeito = t.produzido_7_dias ? Math.round((t.defeito_7_dias / t.produzido_7_dias) * 1000) / 10 : 0;
  const maxCel = Math.max(1, ...data.itens.map((i) => i.saldo));
  const impressoras = data.por_impressora.filter((i) => i.semana > 0).sort((a, b) => b.semana - a.semana);

  return (
    <div className="space-y-5">
      {(podeBaixar || podeLancar) && <div className="flex flex-wrap justify-end gap-2 -mt-2">
        {podeBaixar && <Button asChild variant="outline" size="sm"><Link href="/producao/baixa"><Minus className="h-4 w-4" />Baixa de vasos</Link></Button>}
        {podeLancar && <Button asChild size="sm"><Link href="/producao/lancar"><Plus className="h-4 w-4" />Lançar produção</Link></Button>}
      </div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Vasos prontos em estoque" valor={num(t.saldo)} icon={Boxes} detalhe={`${data.itens.filter((i) => i.saldo > 0).length} combinações de modelo e cor`} />
        <Kpi label="Impressos hoje" valor={num(t.produzido_hoje)} icon={Printer} detalhe={t.baixado_hoje ? `${num(t.baixado_hoje)} saíram hoje` : "nenhuma baixa hoje"} />
        <Kpi label="Média por dia (7 dias)" valor={num(t.media_7_dias)} icon={TrendingUp} detalhe={`${num(t.produzido_7_dias)} impressos na semana`} />
        <Kpi label="Defeitos (7 dias)" valor={num(t.defeito_7_dias)} icon={AlertTriangle} alerta={taxaDefeito >= 5}
          detalhe={t.produzido_7_dias ? `${String(taxaDefeito).replace(".", ",")}% do que foi impresso` : "sem produção na semana"} />
      </div>

      <Card className="shadow-none min-w-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Saldo por modelo e cor</CardTitle>
          <p className="text-xs text-neutro-500">Quanto mais escura a célula, mais vasos prontos daquele modelo e cor.</p>
        </CardHeader>
        <CardContent>
          {!matriz.modelos.length ? (
            <p className="text-sm text-neutro-500 py-6 text-center">
              Nenhum vaso em estoque.{podeLancar && <> Comece em <Link href="/producao/lancar" className="text-brand-700 underline">Lançar produção</Link>.</>}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="matriz-estoque">
                <thead>
                  <tr className="text-xs text-neutro-500 border-b">
                    <th className="text-left font-medium py-2 pr-3 min-w-[140px]">Modelo</th>
                    {matriz.cores.map((c) => (
                      <th key={c.id} className="font-medium py-2 px-2 text-center min-w-[72px]">
                        <span className="inline-flex items-center gap-1.5"><Bolinha hex={c.hex} />{c.nome}</span>
                      </th>
                    ))}
                    <th className="font-medium py-2 pl-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="tnum">
                  {matriz.modelos.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="py-1.5 pr-3 font-medium text-neutro-800">{m.nome}</td>
                      {matriz.cores.map((c) => {
                        const v = m.celulas[c.id] || 0;
                        const forca = v > 0 ? 0.07 + (v / maxCel) * 0.38 : 0;
                        return (
                          <td key={c.id} className="py-1 px-1 text-center">
                            <div className={`rounded py-1.5 ${v < 0 ? "text-red-600" : v ? "text-neutro-900 font-medium" : "text-neutro-300"}`}
                              style={{ background: v > 0 ? `rgba(43,74,203,${forca})` : "transparent" }} title={`${m.nome} ${c.nome}: ${v}`}>
                              {v || "–"}
                            </div>
                          </td>
                        );
                      })}
                      <td className="py-1.5 pl-3 text-right font-semibold">{num(m.total)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 text-neutro-600">
                    <td className="py-2 pr-3 font-medium">Total</td>
                    {matriz.cores.map((c) => <td key={c.id} className="py-2 px-2 text-center font-medium">{num(c.total)}</td>)}
                    <td className="py-2 pl-3 text-right font-semibold text-neutro-900">{num(t.saldo)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:grid-cols-5">
        <Card className="shadow-none min-w-0 xl:col-span-3">
          <CardHeader className="pb-3 flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Produção dos últimos 14 dias</CardTitle>
              <p className="text-xs text-neutro-500 mt-1">Vasos impressos e perdidos por defeito em cada dia</p>
            </div>
            <Legenda itens={[["Impressos", COR.saldo], ["Defeito", COR.saidas]]} />
          </CardHeader>
          <CardContent>
            <BarrasDiarias dias={data.dias} series={[{ chave: "produzido", nome: "Impressos", cor: COR.saldo }, { chave: "defeito", nome: "Defeito", cor: COR.saidas }]} testid="grafico-producao" />
          </CardContent>
        </Card>
        <Card className="shadow-none min-w-0 xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Produção por impressora (7 dias)</CardTitle>
            <p className="text-xs text-neutro-500 mt-1">Só aparece quando a impressora é informada no lançamento</p>
          </CardHeader>
          <CardContent>
            <BarrasHorizontais itens={impressoras.map((i) => ({ nome: `${i.nome}${i.hoje ? ` · hoje ${i.hoje}` : ""}`, valor: i.semana }))}
              fmt={(v) => `${num(v)} vasos`} vazio="Nenhuma produção com impressora informada nos últimos 7 dias." testid="por-impressora" />
            {data.sem_impressora_7_dias > 0 && <p className="mt-3 text-xs text-neutro-500">+ {num(data.sem_impressora_7_dias)} vaso(s) lançados sem impressora.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
