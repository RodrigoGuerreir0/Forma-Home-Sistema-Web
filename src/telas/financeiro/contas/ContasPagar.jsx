import { useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { Plus, Repeat, Pencil, Trash2, Undo2, Link2, X, Paperclip, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { Campo, ContaDialog } from "@/telas/financeiro/contas/ContaDialog";
import { PagarContaDialog } from "@/telas/financeiro/contas/PagarContaDialog";
import { EscopoDialog, RecorrenciasDialog } from "@/telas/financeiro/contas/Recorrencias";
import { AnexosDialog } from "@/telas/financeiro/contas/AnexosDialog";

const SITUACAO = {
  vencida: ["Vencida", "bg-red-50 text-red-800 border-red-200", "bg-red-50/40"],
  hoje: ["Vence hoje", "bg-amber-50 text-amber-800 border-amber-300", "bg-amber-50/50"],
  a_vencer: ["A vencer", "bg-neutro-100 text-neutro-700 border-neutro-300", ""],
  paga: ["Paga", "bg-green-50 text-green-800 border-green-200", ""],
  conciliada: ["Conciliada", "bg-green-100 text-green-900 border-green-300", ""],
};

const ResumoCard = ({ label, valor, extra, cor = "text-neutro-900", testid }) => (
  <Card className="shadow-none p-4">
    <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{label}</div>
    <div className={`mt-1.5 text-xl font-semibold tnum ${cor}`} data-testid={testid}>{valor == null ? "…" : brl(valor)}</div>
    {extra && <div className="text-xs text-neutro-500 mt-0.5">{extra}</div>}
  </Card>
);

function Selos({ c }) {
  return (
    <span className="flex flex-wrap gap-1 mt-0.5">
      {c.origem === "recorrente" && <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200" data-testid={`conta-selo-recorrente-${c.id}`}>Recorrente</Badge>}
      {c.origem === "fatura" && <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200">Fatura cartão</Badge>}
      {c.valor_estimado && c.status !== "paga" && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`conta-selo-estimado-${c.id}`}>Valor estimado</Badge>}
    </span>
  );
}

function Linha({ c, onAcao }) {
  const podeEditar = useEdicao();
  const [rot, cls, fundo] = SITUACAO[c.situacao];
  const fatura = c.origem === "fatura";
  const paga = c.status === "paga";
  const Acao = ({ icon: I, title, acao, cor = "" }) => (
    <Button variant="ghost" size="icon" className={`h-8 w-8 ${cor}`} title={title} onClick={() => onAcao(acao, c)} data-testid={`conta-${acao}-${c.id}`}><I className="h-4 w-4" /></Button>
  );
  return (
    <TableRow className={fundo} data-testid={`conta-row-${c.id}`}>
      <TableCell className="tnum whitespace-nowrap">{dataBR(c.vencimento)}</TableCell>
      <TableCell>
        <div className="text-sm font-medium">{c.descricao}</div>
        {c.fornecedor && <div className="text-xs text-neutro-500">{c.fornecedor}</div>}
        <Selos c={c} />
      </TableCell>
      <TableCell className="text-sm text-neutro-600">{c.categoria_nome || "—"}</TableCell>
      <TableCell className="text-right tnum whitespace-nowrap">
        {brl(paga ? c.valor_pago : c.valor)}
        {paga && Math.abs((c.valor_pago || 0) - c.valor) >= 0.005 && <div className="text-xs text-neutro-500">conta: {brl(c.valor)}</div>}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={cls} data-testid={`conta-status-${c.id}`}>{rot}</Badge>
        {paga && <div className="text-xs text-neutro-500 mt-0.5">em {dataBR(c.data_pagamento)}</div>}
        {c.lancamento && <div className="text-xs text-neutro-500" title={c.lancamento.descricao}>Extrato: {dataBR(c.lancamento.data)} · {brl(c.lancamento.valor)}</div>}
      </TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {(podeEditar || c.anexos_qtd > 0) && (
          <Button variant="ghost" size="sm" className={`h-8 px-2 mr-1 ${c.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`}
            title={c.anexos_qtd ? `${c.anexos_qtd} PDF(s) anexado(s)` : "Anexar PDF (boleto, guia, comprovante)"} onClick={() => onAcao("anexos", c)} data-testid={`conta-anexos-${c.id}`}>
            <Paperclip className="h-4 w-4" />{c.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{c.anexos_qtd}</span>}
          </Button>
        )}
        {/* quem só vê: só anexos (para baixar) e detalhes */}
        {!podeEditar && !fatura && <Acao icon={Eye} title="Detalhes" acao="detalhes" />}
        {podeEditar && !paga && <Button size="sm" variant="outline" className="h-8 border-brand-200 text-brand-700 hover:bg-brand-50 hover:text-brand-800" onClick={() => onAcao("pagar", c)} data-testid={`conta-pagar-${c.id}`}>Pagar</Button>}
        {podeEditar && paga && !c.lancamento_id && <Acao icon={Link2} title="Vincular ao extrato" acao="vincular" />}
        {podeEditar && paga && c.lancamento_id && <Acao icon={X} title="Desvincular do extrato" acao="desvincular" />}
        {podeEditar && paga && <Acao icon={Undo2} title="Desfazer pagamento" acao="desfazer" />}
        {podeEditar && !fatura && <Acao icon={Pencil} title="Editar" acao="editar" />}
        {podeEditar && !fatura && <Acao icon={Trash2} title="Excluir" acao="excluir" cor="text-neutro-500 hover:text-red-600" />}
      </TableCell>
    </TableRow>
  );
}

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

function Filtros({ f, set }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
      <Campo label="Status">
        <Select value={f.status} onValueChange={set("status")}>
          <SelectTrigger className="bg-white" data-testid="contas-filtro-status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="abertas">A vencer + Vencidas</SelectItem>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="a_vencer">A vencer</SelectItem>
            <SelectItem value="vencidas">Vencidas</SelectItem>
            <SelectItem value="pagas">Pagas</SelectItem>
          </SelectContent>
        </Select>
      </Campo>
      <Campo label="Vencimento de"><DateField value={f.inicio} onChange={set("inicio")} testid="contas-filtro-inicio" /></Campo>
      <Campo label="Até"><DateField value={f.fim} onChange={set("fim")} testid="contas-filtro-fim" /></Campo>
      <Campo label="Buscar"><Input className="bg-white" value={f.busca} onChange={(e) => set("busca")(e.target.value)} placeholder="Descrição ou fornecedor" data-testid="contas-filtro-busca" /></Campo>
    </div>
  );
}

export default function ContasPagar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [f, setF] = useState({ status: "abertas", inicio: "", fim: "", busca: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const params = { status: f.status, ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }), ...(f.busca.trim() && { busca: f.busca.trim() }) };
  const { data: contas, reload } = useResource("/fin/contas-pagar", params);
  const { data: resumo, reload: reloadResumo } = useResource("/fin/contas-pagar/resumo");
  const { data: recs, reload: reloadRecs } = useResource("/fin/contas-pagar/recorrencias/lista");
  const { data: categorias } = useCategorias();
  const { data: contasBancarias } = useResource("/fin/contas");
  const [dlg, setDlg] = useState(null);
  const recarregar = () => { reload(); reloadResumo(); reloadRecs(); };
  const fechar = () => setDlg(null);
  const salvo = () => { setDlg(null); recarregar(); };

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
  const lista = contas || [];

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mb-5">
        <ResumoCard label="Vencidas" valor={resumo?.vencidas_valor} extra={resumo ? `${resumo.vencidas_qtd} conta(s)` : ""} cor={resumo?.vencidas_qtd ? "text-red-700" : undefined} testid="contas-card-vencidas" />
        <ResumoCard label="Vence em 7 dias" valor={resumo?.vence_7_dias} testid="contas-card-7dias" />
        <ResumoCard label="A pagar no mês" valor={resumo?.a_pagar_mes} testid="contas-card-mes" />
        <ResumoCard label="Pago no mês" valor={resumo?.pago_mes} cor="text-green-700" testid="contas-card-pago" />
        <ResumoCard label="Fixo mensal previsto" valor={resumo?.fixo_mensal} extra="recorrências ativas, por mês" testid="contas-card-fixo" />
      </div>
      <div className="flex flex-wrap gap-2 justify-end mb-3">
        <Button variant="outline" onClick={() => setDlg({ tipo: "recorrencias" })} data-testid="contas-recorrencias-btn"><Repeat className="h-4 w-4 mr-1" />Recorrências ativas</Button>
        {podeEditar && <Button onClick={() => setDlg({ tipo: "editar", c: {} })} data-testid="contas-nova-btn"><Plus className="h-4 w-4 mr-1" />Nova conta</Button>}
      </div>
      <Filtros f={f} set={set} />
      <Card className="shadow-none overflow-x-auto">
        <Table data-testid="contas-tabela">
          <TableHeader>
            <TableRow>
              <TableHead>Vencimento</TableHead><TableHead>Descrição / Fornecedor</TableHead><TableHead>Categoria</TableHead>
              <TableHead className="text-right">Valor</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contas && lista.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-sm text-neutro-500 py-8">Nenhuma conta encontrada.</TableCell></TableRow>}
            {lista.map((c) => <Linha key={c.id} c={c} onAcao={onAcao} />)}
          </TableBody>
        </Table>
      </Card>
      <p className="text-xs text-neutro-500 mt-2" data-testid="contas-contagem">{lista.length} conta(s) · total {brl(lista.reduce((s, c) => s + (c.status === "paga" ? c.valor_pago || 0 : c.valor), 0))}</p>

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
        <PagarContaDialog conta={dlg.c} contasBancarias={contasBancarias} somenteVincular={dlg.tipo === "vincular"} onClose={fechar} onSaved={salvo} />
      )}
      {dlg?.tipo === "anexos" && <AnexosDialog conta={dlg.c} onClose={fechar} onChange={reload} />}
      {dlg?.tipo === "recorrencias" && <RecorrenciasDialog onClose={fechar} onChange={() => { reload(); reloadResumo(); reloadRecs(); }} />}
    </div>
  );
}
