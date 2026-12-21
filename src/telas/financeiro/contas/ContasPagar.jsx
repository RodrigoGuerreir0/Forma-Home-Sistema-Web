import { useCallback, useMemo, useState } from "react";
import { useCategorias } from "@/lib/categorias";
import { Plus, Repeat, Search, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DateField } from "@/components/DateField";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { Estado } from "@/components/Estado";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { Campo, ContaDialog } from "@/telas/financeiro/contas/ContaDialog";
import { PagarContaDialog } from "@/telas/financeiro/contas/PagarContaDialog";
import { EscopoDialog, RecorrenciasDialog } from "@/telas/financeiro/contas/Recorrencias";
import { AnexosDialog } from "@/telas/financeiro/contas/AnexosDialog";
import { ReguaVencimentos, fimDaRegua } from "@/telas/financeiro/contas/ReguaVencimentos";
import { RecorrenciasFichas } from "@/telas/financeiro/contas/RecorrenciasFichas";
import { ListaContas } from "@/telas/financeiro/contas/ListaContas";

const menosDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

const ResumoCard = ({ label, valor, extra, cor = "text-neutro-900", testid, i }) => {
  const a = entrada(i);
  return (
    <div className={`rounded-2xl border bg-card p-4 ${a.className}`} style={a.style}>
      <div className="text-[11px] font-semibold text-neutro-500 uppercase tracking-wide">{label}</div>
      <div className={`mt-1.5 text-xl font-semibold tnum ${cor}`} data-testid={testid}>{valor == null ? <Skeleton className="h-7 w-28" /> : <Contador valor={valor} formato={brl} />}</div>
      {extra && <div className="text-xs text-neutro-500 mt-0.5">{extra}</div>}
    </div>
  );
};

function Confirmar({ titulo, texto, onConfirm, onClose }) {
  return (
    <AlertDialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <AlertDialogContent data-testid="conta-confirmar-dialog">
        <AlertDialogHeader><AlertDialogTitle>{titulo}</AlertDialogTitle><AlertDialogDescription>{texto}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="conta-confirmar-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} data-testid="conta-confirmar-ok">Confirmar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const STATUS = [
  { valor: "abertas", label: "Abertas" },
  { valor: "a_vencer", label: "A vencer" },
  { valor: "vencidas", label: "Vencidas", ativo: "bg-red-600 shadow-sm shadow-red-600/30", texto: "text-white" },
  { valor: "pagas", label: "Pagas", ativo: "bg-green-600 shadow-sm shadow-green-600/30", texto: "text-white" },
  { valor: "todas", label: "Todas" },
];

function Filtros({ f, set }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)] items-end mb-4">
      <Campo label="Status">
        <PillSelect opcoes={STATUS} valor={f.status} onChange={set("status")} rotulo="Status" testid="contas-filtro-status" tamanho="sm" />
      </Campo>
      <Campo label="Vencimento de"><DateField value={f.inicio} onChange={set("inicio")} testid="contas-filtro-inicio" /></Campo>
      <Campo label="Até"><DateField value={f.fim} onChange={set("fim")} testid="contas-filtro-fim" /></Campo>
      <Campo label="Buscar">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input className="bg-white pl-8" value={f.busca} onChange={(e) => set("busca")(e.target.value)} placeholder="Descrição ou fornecedor" data-testid="contas-filtro-busca" />
        </div>
      </Campo>
    </div>
  );
}

export default function ContasPagar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const hoje = hojeISO();
  const [f, setF] = useState({ status: "abertas", inicio: "", fim: "", busca: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const busca = f.busca.trim();
  const params = { status: f.status, ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }), ...(busca && { busca }) };
  const { data: contas, error, reload } = useResource("/fin/contas-pagar", params);
  const { data: resumo, reload: reloadResumo } = useResource("/fin/contas-pagar/resumo");
  const { data: recs, reload: reloadRecs } = useResource("/fin/contas-pagar/recorrencias/lista");
  const { data: regua, reload: reloadRegua } = useResource("/fin/contas-pagar", { status: "abertas", fim: fimDaRegua() });
  // com "Abertas" sem datas, mostra também as pagas dos últimos 30 dias (grupo Pagas, recolhido)
  const comPagas = f.status === "abertas" && !f.inicio && !f.fim;
  const pagasRes = useResource(comPagas ? "/fin/contas-pagar" : null, { status: "pagas", inicio: menosDias(hoje, 30), ...(busca && { busca }) });
  const { data: categorias } = useCategorias();
  const { data: contasBancarias } = useResource("/fin/contas");
  const [dlg, setDlg] = useState(null);
  const [estados, setEstados] = useState({}); // id -> "pagando" | "pagou"

  const recarregar = useCallback(() => Promise.all([reload(), reloadResumo(), reloadRecs(), reloadRegua(), pagasRes.reload()]), [reload, reloadResumo, reloadRecs, reloadRegua, pagasRes.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const fechar = () => setDlg(null);
  const salvo = () => { setDlg(null); recarregar(); };

  // pagamento animado: a linha fica verde com o selo "Paga", recolhe e vai para o grupo Pagas
  const animarPago = (id) => {
    setEstados((e) => ({ ...e, [id]: "pagou" }));
    setTimeout(async () => {
      await recarregar();
      setEstados((e) => { const n = { ...e }; delete n[id]; return n; });
    }, 1200);
  };

  const pagar1 = async (c) => {
    const s = c.sugestao_extrato;
    if (!s) return;
    setEstados((e) => ({ ...e, [c.id]: "pagando" }));
    try {
      const r = await api("post", `/fin/contas-pagar/${c.id}/pagar`, { data_pagamento: s.data, valor_pago: Math.abs(s.valor), conta_id: s.conta_id || null, lancamento_id: s.id });
      if (r.aviso) toast.warning(r.aviso);
      else toast.success(`"${c.descricao}" paga e conciliada`);
      animarPago(c.id);
    } catch (e) {
      toast.error(errMsg(e));
      setEstados((x) => { const n = { ...x }; delete n[c.id]; return n; });
    }
  };

  const executar = async (metodo, path, msg, query) => {
    try {
      await api(metodo, path, null, query);
      toast.success(msg);
      salvo();
    } catch (e) {
      toast.error(errMsg(e));
      fechar();
    }
  };

  const onAcao = (acao, c) => {
    const rec = c.origem === "recorrente";
    if (acao === "anexos") return setDlg({ tipo: "anexos", c });
    if (acao === "detalhes") return setDlg({ tipo: "editar", c, escopo: "esta" });
    if (acao === "pagar") return setDlg({ tipo: "pagar", c });
    if (acao === "vincular") return setDlg({ tipo: "vincular", c });
    if (acao === "editar") return setDlg(rec ? { tipo: "escopo", acao, c } : { tipo: "editar", c, escopo: "esta" });
    if (acao === "excluir") return setDlg(rec ? { tipo: "escopo", acao, c } : { tipo: "confirmar", acao, c, escopo: "esta" });
    setDlg({ tipo: "confirmar", acao, c });
  };

  const confirmar = () => {
    const { acao, c, escopo } = dlg;
    if (acao === "excluir") return executar("delete", `/fin/contas-pagar/${c.id}`, "Conta excluída", { escopo });
    if (acao === "desfazer") return executar("post", `/fin/contas-pagar/${c.id}/desfazer`, "Pagamento desfeito");
    return executar("delete", `/fin/contas-pagar/${c.id}/vincular`, "Vínculo com o extrato removido");
  };
  const textos = {
    excluir: ["Excluir conta?", (d) => (d.escopo === "proximas" ? "Esta e as próximas contas em aberto desta recorrência serão removidas e a recorrência encerrada. As pagas ficam no histórico. Os PDFs anexados às contas removidas também são apagados." : d.c.anexos_qtd ? `A conta será removida, junto com ${d.c.anexos_qtd} PDF(s) anexado(s).` : "A conta será removida.")],
    desfazer: ["Desfazer pagamento?", () => "A conta volta a ficar em aberto e o vínculo com o extrato, se houver, é removido."],
    desvincular: ["Desvincular do extrato?", () => "A conta continua paga, mas sem lançamento do extrato vinculado."],
  };

  const pagasRecentes = comPagas ? pagasRes.data : null;
  const lista = useMemo(() => {
    if (!contas) return null;
    const ids = new Set(contas.map((c) => c.id));
    return [...contas, ...(pagasRecentes || []).filter((c) => !ids.has(c.id))];
  }, [contas, pagasRecentes]);
  const doFiltro = contas || [];
  const nSugestoes = doFiltro.filter((c) => c.status !== "paga" && c.sugestao_extrato).length;

  // régua: o que está escolhido nela sai dos próprios filtros
  const selRegua = f.status === "vencidas" && !f.inicio && !f.fim ? "vencidas" : f.inicio && f.inicio === f.fim ? f.inicio : null;
  const escolherRegua = (v) => setF((x) => (v == null ? { ...x, status: "abertas", inicio: "", fim: "" }
    : v === "vencidas" ? { ...x, status: "vencidas", inicio: "", fim: "" } : { ...x, status: "abertas", inicio: v, fim: v }));

  return (
    <div className="space-y-5">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <ResumoCard i={0} label="Vencidas" valor={resumo?.vencidas_valor} extra={resumo ? `${resumo.vencidas_qtd} conta(s)` : ""} cor={resumo?.vencidas_qtd ? "text-red-700" : undefined} testid="contas-card-vencidas" />
        <ResumoCard i={1} label="Vence em 7 dias" valor={resumo?.vence_7_dias} testid="contas-card-7dias" />
        <ResumoCard i={2} label="A pagar no mês" valor={resumo?.a_pagar_mes} testid="contas-card-mes" />
        <ResumoCard i={3} label="Pago no mês" valor={resumo?.pago_mes} cor="text-green-700" testid="contas-card-pago" />
        <div className="col-span-2 lg:col-span-1"><ResumoCard i={4} label="Fixo mensal previsto" valor={resumo?.fixo_mensal} extra="recorrências ativas, por mês" testid="contas-card-fixo" /></div>
      </div>

      <ReguaVencimentos contas={regua} sel={selRegua} onSel={escolherRegua} />

      <RecorrenciasFichas recs={recs} onMudou={recarregar} onGerenciar={() => setDlg({ tipo: "recorrencias" })} />

      <div>
        <div className="flex flex-wrap items-center gap-2 justify-end mb-3">
          {nSugestoes > 0 && podeEditar && (
            <span className="mr-auto inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-800 ring-1 ring-brand-200 animate-in fade-in zoom-in-95" data-testid="contas-sugestoes-qtd">
              <Wallet className="h-3.5 w-3.5" /><span className="tnum">{nSugestoes}</span> conta(s) já aparecem no extrato: pague com um clique
            </span>
          )}
          {(!recs || recs.length === 0) && <Button variant="outline" onClick={() => setDlg({ tipo: "recorrencias" })} data-testid="contas-recorrencias-btn"><Repeat className="h-4 w-4 mr-1" />Recorrências ativas</Button>}
          {podeEditar && <Button onClick={() => setDlg({ tipo: "editar", c: {} })} data-testid="contas-nova-btn"><Plus className="h-4 w-4 mr-1" />Nova conta</Button>}
        </div>
        <Filtros f={f} set={set} />
        <Estado data={lista} error={error} reload={reload}
          vazio={lista?.length === 0 && { icone: Wallet, titulo: "Nenhuma conta encontrada", texto: f.status === "abertas" && !f.inicio && !f.fim && !busca ? "Nada em aberto. Tudo pago!" : "Mude os filtros ou limpe a busca." }}>
          {(l) => <ListaContas contas={l} onAcao={onAcao} onPagar1={pagar1} estados={estados} pagasFechadas={comPagas} />}
        </Estado>
        <p className="text-xs text-neutro-500 mt-2" data-testid="contas-contagem">{doFiltro.length} conta(s) · total {brl(doFiltro.reduce((s, c) => s + (c.status === "paga" ? c.valor_pago || 0 : c.valor), 0))}{pagasRecentes?.length ? ` · mais ${pagasRecentes.length} paga(s) nos últimos 30 dias` : ""}</p>
      </div>

      {dlg?.tipo === "editar" && (
        <ContaDialog conta={dlg.c} escopo={dlg.escopo} recorrencia={(recs || []).find((r) => r.id === dlg.c.recorrencia_id)}
          categorias={categorias} onClose={fechar} onSaved={salvo} />
      )}
      {dlg?.tipo === "escopo" && (
        <EscopoDialog acao={dlg.acao} onClose={fechar}
          onEscolher={(escopo) => setDlg(dlg.acao === "editar" ? { tipo: "editar", c: dlg.c, escopo } : { tipo: "confirmar", acao: "excluir", c: dlg.c, escopo })} />
      )}
      {dlg?.tipo === "confirmar" && (
        <Confirmar titulo={textos[dlg.acao][0]} texto={textos[dlg.acao][1](dlg)} onConfirm={confirmar} onClose={fechar} />
      )}
      {(dlg?.tipo === "pagar" || dlg?.tipo === "vincular") && (
        <PagarContaDialog conta={dlg.c} contasBancarias={contasBancarias} somenteVincular={dlg.tipo === "vincular"} onClose={fechar}
          onSaved={() => { if (dlg.tipo === "pagar") { const id = dlg.c.id; setDlg(null); animarPago(id); } else salvo(); }} />
      )}
      {dlg?.tipo === "anexos" && <AnexosDialog conta={dlg.c} onClose={fechar} onChange={reload} />}
      {dlg?.tipo === "recorrencias" && <RecorrenciasDialog onClose={fechar} onChange={recarregar} />}
    </div>
  );
}
