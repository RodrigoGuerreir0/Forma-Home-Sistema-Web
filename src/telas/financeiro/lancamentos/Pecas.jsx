import { useState } from "react";
import { PiggyBank, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EstadoErro } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { Paginacao } from "@/components/Paginacao";
import { usePaginacaoRolando } from "@/telas/financeiro/lancamentos/paginacao";

/** Faixa "N lançamentos parecem aplicações automáticas". */
export function SugeridasBar({ sugeridas, contasAplic, onConfirmar }) {
  const [destino, setDestino] = useState("");
  const podeEditar = useEdicao();
  if (!sugeridas.length || !podeEditar) return null;
  const alvo = destino || (contasAplic.length === 1 ? contasAplic[0].id : "");
  return (
    <Card className="shadow-none border-violet-200 bg-violet-50/60 p-4 mb-4 flex flex-wrap items-center gap-3 animate-in fade-in slide-in-from-top-2 duration-500" data-testid="aplicacoes-sugeridas-bar">
      <PiggyBank className="h-5 w-5 text-violet-700" />
      <span className="text-sm flex-1 min-w-[240px]"><b>{sugeridas.length}</b> lançamento(s) parecem aplicações/resgates automáticos.</span>
      {contasAplic.length === 0 && <span className="text-sm text-violet-800">Marque sua conta de aplicações como tipo "Aplicações" em Contas e categorias.</span>}
      {contasAplic.length > 1 && (
        <Select value={destino} onValueChange={setDestino}>
          <SelectTrigger className="w-56 bg-white" data-testid="aplicacoes-destino-select"><SelectValue placeholder="Conta de aplicações" /></SelectTrigger>
          <SelectContent>{contasAplic.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
        </Select>
      )}
      {contasAplic.length > 0 && (
        <Button size="sm" disabled={!alvo} onClick={() => onConfirmar(sugeridas.map((l) => l.id), alvo)} data-testid="aplicacoes-confirmar-todas-btn">
          Confirmar todas ({sugeridas.length})
        </Button>
      )}
    </Card>
  );
}

/** Saldo do período: anterior, entradas, saídas e final (números contam até o valor). */
export function SaldoConsolidado({ s, f, contaNome }) {
  const ontem = (iso) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - 1); return dataBR(d.toISOString().slice(0, 10)); };
  const celula = (rotulo, valor, cor, sinal) => (
    <div className="min-w-0 px-4 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-neutro-500 truncate">{rotulo}</div>
      <div className={`mt-0.5 text-lg font-semibold ${cor || (valor < 0 ? "text-red-600" : "text-neutro-900")}`}>
        {sinal}<Contador valor={sinal ? Math.abs(valor) : valor} formato={brl} />
      </div>
    </div>
  );
  return (
    <Card className="shadow-none mb-4 overflow-hidden" data-testid="lanc-saldo">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-neutro-50 px-4 py-2">
        <span className="text-sm font-medium text-neutro-800">Saldo {contaNome ? `da conta ${contaNome}` : `consolidado de todas as contas (${s.contas})`}</span>
        <span className="text-xs text-neutro-500">Saldo atual: <b className={`tnum ${s.saldo_atual < 0 ? "text-red-600" : "text-neutro-900"}`}>{brl(s.saldo_atual)}</b></span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x">
        {celula(f.inicio ? `Saldo em ${ontem(f.inicio)}` : "Saldo inicial", s.saldo_anterior)}
        {celula("(+) Entradas no período", s.entradas, "text-green-700", "+")}
        {celula("(−) Saídas no período", s.saidas, "text-red-700", "−")}
        {celula(f.fim ? `Saldo em ${dataBR(f.fim)}` : "Saldo final", s.saldo_final)}
      </div>
      {!contaNome && <div className="border-t px-4 py-1.5 text-[11px] text-neutro-500">Soma de todas as contas. Na lista, cada lançamento mostra o saldo da sua própria conta; escolha uma conta para ver também o saldo dela no fim de cada dia. Os filtros de tipo, situação e busca não mudam os saldos.</div>}
    </Card>
  );
}

const ACAO = { ligar: ["Já existe na outra conta: vai ligar", "text-green-700"], criar: ["Falta na outra conta: vai criar", "text-brand-700"], sem_conta: ["Não dá para saber a outra conta", "text-amber-700"] };

/** Confere se cada transferência entre contas está nas duas contas e liga/cria o que falta. */
export function ConferirTransferencias({ inicio, fim, onClose, onFeito }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/fin/transferencias/revisao", { ...(inicio && { inicio }), ...(fim && { fim }) });
  const [rodando, setRodando] = useState(false);
  const { pag, ref } = usePaginacaoRolando(data?.itens, { chave: "fin.transferencias-revisao", padrao: 25 });
  const aplicar = async () => {
    setRodando(true);
    try {
      const r = await api("post", "/fin/transferencias/aplicar", { inicio: inicio || null, fim: fim || null });
      toast.success(`${r.ligados} transferência(s) ligada(s) e ${r.criados} criada(s) na outra conta`);
      onFeito();
    } catch (e) { toast.error(errMsg(e)); setRodando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl p-0 gap-0 flex flex-col overflow-hidden max-h-[92vh]">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <DialogTitle>Conferir transferências entre contas</DialogTitle>
          <p className="text-sm text-neutro-500">Lançamentos com categoria "Transferencia entre contas" {inicio || fim ? `de ${inicio ? dataBR(inicio) : "início"} a ${fim ? dataBR(fim) : "hoje"}` : "de todo o período"}.</p>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
          {error ? <EstadoErro erro={error} onTentar={reload} compacto /> : !data ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
              <Skeleton className="h-32" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[["Já nas duas contas", data.ja_nas_duas_contas, "text-neutro-900"], ["Vão ser ligadas", data.ligar, "text-green-700"], ["Vão ser criadas", data.criar, "text-brand-700"], ["Sem conta definida", data.sem_conta, "text-amber-700"]].map(([t, v, c]) => (
                  <div key={t} className="rounded-md border p-3"><div className={`text-xl font-semibold ${c}`}><Contador valor={v} /></div><div className="text-xs text-neutro-500">{t}</div></div>
                ))}
              </div>
              {data.itens.length > 0 ? (
                <div ref={ref} className="scroll-mt-4">
                <div className="rounded-md border divide-y text-sm">
                  {pag.visiveis.map((i) => (
                    <div key={i.id} className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <span className="tnum w-20 shrink-0 text-neutro-600">{dataBR(i.data)}</span>
                        <span className="flex-1 min-w-0 truncate" title={i.descricao}>{i.conta} · {i.descricao}</span>
                        <span className={`tnum shrink-0 ${i.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(i.valor)}</span>
                      </div>
                      <div className={`text-xs mt-0.5 ${ACAO[i.acao][1]}`}>
                        {ACAO[i.acao][0]}{i.outra_conta ? ` · ${i.outra_conta}` : ""}{i.existente ? ` (${dataBR(i.existente.data)} – ${i.existente.descricao})` : ""}{i.motivo ? ` · ${i.motivo}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
                <Paginacao pag={pag} rotulo="transferências" testid="transf-revisao-paginacao" className="mt-3" />
                </div>
              ) : <p className="text-sm text-green-700">Todas as transferências do período já estão nas duas contas.</p>}
            </>
          )}
        </div>
        <DialogFooter className="px-6 py-4 border-t shrink-0 gap-2">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          {podeEditar && (
            <Button onClick={aplicar} disabled={!data || rodando || !(data.ligar + data.criar)} data-testid="transf-aplicar">
              {rodando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Ligar e criar ({data ? data.ligar + data.criar : 0})
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
