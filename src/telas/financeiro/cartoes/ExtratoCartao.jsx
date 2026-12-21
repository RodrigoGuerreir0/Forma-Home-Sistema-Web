import { useMemo, useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import { Upload, FileSpreadsheet, Paperclip, History, Trash2, Search, Loader2, Check, Receipt, ArrowRightLeft, Plus, ChevronRight } from "lucide-react";
import { BarrasMensais, BarrasHorizontais, Legenda, COR } from "@/components/graficos";
import { hojeISO } from "@/lib/format";
import { paraNumero } from "@/telas/financeiro/cartoes/util";
import { faturaDaData } from "@/telas/financeiro/cartoes/ImportarCartao";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { AnexosPainel } from "@/components/AnexosPainel";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { mesBR } from "@/telas/financeiro/cartoes/util";
import { ImportarCartaoDialog } from "@/telas/financeiro/cartoes/ImportarCartao";

const TODAS = "__todas";
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMesLongo = (c) => (c && c !== "sem" ? `${MESES_LONGOS[Number(c.slice(5, 7)) - 1]} ${c.slice(0, 4)}` : "sem fatura");
const SEM = "__sem";
const PAG = "__pagamento";

function AnexosDialog({ l, onClose, onChange }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="cartao-anexos-dialog">
        <DialogHeader>
          <DialogTitle>Comprovantes e notas</DialogTitle>
          <DialogDescription>{dataBR(l.data)} · {l.descricao} · {brl(l.valor)}. Anexe o comprovante, o PDF da nota ou o XML da nota fiscal. Tudo vai junto no pacote para a contabilidade.</DialogDescription>
        </DialogHeader>
        <AnexosPainel caminho={`/fin/cartoes/lanc/${l.id}`} origem="cartao" tipoInicial="nota" aceitaXmlImagem onChange={onChange} />
      </DialogContent>
    </Dialog>
  );
}

function NotasDialog({ l, onClose, onDone }) {
  const api = useApi();
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const { data } = useResource(`/fin/cartoes/lanc/${l.id}/fiscais`, termo ? { busca: termo } : undefined);
  const [sel, setSel] = useState(() => new Set(l.docs_fiscais.map((d) => d.id)));
  const [salvando, setSalvando] = useState(false);
  const alternar = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const salvar = async () => {
    setSalvando(true);
    try {
      await api("put", `/fin/cartoes/lanc/${l.id}/docs-fiscais`, { doc_ids: [...sel] });
      toast.success(sel.size ? "Nota(s) ligada(s) à compra" : "Notas desligadas");
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="cartao-notas-dialog">
        <DialogHeader>
          <DialogTitle>Ligar nota fiscal do Fiscal</DialogTitle>
          <DialogDescription>{dataBR(l.data)} · {l.descricao} · {brl(l.valor)}. Aparecem as notas recebidas perto da data da compra; as de valor igual vêm primeiro.</DialogDescription>
        </DialogHeader>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setTermo(busca.trim()); }}>
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por fornecedor, CNPJ ou número da nota" data-testid="cartao-notas-busca" />
          <Button type="submit" variant="outline"><Search className="h-4 w-4" /></Button>
        </form>
        <div className="rounded-md border divide-y max-h-[50vh] overflow-y-auto">
          {!data && <p className="p-4 text-sm text-neutro-500">Carregando...</p>}
          {data && data.length === 0 && <p className="p-4 text-sm text-neutro-500">Nenhuma nota encontrada{termo ? "" : " perto da data desta compra. Tente buscar pelo nome do fornecedor"}.</p>}
          {(data || []).map((d) => (
            <label key={d.id} className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-neutro-50 ${sel.has(d.id) ? "bg-brand-50" : ""}`}>
              <input type="checkbox" checked={sel.has(d.id)} onChange={() => alternar(d.id)} className="h-4 w-4 accent-brand-700" />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero}</span> · {d.emitente_nome}
                <span className="block text-xs text-neutro-500">Emitida em {dataBR(d.data_emissao)}</span>
              </span>
              <span className="tnum text-right">{brl(d.valor)}{d.valor_confere && <span className="block text-[11px] text-green-700">valor igual</span>}</span>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando} data-testid="cartao-notas-salvar"><Check className="h-4 w-4 mr-1" />Salvar ({sel.size})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportacoesDialog({ cartaoId, onClose, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource(`/fin/cartoes/${cartaoId}/extrato/importacoes`);
  const { data: cartoes } = useResource("/fin/cartoes");
  const outros = (cartoes || []).filter((c) => c.id !== cartaoId);
  const [apagar, setApagar] = useState(null);
  const [mover, setMover] = useState(null); // { imp, destino }
  const moverAgora = async () => {
    try {
      const r = await api("post", `/fin/cartoes/extrato/importacoes/${mover.imp.id}/mover`, { cartao_id: mover.destino });
      toast.success(`${r.movidas + r.juntadas} linha(s) passada(s) para o cartão ${r.cartao}${r.juntadas ? ` (${r.juntadas} juntada(s) com lançamentos manuais de lá)` : ""}${r.ja_existiam ? ` · ${r.ja_existiam} já existiam lá` : ""}`);
      setMover(null); reload(); onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const desfazer = async () => {
    try {
      const r = await api("delete", `/fin/cartoes/extrato/importacoes/${apagar.id}`);
      toast.success(`Importação excluída (${r.excluidos} linha(s) removida(s)${r.voltaram_manuais ? `; ${r.voltaram_manuais} voltaram a ser lançamentos manuais` : ""})`);
      setApagar(null); reload(); onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl" data-testid="cartao-importacoes-dialog">
        <DialogHeader><DialogTitle>Importações deste cartão</DialogTitle>{podeEditar && <DialogDescription>Importou no cartão errado? Use <b>Mover</b> para passar tudo para o cartão certo (mantém categorias e anexos) ou <b>Excluir</b> para apagar a importação inteira.</DialogDescription>}</DialogHeader>
        <div className="rounded-md border divide-y text-sm">
          {data && data.length === 0 && <p className="p-4 text-neutro-500">Nenhuma importação ainda.</p>}
          {(data || []).map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1"><span className="font-medium truncate block" title={i.arquivo}>{i.arquivo || "(sem nome)"}</span>
                <span className="text-xs text-neutro-500">{dataBR(i.criado_em)} · {i.qtd} linha(s) · {dataBR(i.inicio)} a {dataBR(i.fim)}{i.fatura ? ` · fatura ${mesBR(i.fatura)}` : ""} · {String(i.formato).toUpperCase()}</span></span>
              {podeEditar && outros.length > 0 && <Button size="sm" variant="outline" onClick={() => setMover({ imp: i, destino: outros[0].id })} data-testid={`cartao-mover-${i.id}`}><ArrowRightLeft className="h-4 w-4 mr-1" />Mover</Button>}
              {podeEditar && <Button size="sm" variant="outline" className="text-red-700" onClick={() => setApagar(i)} data-testid={`cartao-desfazer-${i.id}`}><Trash2 className="h-4 w-4 mr-1" />Excluir</Button>}
            </div>
          ))}
        </div>
        {apagar && (
          <AlertDialog open onOpenChange={() => setApagar(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir a importação "{apagar.arquivo}"?</AlertDialogTitle>
                <AlertDialogDescription>As {apagar.qtd} linha(s) dessa importação serão excluídas, junto com as categorias, comprovantes anexados e notas ligadas a elas. Não dá para desfazer.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={desfazer} className="bg-red-600 hover:bg-red-700" data-testid="cartao-desfazer-confirmar">Sim, excluir</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        {mover && (
          <AlertDialog open onOpenChange={() => setMover(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Mover "{mover.imp.arquivo}" para outro cartão</AlertDialogTitle>
                <AlertDialogDescription>As {mover.imp.qtd} linha(s) saem deste cartão e vão para o cartão escolhido, com categorias, comprovantes e notas. Linhas que já existirem lá são descartadas.</AlertDialogDescription>
              </AlertDialogHeader>
              <Select value={mover.destino} onValueChange={(v) => setMover({ ...mover, destino: v })}>
                <SelectTrigger data-testid="cartao-mover-destino"><SelectValue /></SelectTrigger>
                <SelectContent>{outros.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
              <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={moverAgora} data-testid="cartao-mover-confirmar">Mover</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </DialogContent>
    </Dialog>
  );
}

const C = ({ label, children, className = "" }) => <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>;

function ManualDialog({ cartao, categorias, onClose, onDone }) {
  const api = useApi();
  const [f, setF] = useState({ tipo: "compra", data: hojeISO(), descricao: "", valor: "", parcelas: "1", categoria_id: "", observacao: "" });
  const [salvando, setSalvando] = useState(false);
  const valor = paraNumero(f.valor);
  const n = f.tipo === "credito" ? 1 : Number(f.parcelas);
  const valido = f.descricao.trim() && valor > 0 && f.data && Number.isInteger(n) && n >= 1 && n <= 72;
  const parcela = valido ? Math.floor(Math.round(valor * 100) / n) / 100 : 0;
  const fatura = f.data ? faturaDaData(cartao, f.data) : "";
  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await api("post", `/fin/cartoes/${cartao.id}/extrato/manual`, { ...f, valor, parcelas: n, categoria_id: f.categoria_id || null });
      toast.success(r.criados > 1 ? `Lançado em ${r.criados} parcelas, a partir da fatura ${mesBR(r.fatura)}` : `Lançado na fatura ${mesBR(r.fatura)}`);
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg" data-testid="cartao-manual-dialog">
        <DialogHeader>
          <DialogTitle>Novo lançamento manual · {cartao.nome}</DialogTitle>
          <DialogDescription>Para compras que ainda não vieram no extrato do banco. Quando você importar o extrato, a linha igual (mesmo valor e fatura) se junta a este lançamento, sem duplicar.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <C label="Tipo">
            <Select value={f.tipo} onValueChange={(v) => setF({ ...f, tipo: v })}>
              <SelectTrigger data-testid="cartao-manual-tipo"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="compra">Compra</SelectItem><SelectItem value="credito">Estorno / crédito</SelectItem></SelectContent>
            </Select>
          </C>
          <C label="Data da compra"><DateField value={f.data} onChange={(v) => setF({ ...f, data: v })} clearable={false} testid="cartao-manual-data" /></C>
          <C label="Descrição" className="col-span-2"><Input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} placeholder="Ex.: Filamentos Voolt" data-testid="cartao-manual-descricao" /></C>
          <C label="Valor total (R$)"><Input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="0,00" data-testid="cartao-manual-valor" /></C>
          <C label="Nº de parcelas"><Input inputMode="numeric" value={f.tipo === "credito" ? "1" : f.parcelas} disabled={f.tipo === "credito"} onChange={(e) => setF({ ...f, parcelas: e.target.value })} data-testid="cartao-manual-parcelas" /></C>
          <C label="Categoria" className="col-span-2">
            <SelectBusca onCriar={criarCategoria} value={f.categoria_id || SEM} onChange={(v) => setF({ ...f, categoria_id: v === SEM ? "" : v })} opcoes={[[SEM, "Sem categoria"], ...(categorias || []).map((c) => [c.id, c.nome])]} busca="Pesquisar classificação..." quebrar testid="cartao-manual-categoria" />
          </C>
          <C label="Observação (opcional)" className="col-span-2"><Input value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></C>
        </div>
        {valido && <p className="text-xs text-neutro-500">{n > 1 ? `${n}× de ${brl(parcela)} (ajuste de centavos na última), ` : `${brl(valor)}, `}a partir da fatura {mesBR(fatura)} (fecha dia {cartao.dia_fechamento}).</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={!valido || salvando} data-testid="cartao-manual-salvar">{salvando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}Lançar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


const somaV = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;
const vencimentoDe = (cartao, mes) => {
  const [a, m] = mes.split("-").map(Number);
  const ult = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(cartao.dia_vencimento, ult)).padStart(2, "0")}`;
};
const somarMes = (mes, n) => { const [a, m] = mes.split("-").map(Number); return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7); };

function resumir(lista) {
  const compras = lista.filter((i) => !i.pagamento && i.valor < 0);
  const creditos = lista.filter((i) => !i.pagamento && i.valor > 0);
  const c = -somaV(compras.map((i) => i.valor));
  const e = somaV(creditos.map((i) => i.valor));
  return {
    compras: c, creditos: e, total: Math.round((c - e) * 100) / 100, pagamentos: somaV(lista.filter((i) => i.pagamento).map((i) => i.valor)),
    n: compras.length + creditos.length, semCat: compras.concat(creditos).filter((i) => !i.categoria_id).length,
    semComp: compras.filter((i) => !i.anexos_qtd && !i.docs_fiscais.length).length,
  };
}

const Kpi = ({ titulo, valor, sub, cor = "text-neutro-900", destaque }) => (
  <div className={`rounded-xl border px-4 py-3 ${destaque ? "bg-neutro-900 border-neutro-900 text-white" : "bg-card"}`}>
    <div className={`text-[11px] font-semibold uppercase tracking-wide ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{titulo}</div>
    <div className={`mt-1 text-xl font-semibold tnum ${destaque ? "text-white" : cor}`}>{valor}</div>
    {sub && <div className={`text-xs mt-0.5 ${destaque ? "text-neutro-300" : "text-neutro-500"}`}>{sub}</div>}
  </div>
);

function Linha({ l, opcoes, marcada, onMarcar, onCategoria, onAnexos, onNotas, onExcluir }) {
  const podeEditar = useEdicao();
  return (
    <TableRow data-testid={`cartao-linha-${l.id}`} className={marcada ? "bg-red-50/60" : undefined}>
      {podeEditar && <TableCell className="align-top px-3"><input type="checkbox" className="h-4 w-4 mt-0.5 accent-brand-700" checked={marcada} onChange={onMarcar} data-testid={`cartao-marcar-${l.id}`} /></TableCell>}
      <TableCell className="align-top tnum text-[12.5px] font-medium text-neutro-700 whitespace-nowrap">{dataBR(l.data)}</TableCell>
      <TableCell className="align-top text-[12.5px] leading-snug text-neutro-800 break-words">
        {l.descricao}
        {l.pagamento && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100">Pagamento da fatura</Badge>}
        {l.manual && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-neutro-100 text-neutro-700 border-neutro-300" title="Lançado à mão; quando o extrato do banco for importado, a linha igual se junta a este lançamento">Manual</Badge>}
        {l.manual_original && <Badge variant="outline" className="ml-2 px-1.5 py-0 text-[10px] bg-violet-50 text-violet-800 border-violet-200" title={`Era o lançamento manual: ${l.manual_original.descricao}`}>conferido com manual</Badge>}
        {l.observacao && <div className="text-[11px] text-neutro-500">{l.observacao}</div>}
        {l.docs_fiscais.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {l.docs_fiscais.map((d) => <Badge key={d.id} variant="outline" className="bg-brand-50 text-brand-800 border-brand-200 text-[11px]" title={d.emitente_nome}>{d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {brl(d.valor_ligado)}</Badge>)}
          </div>
        )}
      </TableCell>
      <TableCell className={`align-top text-right tnum text-[12.5px] font-semibold ${l.valor < 0 ? "text-neutro-900" : "text-green-700"}`}>{l.valor < 0 ? brl(-l.valor) : `+ ${brl(l.valor)}`}</TableCell>
      <TableCell className="align-top min-w-0">
        {podeEditar ? (
          <SelectBusca onCriar={criarCategoria} value={l.pagamento ? PAG : l.categoria_id || SEM} onChange={onCategoria} opcoes={opcoes} busca="Pesquisar classificação..." quebrar
            className={`bg-white text-[12.5px] min-h-8 py-1 ${!l.pagamento && !l.categoria_id ? "border-amber-300 bg-amber-50" : ""}`} testid={`cartao-categoria-${l.id}`} />
        ) : (
          <span className={`text-[12.5px] ${!l.pagamento && !l.categoria_id ? "text-amber-700" : "text-neutro-800"}`} data-testid={`cartao-categoria-${l.id}`}>
            {l.pagamento ? "Pagamento da fatura (não é despesa)" : (opcoes.find(([id]) => id === l.categoria_id)?.[1] || l.categoria_nome || "Sem categoria")}
          </span>
        )}
        {l.categoria_auto && l.categoria_id && <div className="mt-1 text-[11px] text-neutro-500">Automática (mesma descrição de antes)</div>}
      </TableCell>
      <TableCell className="align-top whitespace-nowrap text-right pr-3">
        {(podeEditar || l.anexos_qtd > 0) && (
          <Button variant="ghost" size="sm" className={`px-2 ${l.anexos_qtd ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`} title={l.anexos_qtd ? `${l.anexos_qtd} arquivo(s) anexado(s)` : "Anexar comprovante ou nota (PDF, XML ou imagem)"} onClick={onAnexos} data-testid={`cartao-anexos-${l.id}`}>
            <Paperclip className="h-4 w-4" />{l.anexos_qtd > 0 && <span className="ml-0.5 text-xs font-semibold tnum">{l.anexos_qtd}</span>}
          </Button>
        )}
        {podeEditar && !l.pagamento && (
          <Button variant="ghost" size="sm" className={`px-2 ${l.docs_fiscais.length ? "text-brand-700" : "text-neutro-400 hover:text-neutro-700"}`} title="Ligar nota fiscal recebida (Fiscal)" onClick={onNotas} data-testid={`cartao-notas-${l.id}`}>
            <Receipt className="h-4 w-4" />
          </Button>
        )}
        {podeEditar && (
          <Button variant="ghost" size="sm" className="px-2 text-neutro-400 hover:text-red-600" title="Excluir esta linha" onClick={onExcluir} data-testid={`cartao-excluir-${l.id}`}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

const STATUS = {
  aberta: ["Fatura aberta", "bg-brand-50 text-brand-800 border-brand-200"],
  fechada: ["Fechada", "bg-neutro-100 text-neutro-700 border-neutro-200"],
  futura: ["A vencer (parcelas)", "bg-amber-50 text-amber-800 border-amber-200"],
};

export function ExtratoCartao({ cartao }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource(`/fin/cartoes/${cartao.id}/extrato`);
  const { data: categorias } = useCategorias();
  const [f, setF] = useState({ fatura: TODAS, inicio: "", fim: "" });
  const [importar, setImportar] = useState(false);
  const [historico, setHistorico] = useState(false);
  const [manual, setManual] = useState(false);
  const [anexosDe, setAnexosDe] = useState(null);
  const [notasDe, setNotasDe] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [marcadas, setMarcadas] = useState(() => new Set());
  const [excluirLinhas, setExcluirLinhas] = useState(null);
  const [abertos, setAbertos] = useState(null); // null = padrão

  const todos = data?.itens || [];
  const atual = faturaDaData(cartao, hojeISO());
  const itens = useMemo(() => todos.filter((i) => (f.fatura === TODAS || i.fatura === f.fatura) && (!f.inicio || i.data >= f.inicio) && (!f.fim || i.data <= f.fim)), [todos, f]);
  const params = useMemo(() => ({ ...(f.fatura !== TODAS ? { fatura: f.fatura } : {}), ...(f.inicio ? { inicio: f.inicio } : {}), ...(f.fim ? { fim: f.fim } : {}) }), [f]);

  // por mês da fatura (todas as linhas, para o gráfico)
  const meses = useMemo(() => {
    const g = {};
    for (const i of todos) (g[i.fatura || "sem"] ||= []).push(i);
    return Object.keys(g).filter((k) => k !== "sem").sort().map((mes) => {
      const r = resumir(g[mes]);
      return { mes, valor: Math.max(0, r.total), futuro: mes > atual, detalhe: [["Compras", r.compras], ...(r.creditos ? [["Estornos/créditos", -r.creditos]] : [])], r };
    });
  }, [todos, atual]);
  const grupos = useMemo(() => {
    const g = {};
    for (const i of itens) (g[i.fatura || "sem"] ||= []).push(i);
    return Object.keys(g).sort().map((mes) => ({ mes, linhas: g[mes], r: resumir(g[mes]), status: mes === atual ? "aberta" : mes < atual ? "fechada" : "futura" }));
  }, [itens, atual]);
  const abertosEfetivos = useMemo(() => {
    if (abertos) return abertos;
    if (f.fatura !== TODAS) return new Set([f.fatura]);
    const naoFuturos = grupos.filter((g) => g.status !== "futura").map((g) => g.mes);
    return new Set(naoFuturos.slice(-2));
  }, [abertos, grupos, f.fatura]);
  const alternarMes = (mes) => setAbertos(() => { const n = new Set(abertosEfetivos); n.has(mes) ? n.delete(mes) : n.add(mes); return n; });

  const resumoFiltro = resumir(itens);
  const mesAtual = meses.find((x) => x.mes === atual);
  const proxima = meses.find((x) => x.mes === somarMes(atual, 1));
  const fechados = meses.filter((x) => x.mes < atual).slice(-6);
  const media = fechados.length ? fechados.reduce((s, x) => s + x.valor, 0) / fechados.length : 0;
  const porCategoria = useMemo(() => {
    const g = {};
    for (const i of itens) if (!i.pagamento) g[i.categoria_nome || "Sem categoria"] = (g[i.categoria_nome || "Sem categoria"] || 0) - i.valor;
    const lista = Object.entries(g).map(([nome, valor]) => ({ nome, valor: Math.round(valor * 100) / 100 })).filter((x) => Math.abs(x.valor) >= 0.01).sort((a, b) => b.valor - a.valor);
    if (lista.length <= 7) return lista;
    const resto = lista.slice(6);
    return [...lista.slice(0, 6), { nome: `Outras (${resto.length})`, valor: Math.round(resto.reduce((s, x) => s + x.valor, 0) * 100) / 100 }];
  }, [itens]);

  const marcar = (id) => setMarcadas((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const marcarGrupo = (linhas) => setMarcadas((s) => {
    const n = new Set(s);
    const todasG = linhas.every((l) => n.has(l.id));
    for (const l of linhas) todasG ? n.delete(l.id) : n.add(l.id);
    return n;
  });
  const excluirAgora = async (todasParcelas = false) => {
    try {
      let n = 0;
      for (const l of excluirLinhas) n += (await api("delete", `/fin/cartoes/extrato/${l.id}`, null, todasParcelas ? { compra: 1 } : undefined)).excluidos || 0;
      toast.success(`${n} linha(s) excluída(s)`);
      setMarcadas(new Set()); setExcluirLinhas(null); reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const mudarCategoria = async (l, v) => {
    try {
      if (v === PAG) await api("put", `/fin/cartoes/extrato/${l.id}`, { pagamento: true });
      else await api("put", `/fin/cartoes/extrato/${l.id}`, { categoria_id: v === SEM ? null : v, ...(l.pagamento ? { pagamento: false } : {}) });
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const exportar = async (tipo) => {
    setExportando(true);
    try {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch(`/api/fin/cartoes/${cartao.id}/extrato/exportar.${tipo}${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || "Falha ao gerar o arquivo");
      const blob = await res.blob();
      const nome = decodeURIComponent((res.headers.get("content-disposition") || "").match(/filename\*=UTF-8''([^;]+)/)?.[1] || `extrato-cartao.${tipo}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setExportando(false);
    }
  };
  const opcoes = useMemo(() => [[SEM, "Sem categoria"], [PAG, "Pagamento da fatura (não é despesa)"], ...(categorias || []).map((c) => [c.id, c.nome])], [categorias]);
  const selecionarMes = (mes) => { setF({ ...f, fatura: mes || TODAS }); setAbertos(null); };
  const filtrando = f.fatura !== TODAS || f.inicio || f.fim;

  return (
    <div className="space-y-5" data-testid="extrato-cartao">
      {/* ações */}
      <div className="flex flex-wrap items-center gap-2">
        {podeEditar && <Button onClick={() => setImportar(true)} data-testid="extrato-cartao-importar"><Upload className="h-4 w-4 mr-1.5" />Importar extrato (OFX/CSV)</Button>}
        {podeEditar && <Button variant="outline" onClick={() => setManual(true)} data-testid="extrato-cartao-manual"><Plus className="h-4 w-4 mr-1.5" />Novo lançamento manual</Button>}
        <Button variant="outline" onClick={() => setHistorico(true)} title={podeEditar ? "Excluir ou mover uma importação inteira" : "Ver as importações deste cartão"} data-testid="extrato-cartao-importacoes"><History className="h-4 w-4 mr-1.5" />Importações</Button>
        <Button variant="outline" className="ml-auto" onClick={() => exportar("zip")} disabled={exportando || !itens.length} data-testid="extrato-cartao-exportar" title="Excel + XMLs das notas + comprovantes, do que está filtrado na tela">
          {exportando ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <FileSpreadsheet className="h-4 w-4 mr-1.5 text-brand-700" />}Exportar para contabilidade
        </Button>
      </div>

      {/* indicadores */}
      {data && todos.length > 0 && (
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          <Kpi destaque titulo={`Fatura atual · ${mesBR(atual)}`} valor={brl(mesAtual?.valor || 0)} sub={`vence ${dataBR(vencimentoDe(cartao, atual))} · fecha dia ${cartao.dia_fechamento}`} />
          <Kpi titulo={`Próxima fatura · ${mesBR(somarMes(atual, 1))}`} valor={brl(proxima?.valor || 0)} sub={proxima ? `${proxima.r.n} lançamento(s) já previstos` : "nada previsto ainda"} />
          <Kpi titulo="Média mensal" valor={brl(media)} sub={fechados.length ? `últimas ${fechados.length} fatura(s) fechada(s)` : "sem faturas fechadas"} />
          <Kpi titulo="Pendências" valor={resumoFiltro.semCat ? `${resumoFiltro.semCat} sem categoria` : "Tudo classificado"} cor={resumoFiltro.semCat ? "text-amber-700" : "text-green-700"}
            sub={`${resumoFiltro.semComp} compra(s) sem comprovante/nota${filtrando ? " · no filtro" : ""}`} />
        </div>
      )}

      {/* gráficos */}
      {data && todos.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card className="shadow-none p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <div>
                <h3 className="text-sm font-semibold text-neutro-900">Gastos por fatura</h3>
                <p className="text-xs text-neutro-500">Compras − estornos, pelo mês de vencimento. Clique numa barra para ver só aquele mês.</p>
              </div>
              <Legenda itens={[["Fechadas e atual", COR.saidas], ["A vencer (parcelas futuras)", `${COR.saidas}66`]]} />
            </div>
            <BarrasMensais meses={meses} selecionado={f.fatura !== TODAS ? f.fatura : null} onSelecionar={selecionarMes} testid="cartao-grafico-meses" rotuloSerie="Total da fatura" />
          </Card>
          <Card className="shadow-none p-4">
            <h3 className="text-sm font-semibold text-neutro-900">Onde o cartão foi usado</h3>
            <p className="text-xs text-neutro-500 mb-3">{f.fatura !== TODAS ? `Fatura ${mesBR(f.fatura)}` : filtrando ? "Período filtrado" : "Todas as faturas"} · por categoria</p>
            <BarrasHorizontais itens={porCategoria} cor={COR.saidas} vazio="Sem compras no filtro." testid="cartao-grafico-categorias" />
          </Card>
        </div>
      )}

      {/* filtros */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5 w-48">
          <Label className="text-xs text-neutro-600">Fatura</Label>
          <Select value={f.fatura} onValueChange={(v) => selecionarMes(v === TODAS ? null : v)}>
            <SelectTrigger className="bg-white" data-testid="extrato-cartao-fatura"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todas as faturas</SelectItem>
              {meses.map((x) => <SelectItem key={x.mes} value={x.mes}>Fatura {mesBR(x.mes)}{x.mes === atual ? " (atual)" : ""}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 w-40"><Label className="text-xs text-neutro-600">Compras de</Label><DateField value={f.inicio} onChange={(v) => setF({ ...f, inicio: v })} testid="extrato-cartao-inicio" /></div>
        <div className="space-y-1.5 w-40"><Label className="text-xs text-neutro-600">até</Label><DateField value={f.fim} onChange={(v) => setF({ ...f, fim: v })} testid="extrato-cartao-fim" /></div>
        {filtrando && <Button variant="ghost" size="sm" onClick={() => { setF({ fatura: TODAS, inicio: "", fim: "" }); setAbertos(null); }}>Limpar filtros</Button>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {podeEditar && marcadas.size > 0 && <Button variant="outline" size="sm" className="text-red-700 border-red-200" onClick={() => setExcluirLinhas(todos.filter((i) => marcadas.has(i.id)))} data-testid="extrato-cartao-excluir-marcadas"><Trash2 className="h-4 w-4 mr-1.5" />Excluir selecionadas ({marcadas.size})</Button>}
          {grupos.length > 1 && (
            <Button variant="ghost" size="sm" onClick={() => setAbertos(abertosEfetivos.size === grupos.length ? new Set() : new Set(grupos.map((g) => g.mes)))}>
              {abertosEfetivos.size === grupos.length ? "Recolher todos os meses" : "Abrir todos os meses"}
            </Button>
          )}
        </div>
      </div>

      {/* lista por mês */}
      {data && itens.length === 0 && (
        <Card className="shadow-none p-10 text-center text-sm text-neutro-500">
          Nenhum lançamento {filtrando ? "neste filtro" : "neste cartão ainda"}.{podeEditar && <> Use <b>Importar extrato (OFX/CSV)</b> ou <b>Novo lançamento manual</b>.</>}
        </Card>
      )}
      <div className="space-y-3">
        {grupos.map((g) => {
          const aberto = abertosEfetivos.has(g.mes);
          const [rotSt, corSt] = STATUS[g.status];
          const todasG = g.linhas.every((l) => marcadas.has(l.id));
          return (
            <Card key={g.mes} className="shadow-none overflow-hidden" data-testid={`cartao-mes-${g.mes}`}>
              <button type="button" onClick={() => alternarMes(g.mes)} className={`w-full flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-neutro-50 ${aberto ? "border-b bg-neutro-50/70" : ""}`}>
                <ChevronRight className={`h-4 w-4 text-neutro-400 transition-transform ${aberto ? "rotate-90" : ""}`} />
                <span className="text-[15px] font-semibold text-neutro-900 capitalize">Fatura {nomeMesLongo(g.mes)}</span>
                <Badge variant="outline" className={`px-2 py-0 text-[11px] ${corSt}`}>{rotSt}</Badge>
                <span className="text-xs text-neutro-500">vence {dataBR(vencimentoDe(cartao, g.mes))}</span>
                <span className="ml-auto flex items-center gap-4 text-xs text-neutro-500">
                  <span>{g.r.n} lançamento(s)</span>
                  {g.r.semCat > 0 && <span className="text-amber-700">{g.r.semCat} sem categoria</span>}
                  {g.r.creditos > 0 && <span className="text-green-700 tnum">estornos {brl(g.r.creditos)}</span>}
                  <span className="text-base font-semibold text-neutro-900 tnum">{brl(g.r.total)}</span>
                </span>
              </button>
              {aberto && (
                <div className="overflow-x-auto">
                  <Table className="table-fixed min-w-[820px]">
                    <TableHeader><TableRow className="[&>th]:h-9 [&>th]:text-[11px] [&>th]:font-semibold [&>th]:uppercase [&>th]:tracking-wide [&>th]:text-neutro-500">
                      {podeEditar && <TableHead className="w-[40px] px-3"><input type="checkbox" className="h-4 w-4 accent-brand-700 align-middle" checked={todasG} onChange={() => marcarGrupo(g.linhas)} title="Selecionar todas deste mês" /></TableHead>}
                      <TableHead className="w-[92px]">Data</TableHead><TableHead>Descrição</TableHead><TableHead className="w-[112px] text-right">Valor</TableHead>
                      <TableHead className="w-[30%]">Categoria</TableHead><TableHead className="w-[124px]" />
                    </TableRow></TableHeader>
                    <TableBody>
                      {g.linhas.map((l) => (
                        <Linha key={l.id} l={l} opcoes={opcoes} marcada={marcadas.has(l.id)} onMarcar={() => marcar(l.id)} onCategoria={(v) => mudarCategoria(l, v)}
                          onAnexos={() => setAnexosDe(l)} onNotas={() => setNotasDe(l)} onExcluir={() => setExcluirLinhas([l])} />
                      ))}
                    </TableBody>
                  </Table>
                  <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t bg-neutro-50/60 px-4 py-2 text-xs text-neutro-600">
                    <span>Compras <b className="tnum text-neutro-900">{brl(g.r.compras)}</b></span>
                    {g.r.creditos > 0 && <span>Estornos/créditos <b className="tnum text-green-700">{brl(g.r.creditos)}</b></span>}
                    {g.r.pagamentos > 0 && <span>Pagamentos no extrato <b className="tnum">{brl(g.r.pagamentos)}</b></span>}
                    <span>Total da fatura <b className="tnum text-neutro-900">{brl(g.r.total)}</b></span>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {excluirLinhas && (
        <AlertDialog open onOpenChange={() => setExcluirLinhas(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir {excluirLinhas.length === 1 ? "esta linha" : `${excluirLinhas.length} linhas`} do cartão?</AlertDialogTitle>
              <AlertDialogDescription>{excluirLinhas.length === 1 ? `${dataBR(excluirLinhas[0].data)} · ${excluirLinhas[0].descricao} · ${brl(excluirLinhas[0].valor)}. ` : ""}Os comprovantes anexados e as notas ligadas também saem. Não dá para desfazer (mas você pode importar o arquivo de novo).</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              {excluirLinhas.length === 1 && excluirLinhas[0].compra_id && (
                <AlertDialogAction onClick={() => excluirAgora(true)} className="bg-red-700 hover:bg-red-800" data-testid="cartao-excluir-todas-parcelas">Excluir todas as parcelas</AlertDialogAction>
              )}
              <AlertDialogAction onClick={() => excluirAgora(false)} className="bg-red-600 hover:bg-red-700" data-testid="cartao-excluir-confirmar">{excluirLinhas.length === 1 && excluirLinhas[0].compra_id ? "Só esta parcela" : "Sim, excluir"}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {manual && <ManualDialog cartao={cartao} categorias={categorias} onClose={() => setManual(false)} onDone={() => { setManual(false); reload(); }} />}
      {importar && <ImportarCartaoDialog cartao={cartao} onClose={() => setImportar(false)} onDone={() => { setImportar(false); reload(); }} />}
      {historico && <ImportacoesDialog cartaoId={cartao.id} onClose={() => setHistorico(false)} onChange={reload} />}
      {anexosDe && <AnexosDialog l={anexosDe} onClose={() => setAnexosDe(null)} onChange={reload} />}
      {notasDe && <NotasDialog l={notasDe} onClose={() => setNotasDe(null)} onDone={() => { setNotasDe(null); reload(); }} />}
    </div>
  );
}
