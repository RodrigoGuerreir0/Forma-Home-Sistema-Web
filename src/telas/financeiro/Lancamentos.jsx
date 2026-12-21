import { useEffect, useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { Search, Link2, Undo2, PiggyBank, FileSpreadsheet, X, Plus, Pencil, Trash2, Paperclip, Lightbulb, ArrowLeftRight, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SelectBusca } from "@/components/ui/select-busca";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { LancamentoDialog, AnexosLancamentoDialog } from "@/telas/financeiro/LancamentoDialog";
import { DateField } from "@/components/DateField";
import { ManualDialog } from "@/telas/financeiro/ManualDialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useEdicao } from "@/lib/edicao";

const TODOS = "todos";
const SEM = "__sem__";
const APL = "apl:";
const CHAVE_FILTROS = "financeiro_lancamentos_filtros";
const PADRAO = { conta: "todos", inicio: "", fim: "", tipo: "todos", situacao: "todos", busca: "", valor: "" };
// "1.234,56", "1234,56" ou "1234.56" viram 1234.56
const valorFiltro = (t) => {
  const s = String(t || "").replace(/[R$\s-]/g, "");
  if (!s) return 0;
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s);
  return Number.isFinite(n) ? n : 0;
};

function filtrosSalvos() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE_FILTROS));
    if (!s || typeof s !== "object") return PADRAO;
    return Object.fromEntries(Object.keys(PADRAO).map((k) => [k, typeof s[k] === "string" ? s[k] : PADRAO[k]]));
  } catch {
    return PADRAO;
  }
}

function Transferencia({ l, onDesfazer }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex items-center gap-1 min-w-0">
      <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 min-w-0 truncate block" data-testid={`lanc-aplicacao-${l.id}`}>
        {l.conta_tipo === "aplicacao" ? (l.valor > 0 ? "Aplicação ← " : "Resgate → ") : (l.valor < 0 ? "Aplicação → " : "Resgate ← ")}{l.transferencia.conta_nome}
      </Badge>
      {podeEditar && <Button variant="ghost" size="icon" className="h-7 w-7" title="Desfazer" onClick={() => onDesfazer(l)} data-testid={`lanc-desfazer-aplicacao-${l.id}`}><Undo2 className="h-3.5 w-3.5" /></Button>}
    </div>
  );
}

function SugeridasBar({ sugeridas, contasAplic, onConfirmar }) {
  const [destino, setDestino] = useState("");
  const podeEditar = useEdicao();
  if (!sugeridas.length || !podeEditar) return null;
  const alvo = destino || (contasAplic.length === 1 ? contasAplic[0].id : "");
  return (
    <Card className="shadow-none border-violet-200 bg-violet-50/60 p-4 mb-4 flex flex-wrap items-center gap-3" data-testid="aplicacoes-sugeridas-bar">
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

const Filtro = ({ label, children, className = "" }) => (
  <div className={`space-y-1.5 min-w-0 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

const Opcoes = ({ value, onChange, itens, testid }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger className="bg-white" data-testid={testid}><SelectValue /></SelectTrigger>
    <SelectContent>{itens.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
  </Select>
);

function Linha({ l, saldoApos, mostrarSaldo, ultimoDoDia, categorias, contasAplic, onCategoria, onAbrir, onAnexos, onAplicar, onDesfazer, onVincularDev, onEditar, onExcluir }) {
  const identificado = l.categoria_id || l.vinculos.length > 0 || (l.docs_fiscais || []).length > 0 || l.transferencia;
  const podeEditar = useEdicao();
  return (
    <TableRow data-testid={`lanc-row-${l.id}`} data-ultimo-do-dia={ultimoDoDia ? "" : undefined}
      className={ultimoDoDia ? "bg-neutro-100/60 border-b-neutro-300 hover:bg-neutro-100" : undefined}>
      <TableCell className="align-top">
        <div className="tnum whitespace-nowrap text-[12.5px] font-medium text-neutro-800">{dataBR(l.data)}</div>
        <div className="text-[11px] text-neutro-500 truncate" title={l.conta_nome}>{l.conta_nome}</div>
      </TableCell>
      <TableCell className="align-top text-[12.5px] leading-snug text-neutro-800 break-words">
        {l.descricao}
        {l.manual && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100 text-neutro-700 border-neutro-300" data-testid={`lanc-manual-${l.id}`}>Manual</Badge>}
        {l.observacao && <div className="text-xs text-neutro-500">{l.observacao}</div>}
        <div className="flex flex-wrap gap-1 mt-1 empty:hidden">
          {l.par_transf && (
            <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200 gap-1"
              title={l.par_transf.automatico ? "Criado automaticamente na outra conta; ao importar o extrato dela, junte com a linha do extrato" : "Ligado ao lançamento da outra conta"}>
              <ArrowLeftRight className="h-3 w-3" />{l.valor < 0 ? "para" : "de"} {l.par_transf.conta_nome}{l.par_transf.automatico ? " · criado automaticamente" : ""}
            </Badge>
          )}
          {l.vinculos.map((v) => <Badge key={v.nota_id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200">NF {v.numero} · {brl(v.valor)}</Badge>)}
          {(l.docs_fiscais || []).map((d) => (
            <Badge key={d.doc_id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200"
              title={d.tipo === "nfe" && !d.importada ? `${d.emitente_nome} · ainda não entrou no estoque` : d.emitente_nome}>
              {d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {brl(d.valor_ligado)}
              {podeEditar && d.tipo === "nfe" && !d.importada && <button type="button" onClick={() => onAbrir(l)} className="ml-1 text-amber-700 underline">dar entrada no estoque</button>}
            </Badge>
          ))}
          {podeEditar && l.sugestao_nota && (
            <button type="button" onClick={() => onAbrir(l)} className="text-left text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5 inline-flex items-center gap-1 hover:bg-amber-100" data-testid={`lanc-sugestao-nota-${l.id}`}
              title="Sugestão pelo valor e pela data. Clique para conferir e ligar.">
              <Lightbulb className="h-3 w-3 shrink-0" />
              <span>Sugestão: {l.sugestao_nota.rotulo} · {l.sugestao_nota.nome}{l.sugestao_nota.total > 1 ? ` (+${l.sugestao_nota.total - 1})` : ""}</span>
            </button>
          )}
          {l.frete && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`lanc-frete-${l.id}`}>Frete vinculado: {l.frete.notas.map((n) => `NF ${n.numero}`).join(", ")}</Badge>}
          {l.devolucao && <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200" data-testid={`lanc-devolucao-${l.id}`}>Devolução · {l.devolucao.insumo_nome}{l.devolucao.fornecedor ? ` · ${l.devolucao.fornecedor}` : ""}</Badge>}
          {podeEditar && l.devolucao_sugerida && (
            <div className="text-xs text-brand-700 flex items-center gap-2" data-testid={`lanc-sugestao-devolucao-${l.id}`}>
              Parece devolução a receber ({l.devolucao_sugerida.insumo_nome})
              <button className="underline font-medium" onClick={() => onVincularDev(l)} data-testid={`lanc-vincular-devolucao-${l.id}`}>Vincular</button>
            </div>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right tnum whitespace-nowrap align-top">
        <div className={`text-[12.5px] font-medium ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</div>
      </TableCell>
      <TableCell className="min-w-0 align-top">
        {l.transferencia ? <Transferencia l={l} onDesfazer={onDesfazer} /> : (
          <>
            {podeEditar ? (
              <SelectBusca onCriar={criarCategoria} value={l.categoria_id || SEM}
                onChange={(v) => (v.startsWith(APL) ? onAplicar([l.id], v.slice(APL.length)) : onCategoria(l, v === SEM ? null : v))}
                opcoes={[[SEM, "Sem categoria"], ...categorias.map((c) => [c.id, c.nome]),
                  ...(l.conta_tipo !== "aplicacao" ? contasAplic.map((c) => [`${APL}${c.id}`, `Aplicação/resgate · ${c.nome}`]) : [])]}
                busca="Pesquisar classificação..." quebrar
                className={`bg-white text-[12.5px] min-h-8 py-1 ${!identificado && l.valor < 0 ? "border-amber-300 bg-amber-50" : ""}`} testid={`lanc-categoria-${l.id}`} />
            ) : (
              <div className={`text-[12.5px] break-words ${l.categoria_id ? "text-neutro-800" : "text-neutro-400"}`} data-testid={`lanc-categoria-${l.id}`}>
                {categorias.find((c) => c.id === l.categoria_id)?.nome || "Sem categoria"}
              </div>
            )}
            {l.categoria_auto && l.categoria_id && (
              <div className="mt-1 text-xs text-neutro-500" data-testid={`lanc-categoria-auto-${l.id}`}>Automática (descrição idêntica)</div>
            )}
            {l.sugestao_aplicacao && (
              <div className="mt-1 flex items-center gap-2 text-xs text-violet-700" data-testid={`lanc-sugestao-aplicacao-${l.id}`}>
                Parece aplicação automática
                {podeEditar && contasAplic.length === 1 && <button className="underline font-medium" onClick={() => onAplicar([l.id], contasAplic[0].id)} data-testid={`lanc-confirmar-aplicacao-${l.id}`}>Confirmar</button>}
              </div>
            )}
          </>
        )}
      </TableCell>
      {mostrarSaldo && (
        <TableCell className="text-right tnum whitespace-nowrap align-top" data-testid={`lanc-saldo-${l.id}`}>
          {saldoApos != null && (
            <div title="Saldo da conta depois deste lançamento" className={`inline-block rounded-md px-2 py-1 text-[14px] font-semibold ${saldoApos < 0 ? "bg-red-50 text-red-700" : "bg-neutro-50 text-neutro-900"}`}>{brl(saldoApos)}</div>
          )}
        </TableCell>
      )}
      <TableCell className="whitespace-nowrap text-right align-top">
        {(podeEditar || l.anexos_qtd > 0) && (
          <Button variant="ghost" size="sm" className={`px-2 ${l.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`}
            title={l.anexos_qtd ? `${l.anexos_qtd} PDF(s) anexado(s)` : "Anexar recibo, boleto ou comprovante (PDF)"} onClick={() => onAnexos(l)} data-testid={`lanc-anexos-${l.id}`}>
            <Paperclip className="h-4 w-4" />{l.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{l.anexos_qtd}</span>}
          </Button>
        )}
        <Button variant="ghost" size="sm" className="px-2" title={!podeEditar ? "Ver detalhes do lançamento" : l.valor < 0 ? "Vincular notas fiscais a este pagamento" : l.transferencia ? "Ver detalhes da aplicação/resgate" : "Vincular devolução a este recebimento"} onClick={() => onAbrir(l)} data-testid={`lanc-abrir-${l.id}`}>
          <Link2 className={`h-4 w-4 ${mostrarSaldo ? "2xl:mr-1" : "xl:mr-1"}`} /><span className={mostrarSaldo ? "hidden 2xl:inline" : "hidden xl:inline"}>{podeEditar ? "Vincular" : "Detalhes"}</span>
        </Button>
        {podeEditar && l.manual && (
          <span className="inline-flex">
            <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar" onClick={() => onEditar(l)} data-testid={`lanc-editar-manual-${l.id}`}><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir" onClick={() => onExcluir(l)} data-testid={`lanc-excluir-manual-${l.id}`}><Trash2 className="h-4 w-4" /></Button>
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

function ConferirTransferencias({ inicio, fim, onClose, onFeito }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data } = useResource("/fin/transferencias/revisao", { ...(inicio && { inicio }), ...(fim && { fim }) });
  const [rodando, setRodando] = useState(false);
  const aplicar = async () => {
    setRodando(true);
    try {
      const r = await api("post", "/fin/transferencias/aplicar", { inicio: inicio || null, fim: fim || null });
      toast.success(`${r.ligados} transferência(s) ligada(s) e ${r.criados} criada(s) na outra conta`);
      onFeito();
    } catch (e) { toast.error(errMsg(e)); setRodando(false); }
  };
  const ACAO = { ligar: ["Já existe na outra conta: vai ligar", "text-green-700"], criar: ["Falta na outra conta: vai criar", "text-brand-700"], sem_conta: ["Não dá para saber a outra conta", "text-amber-700"] };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <DialogTitle>Conferir transferências entre contas</DialogTitle>
          <p className="text-sm text-neutro-500">Lançamentos com categoria "Transferencia entre contas" {inicio || fim ? `de ${inicio ? dataBR(inicio) : "início"} a ${fim ? dataBR(fim) : "hoje"}` : "de todo o período"}.</p>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
          {!data ? <p className="text-sm text-neutro-500">Conferindo...</p> : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[["Já nas duas contas", data.ja_nas_duas_contas, "text-neutro-900"], ["Vão ser ligadas", data.ligar, "text-green-700"], ["Vão ser criadas", data.criar, "text-brand-700"], ["Sem conta definida", data.sem_conta, "text-amber-700"]].map(([t, v, c]) => (
                  <div key={t} className="rounded-md border p-3"><div className={`text-xl font-semibold tnum ${c}`}>{v}</div><div className="text-xs text-neutro-500">{t}</div></div>
                ))}
              </div>
              {data.itens.length > 0 ? (
                <div className="rounded-md border divide-y text-sm">
                  {data.itens.map((i) => (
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

function SaldoConsolidado({ s, f, contaNome }) {
  const ontem = (iso) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - 1); return dataBR(d.toISOString().slice(0, 10)); };
  const celula = (rotulo, valor, cor, sinal) => (
    <div className="min-w-0 px-4 py-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-neutro-500 truncate">{rotulo}</div>
      <div className={`mt-0.5 text-lg font-semibold tnum ${cor || (valor < 0 ? "text-red-600" : "text-neutro-900")}`}>{sinal}{brl(Math.abs(valor) === 0 ? 0 : sinal ? Math.abs(valor) : valor)}</div>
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
      {!contaNome && <div className="border-t px-4 py-1.5 text-[11px] text-neutro-500">Escolha uma conta no filtro para ver também o saldo após cada lançamento. Totais consideram todos os lançamentos do período (os filtros de tipo, situação e busca não mudam o saldo).</div>}
    </Card>
  );
}

export default function Lancamentos() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [f, setF] = useState(filtrosSalvos);
  const [aberto, setAberto] = useState(null);
  const [anexosDe, setAnexosDe] = useState(null);
  const { data: contas } = useResource("/fin/contas");
  const { data: categorias } = useCategorias();
  const params = {
    ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }),
    ...(f.tipo !== TODOS && { tipo: f.tipo }), ...(f.situacao !== TODOS && { situacao: f.situacao }), ...(f.busca && { busca: f.busca }),
    ...(valorFiltro(f.valor) > 0 && { valor: valorFiltro(f.valor) }),
  };
  const { data, reload: reloadLista } = useResource("/fin/lancamentos", params);
  const paramsSaldo = { ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }) };
  const { data: saldo, reload: reloadSaldo } = useResource("/fin/lancamentos/saldo", paramsSaldo);
  const reload = () => { reloadLista(); reloadSaldo(); };
  const set = (k) => (v) => setF({ ...f, [k]: v?.target ? v.target.value : v });
  const alterado = Object.keys(PADRAO).some((k) => f[k] !== PADRAO[k]);
  useEffect(() => {
    if (alterado) localStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
    else localStorage.removeItem(CHAVE_FILTROS);
  }, [f, alterado]);
  useEffect(() => {
    if (contas && f.conta !== TODOS && !contas.some((c) => c.id === f.conta)) setF((x) => ({ ...x, conta: TODOS }));
  }, [contas, f.conta]);
  const limpar = () => {
    localStorage.removeItem(CHAVE_FILTROS);
    setF(PADRAO);
  };

  const onCategoria = async (l, categoria_id) => {
    try {
      const r = await api("patch", `/fin/lancamentos/${l.id}`, { categoria_id });
      toast.success(categoria_id ? "Categoria salva neste lançamento" : "Categoria removida deste lançamento", r?.transferencia ? { description: r.transferencia } : undefined);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const lista = data || [];
  const contasAplic = (contas || []).filter((c) => c.tipo === "aplicacao");
  const acao = async (fn) => {
    try { await fn(); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const onAplicar = (ids, conta_destino_id) => acao(async () => {
    const r = await api("post", "/fin/aplicacoes/confirmar", { ids, conta_destino_id });
    if (!r.confirmados) return toast.error("Não foi possível marcar como aplicação (lançamentos ligados a notas ou já marcados são ignorados)");
    toast.success(`${r.confirmados} aplicação(ões)/resgate(s) ligado(s) à conta de aplicações${r.ignorados ? ` · ${r.ignorados} ignorado(s)` : ""}`);
  });
  const onDesfazer = (l) => acao(async () => {
    await api("delete", `/fin/lancamentos/${l.id}/transferencia`);
    toast.success("Aplicação desfeita");
  });
  const mostrarSaldo = f.conta !== TODOS;
  const onVincularDev = (l) => acao(async () => {
    await api("post", `/fin/devolucoes/${l.devolucao_sugerida.id}/vincular`, { lancamento_id: l.id });
    toast.success("Devolução conciliada com este crédito");
  });
  const [manual, setManual] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const [conferir, setConferir] = useState(false);
  const confirmarExclusao = () => acao(async () => {
    await api("delete", `/fin/lancamentos/${excluir.id}`);
    setExcluir(null);
    toast.success("Lançamento excluído");
  });
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    setExportando(true);
    try {
      const p = { ...(f.conta !== TODOS && { conta_id: f.conta }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }) };
      const blob = await api("get", "/fin/relatorio.zip", null, p, { responseType: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `movimentacao_bancaria_${f.inicio || "inicio"}_a_${f.fim || "hoje"}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Relatório gerado: planilha + XMLs das notas vinculadas (pasta por número da NF)");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setExportando(false);
    }
  };
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 mb-4">
        <Filtro label="Conta" className="col-span-2 sm:col-span-1"><Opcoes value={f.conta} onChange={set("conta")} testid="lanc-filtro-conta" itens={[[TODOS, "Todas"], ...(contas || []).map((c) => [c.id, c.nome])]} /></Filtro>
        <Filtro label="De"><DateField value={f.inicio} onChange={set("inicio")} testid="lanc-filtro-inicio" /></Filtro>
        <Filtro label="Até"><DateField value={f.fim} onChange={set("fim")} testid="lanc-filtro-fim" /></Filtro>
        <Filtro label="Tipo"><Opcoes value={f.tipo} onChange={set("tipo")} testid="lanc-filtro-tipo" itens={[[TODOS, "Entradas e saídas"], ["entrada", "Entradas"], ["saida", "Saídas (pagamentos)"]]} /></Filtro>
        <Filtro label="Situação"><Opcoes value={f.situacao} onChange={set("situacao")} testid="lanc-filtro-situacao"
          itens={[[TODOS, "Todas"], ["sem_identificacao", "Sem identificação"], ["com_nota", "Com nota"], ["com_categoria", "Com categoria"], ["sem_categoria", "Sem categoria"], ["aplicacao_sugerida", "Aplicações sugeridas"], ["aplicacao", "Aplicações/resgates"]]} /></Filtro>
        <Filtro label="Valor (+ ou −)">
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutro-400">R$</span>
            <Input className="pl-9 bg-white tnum" inputMode="decimal" value={f.valor || ""} onChange={set("valor")} placeholder="0,00" title="Mostra entradas e saídas com esse valor" data-testid="lanc-filtro-valor" /></div>
        </Filtro>
        <Filtro label="Buscar">
          <div className="flex gap-2">
            <div className="relative flex-1"><Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutro-400" />
              <Input className="pl-9 bg-white" value={f.busca} onChange={set("busca")} placeholder="Descrição" data-testid="lanc-filtro-busca" /></div>
            {alterado && (
              <Button variant="outline" size="icon" className="shrink-0" title="Limpar filtros" aria-label="Limpar filtros" onClick={limpar} data-testid="lanc-limpar-filtros-btn">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Filtro>
      </div>
      {saldo && <SaldoConsolidado s={saldo} f={f} contaNome={f.conta !== TODOS ? (contas || []).find((c) => c.id === f.conta)?.nome : null} />}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <span className="text-sm text-neutro-500" data-testid="lanc-contagem">{lista.length} lançamento(s) na tela</span>
        <div className="flex flex-wrap gap-2">
          {podeEditar && <Button size="sm" onClick={() => setManual({})} data-testid="lanc-novo-manual-btn"><Plus className="h-4 w-4 mr-1" />Novo lançamento</Button>}
          <Button variant="outline" size="sm" onClick={() => setConferir(true)} title="Garante que cada transferência entre contas esteja nas duas contas, sem duplicar" data-testid="lanc-conferir-transf-btn">
            <ArrowLeftRight className="h-4 w-4 mr-2 text-violet-700" />Conferir transferências
          </Button>
          <Button variant="outline" size="sm" onClick={exportar} disabled={exportando} data-testid="lanc-exportar-excel-btn">
            <FileSpreadsheet className="h-4 w-4 mr-2 text-brand-700" />{exportando ? "Gerando…" : "Relatório para contabilidade (Excel + XMLs + PDFs)"}
          </Button>
        </div>
      </div>
      <SugeridasBar sugeridas={lista.filter((l) => l.sugestao_aplicacao)} contasAplic={contasAplic} onConfirmar={onAplicar} />
      <Card className="shadow-none overflow-x-auto">
        <Table data-testid="lancamentos-table" className={`table-fixed ${mostrarSaldo ? "min-w-[880px]" : "min-w-[760px]"}`}>
          <TableHeader><TableRow className="bg-neutro-50 [&>th]:text-[11px] [&>th]:font-semibold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-neutro-500">
            <TableHead className="w-[104px]">Data / Conta</TableHead><TableHead>Descrição / Notas</TableHead><TableHead className="text-right w-[112px]">Valor</TableHead>
            <TableHead className="w-[27%]">Categoria</TableHead>
            {mostrarSaldo && <TableHead className="text-right w-[120px]" title="Saldo da conta depois de cada lançamento">Saldo</TableHead>}
            <TableHead className={mostrarSaldo ? "w-[136px] 2xl:w-[188px]" : "w-[172px] xl:w-[224px]"} />
          </TableRow></TableHeader>
          <TableBody>
            {data && lista.length === 0 && <TableRow><TableCell colSpan={mostrarSaldo ? 6 : 5} className="text-center py-8 text-neutro-500">Nenhum lançamento encontrado.</TableCell></TableRow>}
            {lista.map((l, i) => <Linha key={l.id} l={l} ultimoDoDia={i === lista.length - 1 || lista[i + 1].data !== l.data} saldoApos={mostrarSaldo ? saldo?.saldo_apos?.[l.id] : null} mostrarSaldo={mostrarSaldo} categorias={categorias || []} contasAplic={contasAplic} onCategoria={onCategoria} onAbrir={setAberto} onAnexos={setAnexosDe} onAplicar={onAplicar} onDesfazer={onDesfazer} onVincularDev={onVincularDev} onEditar={setManual} onExcluir={setExcluir} />)}
          </TableBody>
        </Table>
      </Card>
      <p className="text-xs text-neutro-500 mt-2" data-testid="lanc-contagem">{lista.length} lançamento(s)</p>
      {conferir && <ConferirTransferencias inicio={f.inicio} fim={f.fim} onClose={() => setConferir(false)} onFeito={() => { setConferir(false); reload(); }} />}
      {manual && (
        <ManualDialog lanc={manual.id ? manual : null} contas={contas} categorias={categorias}
          onClose={() => setManual(null)} onSaved={(outro) => { if (!outro) setManual(null); reload(); }} />
      )}
      {excluir && (
        <AlertDialog open onOpenChange={(o) => { if (!o) setExcluir(null); }}>
          <AlertDialogContent data-testid="manual-excluir-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir lançamento manual?</AlertDialogTitle>
              <AlertDialogDescription>"{excluir.descricao}" de {brl(excluir.valor)} será removido. Vínculos com notas, frete ou devolução deste lançamento também saem.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="manual-excluir-cancelar">Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmarExclusao} className="bg-red-600 hover:bg-red-700" data-testid="manual-excluir-confirmar">Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {aberto && <LancamentoDialog lanc={aberto} onClose={() => setAberto(null)} onSaved={() => { setAberto(null); reload(); }} onAnexos={reload} />}
      {anexosDe && <AnexosLancamentoDialog lanc={anexosDe} onClose={() => setAnexosDe(null)} onChange={reload} />}
    </div>
  );
}
