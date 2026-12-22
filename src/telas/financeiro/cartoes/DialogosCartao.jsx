import { useState } from "react";
import { criarCategoria } from "@/lib/categorias";
import { Trash2, Search, Loader2, Check, ArrowRightLeft, Receipt, History } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { AnexosPainel } from "@/components/AnexosPainel";
import { Estado } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { mesBR, paraNumero } from "@/telas/financeiro/cartoes/util";
import { faturaDaData } from "@/telas/financeiro/cartoes/ImportarCartao";

const SEM = "__sem";

export function AnexosDialog({ l, onClose, onChange }) {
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

export function NotasDialog({ l, onClose, onDone }) {
  const api = useApi();
  const [busca, setBusca] = useState("");
  const [termo, setTermo] = useState("");
  const { data, error, reload } = useResource(`/fin/cartoes/lanc/${l.id}/fiscais`, termo ? { busca: termo } : undefined);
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
          <Button type="submit" variant="outline" aria-label="Buscar"><Search className="h-4 w-4" /></Button>
        </form>
        <Estado data={data} error={error} reload={reload} carregando={<SkeletonLinhas n={4} colunas={3} />}
          vazio={data?.length === 0 && { icone: Receipt, titulo: "Nenhuma nota encontrada", texto: termo ? "Tente outro termo." : "Nada perto da data desta compra. Busque pelo nome do fornecedor." }}>
          {(lista) => (
            <div className="rounded-md border divide-y max-h-[50vh] overflow-y-auto">
              {lista.map((d) => (
                <label key={d.id} className={`flex items-center gap-3 px-3 py-2 text-sm cursor-pointer transition-colors hover:bg-neutro-50 ${sel.has(d.id) ? "bg-brand-50" : ""}`}>
                  <input type="checkbox" checked={sel.has(d.id)} onChange={() => alternar(d.id)} className="h-4 w-4 accent-brand-700" />
                  <span className="min-w-0 flex-1">
                    <span className="font-medium">{d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero}</span> · {d.emitente_nome}
                    <span className="block text-xs text-neutro-500">Emitida em {dataBR(d.data_emissao)}</span>
                  </span>
                  <span className="tnum text-right">{brl(d.valor)}{d.valor_confere && <span className="block text-[11px] text-green-700">valor igual</span>}</span>
                </label>
              ))}
            </div>
          )}
        </Estado>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando} data-testid="cartao-notas-salvar"><Check className="h-4 w-4 mr-1" />Salvar ({sel.size})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ListaImportacoes({ lista, podeEditar, outros, onMover, onApagar }) {
  const pag = usePaginacao(lista, { chave: "fin.cartao.importacoes", padrao: 10 });
  return (
    <div className="space-y-2">
      <div className="max-h-[55vh] overflow-y-auto rounded-md border divide-y text-sm">
        {pag.visiveis.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1"><span className="font-medium truncate block" title={i.arquivo}>{i.arquivo || "(sem nome)"}</span>
              <span className="text-xs text-neutro-500">{dataBR(i.criado_em)} · {i.qtd} linha(s) · {dataBR(i.inicio)} a {dataBR(i.fim)}{i.fatura ? ` · fatura ${mesBR(i.fatura)}` : ""} · {String(i.formato).toUpperCase()}</span></span>
            {podeEditar && outros.length > 0 && <Button size="sm" variant="outline" onClick={() => onMover({ imp: i, destino: outros[0].id })} data-testid={`cartao-mover-${i.id}`}><ArrowRightLeft className="h-4 w-4 mr-1" />Mover</Button>}
            {podeEditar && <Button size="sm" variant="outline" className="text-red-700" onClick={() => onApagar(i)} data-testid={`cartao-desfazer-${i.id}`}><Trash2 className="h-4 w-4 mr-1" />Excluir</Button>}
          </div>
        ))}
      </div>
      <Paginacao pag={pag} rotulo="importações" testid="cartao-importacoes-paginacao" />
    </div>
  );
}

export function ImportacoesDialog({ cartaoId, onClose, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource(`/fin/cartoes/${cartaoId}/extrato/importacoes`);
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
        <Estado data={data} error={error} reload={reload} carregando={<SkeletonLinhas n={3} colunas={3} />}
          vazio={data?.length === 0 && { icone: History, titulo: "Nenhuma importação ainda", compacto: true }}>
          {(lista) => <ListaImportacoes lista={lista} podeEditar={podeEditar} outros={outros} onMover={setMover} onApagar={setApagar} />}
        </Estado>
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

export function ManualDialog({ cartao, categorias, onClose, onDone }) {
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
