import { useState } from "react";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useResource } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { PeriodoContabil, usePeriodoContabil, BotaoExcel, fmt } from "./comum";

const dc = (v) => (Math.abs(v) < 0.005 ? <span className="text-neutro-300">–</span> : <span className="tnum">{fmt(Math.abs(v))} <span className="text-[10px] text-neutro-400">{v >= 0 ? "D" : "C"}</span></span>);

function Razao({ conta, p, onClose }) {
  const { data } = useResource("/contabil/razao", { conta: conta.codigo, ...p });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-3 border-b shrink-0">
          <DialogTitle><span className="font-mono text-sm text-neutro-400 mr-2">{conta.codigo}</span>{conta.nome}</DialogTitle>
          <p className="text-sm text-neutro-500">Razão de {dataBR(p.inicio)} a {dataBR(p.fim)}{data ? ` · saldo final ${brl(Math.abs(data.saldo_final))} ${data.saldo_final >= 0 ? "D" : "C"}` : ""}</p>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {!data ? <p className="p-6 text-sm text-neutro-500">Carregando...</p> : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-neutro-50">
                <tr className="text-xs text-neutro-500 border-b">
                  <th className="text-left font-medium px-4 py-2 w-24">Data</th><th className="text-left font-medium px-3 py-2">Histórico</th>
                  <th className="text-left font-medium px-3 py-2 w-56">Contrapartida</th><th className="text-right font-medium px-3 py-2 w-28">Débito</th>
                  <th className="text-right font-medium px-3 py-2 w-28">Crédito</th><th className="text-right font-medium px-4 py-2 w-32">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {data.itens.map((i, k) => (
                  <tr key={k} className={`border-b ${i.inicial ? "bg-neutro-50 font-medium" : ""}`}>
                    <td className="px-4 py-1.5 tnum text-neutro-600">{dataBR(i.data)}</td>
                    <td className="px-3 py-1.5 text-neutro-800"><div className="line-clamp-2">{i.historico}</div></td>
                    <td className="px-3 py-1.5 text-xs text-neutro-500">{i.contrapartida ? <><span className="font-mono">{i.contrapartida}</span> {i.contrapartida_nome}</> : ""}</td>
                    <td className="px-3 py-1.5 text-right tnum">{i.debito ? fmt(i.debito) : ""}</td>
                    <td className="px-3 py-1.5 text-right tnum">{i.credito ? fmt(i.credito) : ""}</td>
                    <td className="px-4 py-1.5 text-right">{dc(i.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {data && data.total_itens > data.itens.length && <p className="p-3 text-xs text-neutro-500">Mostrando os primeiros {data.itens.length} de {data.total_itens} lançamentos. Diminua o período para ver todos.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Balancete() {
  const [p, setP] = usePeriodoContabil();
  const { data } = useResource("/contabil/balancete", p);
  const [razao, setRazao] = useState(null);
  const [busca, setBusca] = useState("");
  const [nivel, setNivel] = useState(9);
  if (!data) return <div className="space-y-4"><PeriodoContabil valor={p} onChange={setP} /><p className="text-sm text-neutro-500">Calculando...</p></div>;
  const fecha = Math.abs(data.totais.debitos - data.totais.creditos) < 0.05 && Math.abs(data.totais.saldos_devedores - data.totais.saldos_credores) < 0.05;
  const b = busca.trim().toLowerCase();
  const linhas = data.linhas.filter((l) => l.nivel <= nivel && (!b || `${l.codigo} ${l.nome}`.toLowerCase().includes(b)));

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <PeriodoContabil valor={p} onChange={setP} />
        <BotaoExcel p={p} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${fecha ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>
          {fecha ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
          {fecha ? "Balancete fechado: débitos = créditos" : "Débitos e créditos não batem"}
        </span>
        <span className="text-sm text-neutro-600">Resultado do exercício até {dataBR(data.fim)}: <b className={`tnum ${data.resultado_exercicio < 0 ? "text-red-600" : "text-neutro-900"}`}>{brl(data.resultado_exercicio)}</b></span>
        {data.avisos.sem_categoria > 0 && (
          <Link href="/contabilidade/conferencia" className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
            <AlertTriangle className="h-3.5 w-3.5" />{data.avisos.sem_categoria} lançamento(s) bancário(s) sem categoria ({brl(data.avisos.sem_categoria_valor)})
          </Link>
        )}
        <div className="flex gap-1 rounded-md border bg-card p-1 ml-auto">
          {[[1, "Grupos"], [3, "Subgrupos"], [9, "Todas as contas"]].map(([n, t]) => (
            <button key={n} onClick={() => setNivel(n)} className={`px-3 py-1 text-xs rounded ${nivel === n ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
          ))}
        </div>
        <div className="relative w-56"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" /><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar conta" className="pl-8" /></div>
      </div>
      <Card className="shadow-none overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]" data-testid="tabela-balancete">
          <thead>
            <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
              <th className="text-left font-medium px-4 py-2.5 w-32">Conta</th><th className="text-left font-medium px-3 py-2.5">Descrição</th>
              <th className="text-right font-medium px-3 py-2.5 w-36">Saldo anterior</th><th className="text-right font-medium px-3 py-2.5 w-32">Débitos</th>
              <th className="text-right font-medium px-3 py-2.5 w-32">Créditos</th><th className="text-right font-medium px-4 py-2.5 w-36">Saldo atual</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.codigo} onClick={() => setRazao(l)} title="Clique para ver o razão desta conta"
                className={`border-b cursor-pointer hover:bg-brand-50/50 ${l.nivel === 1 ? "bg-neutro-100 font-semibold" : l.sintetica ? "bg-neutro-50/60 font-medium" : ""}`}>
                <td className="px-4 py-1.5 font-mono text-xs text-neutro-500">{l.codigo}</td>
                <td className="px-3 py-1.5" style={{ paddingLeft: `${12 + (l.nivel - 1) * 14}px` }}>{l.nome}</td>
                <td className="px-3 py-1.5 text-right">{dc(l.saldo_anterior)}</td>
                <td className="px-3 py-1.5 text-right tnum">{l.debitos ? fmt(l.debitos) : <span className="text-neutro-300">–</span>}</td>
                <td className="px-3 py-1.5 text-right tnum">{l.creditos ? fmt(l.creditos) : <span className="text-neutro-300">–</span>}</td>
                <td className="px-4 py-1.5 text-right font-medium">{dc(l.saldo_atual)}</td>
              </tr>
            ))}
            <tr className="bg-neutro-900 text-white font-semibold">
              <td className="px-4 py-2" colSpan={3}>Totais (contas analíticas)</td>
              <td className="px-3 py-2 text-right tnum">{fmt(data.totais.debitos)}</td>
              <td className="px-3 py-2 text-right tnum">{fmt(data.totais.creditos)}</td>
              <td className="px-4 py-2 text-right text-xs font-normal">D {fmt(data.totais.saldos_devedores)} · C {fmt(data.totais.saldos_credores)}</td>
            </tr>
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-neutro-500">Contas de resultado (4 a 8) acumulam desde o início do exercício. Clique em qualquer conta para ver o razão (todos os lançamentos que formaram o saldo). Contabilidade iniciada em {dataBR(data.inicio_contabilidade)}.</p>
      {razao && <Razao conta={razao} p={p} onClose={() => setRazao(null)} />}
    </div>
  );
}
