import { useCallback, useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, ChevronsDownUp, ChevronsUpDown, Search, X } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SkeletonLinhas, Skeleton } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { useResource } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { PeriodoContabil, usePeriodoContabil, BotaoExcel, fmt } from "./comum";
import { montarArvore, visiveis, simples } from "./arvore";
import { Balanca } from "./Balanca";
import { RazaoPainel } from "./RazaoPainel";

const dc = (v) => (Math.abs(v) < 0.005 ? <span className="text-neutro-300">–</span> : <span className="tnum">{fmt(Math.abs(v))} <span className="text-[10px] text-neutro-400">{v >= 0 ? "D" : "C"}</span></span>);

export default function Balancete() {
  const [p, setP] = usePeriodoContabil();
  const { data, error, reload } = useResource("/contabil/balancete", p);
  const [razao, setRazao] = useState(null);
  const [busca, setBusca] = useState("");
  // contas sintéticas abertas (começa com os grupos 1, 2, 3... abertos: mostra os subgrupos)
  const [abertos, setAbertos] = useState(null);

  const linhas = data?.linhas || [];
  const arv = useMemo(() => montarArvore(linhas), [linhas]);
  const abertosEf = useMemo(() => abertos || new Set(linhas.filter((l) => arv.prof[l.codigo] === 0).map((l) => l.codigo)), [abertos, linhas, arv]);
  const b = simples(busca.trim());
  const lista = useMemo(() => visiveis(linhas, arv, abertosEf, b ? (l) => simples(`${l.codigo} ${l.nome}`).includes(b) : null), [linhas, arv, abertosEf, b]);

  const alternar = (codigo) => {
    const s = new Set(abertosEf);
    if (s.has(codigo)) s.delete(codigo); else s.add(codigo);
    setAbertos(s);
  };
  const comFilhos = linhas.filter((l) => arv.filhos[l.codigo]);
  const tudoAberto = comFilhos.length > 0 && comFilhos.every((l) => abertosEf.has(l.codigo));

  // navegação do razão: a conta de cima/de baixo na lista que está na tela
  const iRazao = razao ? lista.findIndex((l) => l.codigo === razao.codigo) : -1;
  const anterior = useCallback(() => iRazao > 0 && setRazao(lista[iRazao - 1]), [iRazao, lista]);
  const proxima = useCallback(() => iRazao >= 0 && iRazao < lista.length - 1 && setRazao(lista[iRazao + 1]), [iRazao, lista]);

  const cabecalho = (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <PeriodoContabil valor={p} onChange={setP} />
      <BotaoExcel p={p} />
    </div>
  );
  if (error && !data) return <div className="space-y-4">{cabecalho}<EstadoErro erro={error} onTentar={reload} /></div>;
  if (!data) return <div className="space-y-4">{cabecalho}<Skeleton className="h-28 w-full max-w-md rounded-2xl" /><SkeletonLinhas n={10} colunas={5} /></div>;

  return (
    <div className="space-y-4">
      {cabecalho}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <Balanca totais={data.totais} />
        <div className="flex flex-col gap-2 md:ml-2">
          <span className="text-sm text-neutro-600">Resultado do exercício até {dataBR(data.fim)}: <b className={`tnum ${data.resultado_exercicio < 0 ? "text-red-600" : "text-neutro-900"}`}>{brl(data.resultado_exercicio)}</b></span>
          {data.avisos.sem_categoria > 0 && (
            <Link href="/contabilidade/conferencia" className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100">
              <AlertTriangle className="h-3.5 w-3.5" />{data.avisos.sem_categoria} lançamento(s) bancário(s) sem categoria ({brl(data.avisos.sem_categoria_valor)})
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar conta" className="pl-8 pr-8" data-testid="balancete-busca" />
          {busca && <button type="button" onClick={() => setBusca("")} className="absolute right-2 top-2.5 text-neutro-400 hover:text-neutro-700" aria-label="Limpar busca"><X className="h-4 w-4" /></button>}
        </div>
        {!b && comFilhos.length > 0 && (
          <Button variant="ghost" size="sm" data-testid="balancete-abrir-tudo"
            onClick={() => setAbertos(tudoAberto ? new Set() : new Set(comFilhos.map((l) => l.codigo)))}>
            {tudoAberto ? <ChevronsDownUp className="h-4 w-4" /> : <ChevronsUpDown className="h-4 w-4" />}{tudoAberto ? "Recolher tudo" : "Abrir tudo"}
          </Button>
        )}
        {b && <span className="text-xs text-neutro-500">{lista.length} conta(s), com os grupos de cada uma abertos</span>}
      </div>

      <Card className="shadow-none overflow-x-auto rounded-2xl">
        <table className="w-full text-sm sm:min-w-[860px]" data-testid="tabela-balancete">
          <thead>
            <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
              <th className="hidden sm:table-cell text-left font-medium px-4 py-2.5 w-32">Conta</th><th className="text-left font-medium px-3 py-2.5">Descrição</th>
              <th className="hidden sm:table-cell text-right font-medium px-3 py-2.5 w-36">Saldo anterior</th><th className="hidden sm:table-cell text-right font-medium px-3 py-2.5 w-32">Débitos</th>
              <th className="hidden sm:table-cell text-right font-medium px-3 py-2.5 w-32">Créditos</th><th className="text-right font-medium px-4 py-2.5 w-36">Saldo atual</th>
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr><td colSpan={6}><EstadoVazio compacto titulo={b ? "Nenhuma conta encontrada" : "Sem movimento no período"} texto={b ? "Tente outro nome ou código." : "Nenhuma conta teve saldo ou lançamento entre essas datas."} /></td></tr>
            )}
            {lista.map((l) => {
              const prof = arv.prof[l.codigo];
              const temFilhos = !!arv.filhos[l.codigo];
              const aberto = b ? true : abertosEf.has(l.codigo);
              const ativo = razao?.codigo === l.codigo;
              const casa = b && simples(`${l.codigo} ${l.nome}`).includes(b);
              return (
                <tr key={l.codigo} onClick={() => setRazao(l)} title="Clique para ver o razão desta conta" data-testid={`balancete-linha-${l.codigo}`}
                  className={`border-b cursor-pointer animate-in fade-in slide-in-from-top-2 duration-300 hover:bg-brand-50/50
                    ${ativo ? "bg-brand-50" : prof === 0 ? "bg-neutro-100 font-semibold" : l.sintetica ? "bg-neutro-50/60 font-medium" : ""}`}>
                  <td className="hidden sm:table-cell px-4 py-1.5 font-mono text-xs text-neutro-500">{l.codigo}</td>
                  <td className="px-3 py-1.5" style={{ paddingLeft: `${8 + prof * 16}px` }}>
                    <span className="flex items-center gap-1">
                      {temFilhos ? (
                        <button type="button" aria-expanded={aberto} aria-label={aberto ? "Recolher" : "Abrir"} disabled={!!b} data-testid={`balancete-abrir-${l.codigo}`}
                          onClick={(e) => { e.stopPropagation(); alternar(l.codigo); }}
                          className="grid place-items-center h-5 w-5 shrink-0 rounded hover:bg-neutro-200 disabled:opacity-50">
                          <ChevronRight className={`h-3.5 w-3.5 text-neutro-500 transition-transform duration-300 ${aberto ? "rotate-90" : ""}`} />
                        </button>
                      ) : <span className="w-5 shrink-0" />}
                      <span className="min-w-0">
                        <span className={casa ? "rounded bg-amber-100 px-0.5" : ""}>{l.nome}</span>
                        <span className="sm:hidden block font-mono text-[10.5px] font-normal text-neutro-400">{l.codigo}</span>
                      </span>
                    </span>
                  </td>
                  <td className="hidden sm:table-cell px-3 py-1.5 text-right">{dc(l.saldo_anterior)}</td>
                  <td className="hidden sm:table-cell px-3 py-1.5 text-right tnum">{l.debitos ? fmt(l.debitos) : <span className="text-neutro-300">–</span>}</td>
                  <td className="hidden sm:table-cell px-3 py-1.5 text-right tnum">{l.creditos ? fmt(l.creditos) : <span className="text-neutro-300">–</span>}</td>
                  <td className="px-4 py-1.5 text-right font-medium whitespace-nowrap">{dc(l.saldo_atual)}</td>
                </tr>
              );
            })}
            <tr className="bg-neutro-900 text-white font-semibold">
              <td className="hidden sm:table-cell px-4 py-2" colSpan={3}>Totais (contas analíticas)</td>
              <td className="sm:hidden px-3 py-2 text-xs" colSpan={2}>
                Totais · D {fmt(data.totais.debitos)} · C {fmt(data.totais.creditos)}
              </td>
              <td className="hidden sm:table-cell px-3 py-2 text-right tnum">{fmt(data.totais.debitos)}</td>
              <td className="hidden sm:table-cell px-3 py-2 text-right tnum">{fmt(data.totais.creditos)}</td>
              <td className="hidden sm:table-cell px-4 py-2 text-right text-xs font-normal">D {fmt(data.totais.saldos_devedores)} · C {fmt(data.totais.saldos_credores)}</td>
            </tr>
          </tbody>
        </table>
      </Card>
      <p className="text-xs text-neutro-500">Contas de resultado (4 a 8) acumulam desde o início do exercício. Clique em qualquer conta para ver o razão (todos os lançamentos que formaram o saldo). Contabilidade iniciada em {dataBR(data.inicio_contabilidade)}.</p>
      {razao && (
        <RazaoPainel conta={razao} p={p} posicao={iRazao + 1} total={lista.length}
          onAnterior={iRazao > 0 ? anterior : null} onProxima={iRazao >= 0 && iRazao < lista.length - 1 ? proxima : null}
          onClose={() => setRazao(null)} />
      )}
    </div>
  );
}
