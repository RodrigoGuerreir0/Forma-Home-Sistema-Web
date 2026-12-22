import { useEffect, useMemo } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { GraficoArea } from "@/components/graficos";
import { useResource } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { digitando, fmt, useTopoAoPaginar } from "./comum";

const dc = (v) => (Math.abs(v) < 0.005 ? <span className="text-neutro-300">–</span> : <span className="tnum">{fmt(Math.abs(v))} <span className="text-[10px] text-neutro-400">{v >= 0 ? "D" : "C"}</span></span>);

/**
 * Razão de uma conta num painel lateral: mini gráfico do saldo e todos os lançamentos.
 * ↑ e ↓ (ou os botões) trocam para a conta de cima/de baixo do balancete.
 */
export function RazaoPainel({ conta, p, posicao, total, onAnterior, onProxima, onClose }) {
  const { data, error, reload } = useResource("/contabil/razao", { conta: conta.codigo, ...p });
  const atual = data && data.conta?.codigo === conta.codigo ? data : null; // não mostra a conta anterior enquanto carrega
  useEffect(() => {
    const tecla = (e) => {
      if (digitando(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowUp" && onAnterior) { e.preventDefault(); onAnterior(); }
      if (e.key === "ArrowDown" && onProxima) { e.preventDefault(); onProxima(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onAnterior, onProxima]);

  // saldo no fim de cada dia, no sentido da natureza da conta (credora aparece positiva)
  const sinal = conta.natureza === "C" ? -1 : 1;
  const pontos = useMemo(() => {
    if (!atual) return [];
    const porDia = new Map();
    for (const i of atual.itens) porDia.set(i.data, i.saldo * sinal);
    return [...porDia.entries()].map(([data, saldo]) => ({ data, saldo }));
  }, [atual, sinal]);

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-3xl p-0 gap-0 flex flex-col" data-testid="razao-painel">
        <SheetHeader className="px-5 pt-5 pb-3 border-b shrink-0 text-left space-y-1 pr-12">
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border p-0.5">
              <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!onAnterior} onClick={onAnterior} aria-label="Conta anterior (seta para cima)" data-testid="razao-anterior"><ChevronUp className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!onProxima} onClick={onProxima} aria-label="Próxima conta (seta para baixo)" data-testid="razao-proxima"><ChevronDown className="h-4 w-4" /></Button>
            </div>
            <span className="text-[11px] text-neutro-500 tnum">{posicao} de {total} · use ↑ ↓</span>
          </div>
          <SheetTitle key={conta.codigo} className="text-base animate-in fade-in slide-in-from-right-4 duration-300" data-testid="razao-titulo">
            <span className="font-mono text-sm text-neutro-400 mr-2">{conta.codigo}</span>{conta.nome}
          </SheetTitle>
          <SheetDescription className="text-xs">
            Razão de {dataBR(p.inicio)} a {dataBR(p.fim)}{atual ? ` · saldo final ${brl(Math.abs(atual.saldo_final))} ${atual.saldo_final >= 0 ? "D" : "C"}` : ""}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 min-h-0 overflow-y-auto">
          {error && !atual ? <div className="p-5"><EstadoErro erro={error} onTentar={reload} compacto /></div>
            : !atual ? <div className="p-5"><SkeletonLinhas n={6} /></div>
              : (
                <div key={conta.codigo} className="animate-in fade-in duration-300">
                  {pontos.length > 1 && (
                    <div className="px-4 pt-3 pb-1 border-b">
                      <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-neutro-500">Saldo {conta.natureza === "C" ? "credor" : "devedor"} no período</p>
                      <GraficoArea pontos={pontos} altura={130} rotulo="Saldo" testid="razao-grafico" />
                    </div>
                  )}
                  {atual.itens.length <= 1 && atual.itens[0]?.inicial
                    ? <EstadoVazio compacto titulo="Nenhum lançamento no período" texto={`Saldo anterior: ${brl(Math.abs(atual.itens[0].saldo))} ${atual.itens[0].saldo >= 0 ? "D" : "C"}`} />
                    : <RazaoLista itens={atual.itens} />}
                  {atual.total_itens > atual.itens.length && <p className="p-3 text-xs text-neutro-500">Mostrando os primeiros {atual.itens.length} de {atual.total_itens} lançamentos. Diminua o período para ver todos.</p>}
                </div>
              )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Lançamentos da conta, paginados. Montado de novo a cada conta (key), então volta para a 1ª página ao trocar de conta. */
function RazaoLista({ itens }) {
  const pag = usePaginacao(itens, { chave: "contab.razao", padrao: 50 });
  const topo = useTopoAoPaginar(pag.pagina);
  return (
                      <div ref={topo}>
                        <table className="hidden sm:table w-full text-sm">
                          <thead className="sticky top-0 bg-neutro-50 z-10">
                            <tr className="text-xs text-neutro-500 border-b">
                              <th className="text-left font-medium px-4 py-2 w-24">Data</th><th className="text-left font-medium px-3 py-2">Histórico</th>
                              <th className="text-left font-medium px-3 py-2 w-44">Contrapartida</th><th className="text-right font-medium px-3 py-2 w-24">Débito</th>
                              <th className="text-right font-medium px-3 py-2 w-24">Crédito</th><th className="text-right font-medium px-4 py-2 w-28">Saldo</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pag.visiveis.map((i, k) => (
                              <tr key={pag.inicio + k} className={`border-b ${i.inicial ? "bg-neutro-50 font-medium" : ""}`}>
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
                        {/* celular: um cartão por lançamento */}
                        <ul className="sm:hidden divide-y">
                          {pag.visiveis.map((i, k) => (
                            <li key={pag.inicio + k} className={`px-4 py-2 text-sm ${i.inicial ? "bg-neutro-50" : ""}`}>
                              <div className="flex justify-between gap-3 text-xs text-neutro-500"><span className="tnum">{dataBR(i.data)}</span><span>saldo {dc(i.saldo)}</span></div>
                              <div className="text-neutro-800">{i.historico}</div>
                              {(i.debito > 0 || i.credito > 0) && (
                                <div className="text-xs tnum">{i.debito > 0 ? <span className="text-neutro-900">D {fmt(i.debito)}</span> : <span className="text-neutro-900">C {fmt(i.credito)}</span>}
                                  {i.contrapartida && <span className="text-neutro-500"> · {i.contrapartida_nome || i.contrapartida}</span>}</div>
                              )}
                            </li>
                          ))}
                        </ul>
                        <div className="px-3 pb-3"><Paginacao pag={pag} rotulo="lançamentos" testid="razao-paginacao" /></div>
                      </div>
  );
}
