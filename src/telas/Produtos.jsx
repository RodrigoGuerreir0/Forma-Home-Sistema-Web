import { useState } from "react";
import { Plus, Pencil, Trash2, Copy, Search, ChevronDown, ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { SelectBusca } from "@/components/ui/select-busca";
import EstoqueVendas from "@/telas/produtos/EstoqueVendas";
import { X } from "lucide-react";
import { temConsumo, nomeConsumo, nomeCompra, FATOR, MENOR, compativeis } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";
const brl4min = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4, maximumFractionDigits: 6 });
const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};

// unidades de uso aceitas e quanto cada uma vale na unidade do cadastro do insumo
function unidadesDe(ins) {
  if (temConsumo(ins)) return { [nomeConsumo(ins)]: 1, [nomeCompra(ins)]: ins.embalagem_qtd };
  return Object.fromEntries((FATOR[ins.unidade] ? compativeis(ins.unidade) : [ins.unidade]).map((u) => [u, (FATOR[u] || 1) / (FATOR[ins.unidade] || 1)]));
}
const menorDe = (ins) => (temConsumo(ins) ? nomeConsumo(ins) : MENOR[ins.unidade] || ins.unidade);

function calcLinha(linha, insumos) {
  const ins = insumos.find((i) => i.id === linha.insumo_id);
  if (!ins) return { ins: null };
  const fatores = unidadesDe(ins);
  const uso = linha.unidade_uso || menorDe(ins);
  if (!(uso in fatores)) return { ins, uso, erro: `Unidade ${uso} incompatível com a do cadastro (${nomeConsumo(ins)})` };
  const custoUso = ins.custo_medio * fatores[uso];
  const qtdUso = paraNumero(linha.quantidade);
  return { ins, uso, custoUso, qtdUso, qtdBase: qtdUso * fatores[uso], custo: qtdUso * custoUso, semCusto: !(ins.custo_medio > 0) };
}

function FichaLinha({ linha, idx, insumos, onChange, onRemove }) {
  const c = calcLinha(linha, insumos);
  const opcoes = c.ins ? Object.keys(unidadesDe(c.ins)) : [];
  let info = "—";
  if (c.erro) info = <span className="text-red-700" data-testid={`ficha-aviso-${idx}`}>{c.erro}</span>;
  else if (c.semCusto) info = <span className="text-amber-700" data-testid={`ficha-aviso-${idx}`}>Insumo sem custo cadastrado</span>;
  else if (c.ins) info = `${brl4min.format(c.custoUso)}/${c.uso} → ${brl(c.custo)}`;
  const opcoesInsumo = insumos
    .filter((i) => (i.grupo || "producao") === "producao" || i.id === linha.insumo_id)
    .map((i) => [i.id, `${i.nome} (${nomeConsumo(i)})`]);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_88px_84px_36px] md:grid-cols-[minmax(0,1fr)_96px_92px_170px_36px] gap-x-2 gap-y-1 items-center rounded-md md:rounded-none border md:border-0 p-2 md:p-0" data-testid={`ficha-linha-${idx}`}>
      <div className="min-w-0">
        <SelectBusca value={linha.insumo_id} placeholder="Escolha o insumo" testid={`ficha-insumo-select-${idx}`} opcoes={opcoesInsumo}
          onChange={(v) => { const ni = insumos.find((i) => i.id === v); onChange({ ...linha, insumo_id: v, unidade_uso: ni ? menorDe(ni) : "" }); }} />
      </div>
      <Input inputMode="decimal" value={linha.quantidade} placeholder="Qtd" className="tnum" onChange={(e) => onChange({ ...linha, quantidade: e.target.value })} data-testid={`ficha-qtd-input-${idx}`} />
      <div className="min-w-0">
        {opcoes.length > 1 ? (
          <Select value={c.uso} onValueChange={(v) => onChange({ ...linha, unidade_uso: v })}>
            <SelectTrigger className="px-2" data-testid={`ficha-unidade-select-${idx}`}><SelectValue /></SelectTrigger>
            <SelectContent>{opcoes.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span className="text-sm text-neutro-600 px-1" data-testid={`ficha-unidade-${idx}`}>{c.uso || ""}</span>}
      </div>
      <span className="order-last md:order-none col-span-4 md:col-span-1 text-left md:text-right text-xs tnum text-neutro-600 leading-tight" data-testid={`ficha-custo-${idx}`}>{info}</span>
      <Button variant="ghost" size="icon" className="text-neutro-400 hover:text-red-600" onClick={onRemove} title="Remover insumo" data-testid={`ficha-remover-${idx}`}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

function linhaInicial(f, insumos) {
  const ins = insumos.find((i) => i.id === f.insumo_id);
  if (!ins) return { insumo_id: f.insumo_id, quantidade: String(f.quantidade).replace(".", ","), unidade_uso: "" };
  const uso = menorDe(ins);
  const q = Number((f.quantidade / unidadesDe(ins)[uso]).toPrecision(12));
  return { insumo_id: f.insumo_id, quantidade: String(q).replace(".", ","), unidade_uso: uso };
}

const lerValor = paraNumero;

function ProdutoDialog({ produto, insumos, corteGlobal, skus, produtos, onClose, onSaved }) {
  const api = useApi();
  const novo = !produto?.id;
  const [nome, setNome] = useState(produto?.nome || "");
  const [sku, setSku] = useState(produto?.sku || "");
  const [ficha, setFicha] = useState((produto?.ficha || []).map((f) => linhaInicial(f, insumos)));
  const [mao, setMao] = useState(produto?.mao_de_obra ? String(produto.mao_de_obra).replace(".", ",") : "");
  const [saving, setSaving] = useState(false);
  const [corteTxt, setCorteTxt] = useState(String(corteGlobal).replace(".", ","));
  const skusIniciais = (skus || []).filter((x) => produto?.id && x.produto_id === produto.id).map((x) => x.codigo);
  const [codigos, setCodigos] = useState([...new Set([...skusIniciais, ...(produto?._vincular ? [produto._vincular] : [])])]);
  const [novoCodigo, setNovoCodigo] = useState("");
  const maoNum = lerValor(mao);
  const corteNum = lerValor(corteTxt);
  const calcs = ficha.map((l) => calcLinha(l, insumos));
  const custoInsumos = calcs.reduce((s, c) => s + (c.custo || 0), 0);
  const usaIsopor = calcs.some((c) => c.ins?.corte_isopor);
  const custoCorte = calcs.reduce((s, c) => s + (c.ins?.corte_isopor && c.qtdBase ? (c.qtdBase * corteNum) / c.ins.embalagem_qtd : 0), 0);
  const cmv = custoInsumos + maoNum + custoCorte;
  const salvar = async () => {
    const linhas = ficha.map((l, i) => ({ l, c: calcs[i] })).filter((x) => x.l.insumo_id);
    if (linhas.some((x) => x.c.erro)) return toast.error("Corrija a unidade incompatível na ficha técnica");
    if (linhas.some((x) => !(x.c.qtdBase > 0))) return toast.error("Informe quantidades maiores que zero na ficha técnica");
    if (maoNum < 0) return toast.error("A mão de obra não pode ser negativa");
    setSaving(true);
    try {
      if (usaIsopor && corteNum !== corteGlobal) await api("put", "/config/corte-isopor", { valor: corteNum });
      const body = { nome, sku, mao_de_obra: maoNum, ficha: linhas.map((x) => ({ insumo_id: x.l.insumo_id, quantidade: x.c.qtdBase })) };
      const salvo = await api(novo ? "post" : "put", novo ? "/produtos" : `/produtos/${produto.id}`, body);
      const pid = salvo?.id || produto.id;
      for (const c of codigos.filter((c) => !skusIniciais.includes(c))) await api("put", `/estoque-vendas/skus/${encodeURIComponent(c)}`, { produto_id: pid });
      for (const c of skusIniciais.filter((c) => !codigos.includes(c))) await api("put", `/estoque-vendas/skus/${encodeURIComponent(c)}`, { produto_id: null });
      toast.success(novo ? "Produto cadastrado" : "Produto atualizado");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-4xl p-0 gap-0 flex flex-col overflow-hidden" data-testid="produto-dialog">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0"><DialogTitle>{novo ? "Novo produto" : "Editar produto"}</DialogTitle></DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2 space-y-1.5"><Label className="text-xs text-neutro-600">Nome</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} data-testid="produto-nome-input" /></div>
          <div className="space-y-1.5"><Label className="text-xs text-neutro-600">SKU</Label><Input value={sku} onChange={(e) => setSku(e.target.value)} data-testid="produto-sku-input" /></div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-neutro-600">Códigos (SKU) nas notas de venda — cada venda desses códigos dá baixa nesta ficha técnica</Label>
          <div className="flex flex-wrap items-center gap-1.5">
            {codigos.map((c) => (
              <span key={c} className="inline-flex items-center gap-1 rounded border bg-neutro-50 px-2 py-0.5 font-mono text-xs">
                {c}<button onClick={() => setCodigos(codigos.filter((x) => x !== c))} className="text-neutro-400 hover:text-red-600" title="Remover"><X className="h-3 w-3" /></button>
              </span>
            ))}
            <div className="w-72">
              <SelectBusca value={novoCodigo} placeholder="+ Ligar um SKU" testid="produto-add-sku"
                onChange={(v) => { if (v && !codigos.includes(v)) setCodigos([...codigos, v]); setNovoCodigo(""); }}
                opcoes={(skus || []).filter((x) => !codigos.includes(x.codigo) && (!x.produto_id || x.produto_id === produto?.id)).map((x) => [x.codigo, `${x.codigo} — ${x.descricao || ""}`])} />
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-sm font-medium">Ficha técnica (por 1 unidade)</Label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-64">
                <SelectBusca value="" placeholder="Copiar ficha de outro produto" testid="ficha-copiar-de"
                  opcoes={(produtos || []).filter((x) => x.id !== produto?.id && x.ficha.length).map((x) => [x.id, `${x.nome} (${x.ficha.length} insumos)`])}
                  onChange={(v) => {
                    const o = (produtos || []).find((x) => x.id === v);
                    if (!o) return;
                    setFicha(o.ficha.map((f) => linhaInicial(f, insumos)));
                    setMao(o.mao_de_obra ? String(o.mao_de_obra).replace(".", ",") : "");
                    toast.success(`Ficha de "${o.nome}" copiada. Ajuste o que for diferente e clique em Salvar.`);
                  }} />
              </div>
            <Button variant="outline" size="sm" onClick={() => setFicha([...ficha, { insumo_id: "", quantidade: "", unidade_uso: "" }])} data-testid="ficha-adicionar-btn"><Plus className="h-4 w-4 mr-1" />Adicionar insumo</Button>
            </div>
          </div>
          {ficha.length === 0 && <p className="text-sm text-neutro-500">Nenhum insumo na ficha técnica.</p>}
          {ficha.length > 0 && (
            <div className="hidden md:grid grid-cols-[minmax(0,1fr)_96px_92px_170px_36px] gap-x-2 text-xs text-neutro-500 px-0.5">
              <span>Insumo</span><span>Quantidade</span><span>Unidade</span><span className="text-right">Custo</span><span />
            </div>
          )}
          {ficha.map((l, idx) => (
            <FichaLinha key={idx} idx={idx} linha={l} insumos={insumos}
              onChange={(nl) => setFicha(ficha.map((x, i) => (i === idx ? nl : x)))}
              onRemove={() => setFicha(ficha.filter((_, i) => i !== idx))} />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-3 items-end">
          <div className="space-y-1.5">
            <Label className="text-xs text-neutro-600">Mão de obra de montagem (R$ por unidade)</Label>
            <Input inputMode="decimal" value={mao} onChange={(e) => setMao(e.target.value)} placeholder="0,00" data-testid="produto-mao-de-obra-input" />
          </div>
          <p className="sm:col-span-2 text-xs text-neutro-500">Entra no CMV de cada unidade vendida. Os pagamentos ao montador são classificados no Financeiro com a categoria "Mão de obra – montagem".</p>
        </div>
        {usaIsopor && (
          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Corte do isopor (R$ por placa cortada)</Label>
              <Input inputMode="decimal" value={corteTxt} onChange={(e) => setCorteTxt(e.target.value)} placeholder="10,00" data-testid="produto-corte-isopor-input" />
            </div>
            <p className="sm:col-span-2 text-xs text-neutro-500">Valor único para todos os produtos com isopor: alterar aqui atualiza todos. Por unidade = bolinhas × (valor ÷ bolinhas por placa).</p>
          </div>
        )}
        <div className="rounded-md bg-brand-50 px-4 py-3 space-y-1">
          <div className="flex justify-between text-xs text-brand-800"><span>Insumos (ficha técnica)</span><span className="tnum">{brl(custoInsumos)}</span></div>
          <div className="flex justify-between text-xs text-brand-800"><span>Mão de obra</span><span className="tnum">{brl(maoNum)}</span></div>
          {usaIsopor && <div className="flex justify-between text-xs text-brand-800"><span>Corte do isopor</span><span className="tnum" data-testid="produto-corte-preview">{brl(custoCorte)}</span></div>}
          <div className="flex justify-between items-center pt-1 border-t border-brand-200">
            <span className="text-sm text-brand-900">CMV unitário calculado</span>
            <span className="font-semibold tnum text-brand-900" data-testid="produto-cmv-preview">{brl(cmv)}</span>
          </div>
        </div>
        </div>
        <DialogFooter className="px-6 py-4 border-t shrink-0 gap-2">
          <Button variant="outline" onClick={onClose} data-testid="produto-cancelar-btn">Cancelar</Button>
          <Button onClick={salvar} disabled={saving || !nome.trim()} data-testid="produto-salvar-btn">Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const pct = (v, t) => (t > 0 ? `${Math.max(2, (v / t) * 100)}%` : "0%");

/** Barra com a composição do CMV: insumos, mão de obra e corte do isopor. */
function BarraCusto({ p }) {
  const total = p.cmv_unitario;
  if (!total) return null;
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-neutro-100" title={`Insumos ${brl(p.custo_insumos)} · Mão de obra ${brl(p.mao_de_obra)} · Corte ${brl(p.corte_isopor)}`}>
      <div className="bg-brand-600" style={{ width: pct(p.custo_insumos, total) }} />
      {p.mao_de_obra > 0 && <div className="bg-argila-400 border-l-2 border-card" style={{ width: pct(p.mao_de_obra, total) }} />}
      {p.corte_isopor > 0 && <div className="bg-green-500 border-l-2 border-card" style={{ width: pct(p.corte_isopor, total) }} />}
    </div>
  );
}

function ReplicarDialog({ origem, produtos, onClose, onSaved }) {
  const api = useApi();
  const [sel, setSel] = useState([]);
  const [busca, setBusca] = useState("");
  const [comMao, setComMao] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const outros = produtos.filter((p) => p.id !== origem.id);
  const simples = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const visiveis = outros.filter((p) => simples(busca).split(/\s+/).filter(Boolean).every((w) => simples(`${p.nome} ${p.sku}`).includes(w)));
  const comFicha = sel.filter((id) => outros.find((p) => p.id === id)?.ficha.length).length;
  const alterna = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await api("post", `/produtos/${origem.id}/replicar`, { destinos: sel, mao_de_obra: comMao });
      toast.success(`Ficha técnica copiada para ${r.produtos} produto(s)`);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <DialogTitle>Replicar ficha técnica</DialogTitle>
          <p className="text-sm text-neutro-500">Copia os {origem.ficha.length} insumos de <b className="text-neutro-700">{origem.nome}</b> (CMV {brl(origem.cmv_unitario)}) para os produtos marcados.</p>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar produto ou SKU" className="pl-8" />
            </div>
            <Button variant="outline" size="sm" onClick={() => setSel([...new Set([...sel, ...visiveis.map((p) => p.id)])])}>Marcar os da lista</Button>
            <Button variant="outline" size="sm" onClick={() => setSel([...new Set([...sel, ...outros.filter((p) => !p.ficha.length).map((p) => p.id)])])}>Marcar os sem ficha</Button>
            {sel.length > 0 && <Button variant="ghost" size="sm" onClick={() => setSel([])}>Limpar</Button>}
          </div>
          <div className="rounded-md border divide-y">
            {visiveis.map((p) => (
              <label key={p.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-neutro-50">
                <Checkbox checked={sel.includes(p.id)} onCheckedChange={() => alterna(p.id)} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm truncate" title={p.nome}>{p.nome}</span>
                  <span className="block text-xs text-neutro-500 font-mono">{p.sku || "—"}</span>
                </span>
                {p.ficha.length ? <span className="text-xs text-amber-700 whitespace-nowrap">tem ficha ({brl(p.cmv_unitario)})</span> : <span className="text-xs text-neutro-400 whitespace-nowrap">sem ficha</span>}
              </label>
            ))}
            {!visiveis.length && <p className="px-3 py-4 text-sm text-neutro-500">Nenhum produto encontrado.</p>}
          </div>
        </div>
        <div className="px-6 py-4 border-t shrink-0 space-y-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={comMao} onCheckedChange={(v) => setComMao(!!v)} />
            Copiar também a mão de obra ({brl(origem.mao_de_obra)})
          </label>
          {comFicha > 0 && <p className="text-xs text-amber-700">{comFicha} produto(s) marcado(s) já têm ficha técnica: ela será substituída.</p>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={salvar} disabled={!sel.length || salvando} data-testid="replicar-salvar">{salvando ? "Copiando..." : `Replicar para ${sel.length} produto(s)`}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function FichaDetalhe({ p }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px] py-1">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-neutro-500 border-b"><th className="text-left font-medium py-1.5">Insumo</th><th className="text-right font-medium py-1.5 w-28">Quantidade</th><th className="text-right font-medium py-1.5 w-28">Custo</th></tr>
        </thead>
        <tbody className="tnum">
          {p.ficha.map((f) => (
            <tr key={f.insumo_id} className="border-b last:border-0">
              <td className="py-1.5 pr-2 text-neutro-700">{f.insumo_nome}</td>
              <td className="py-1.5 text-right text-neutro-600 whitespace-nowrap">{String(Number(f.quantidade.toPrecision(6))).replace(".", ",")} {f.unidade_consumo || f.unidade}</td>
              <td className="py-1.5 text-right whitespace-nowrap">{brl(f.custo)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="rounded-md border bg-card p-3 space-y-1.5 text-sm h-fit">
        <div className="flex justify-between"><span className="flex items-center gap-2 text-neutro-600"><span className="h-2 w-2 rounded-sm bg-brand-600" />Insumos</span><span className="tnum">{brl(p.custo_insumos)}</span></div>
        <div className="flex justify-between"><span className="flex items-center gap-2 text-neutro-600"><span className="h-2 w-2 rounded-sm bg-argila-400" />Mão de obra</span><span className="tnum">{brl(p.mao_de_obra)}</span></div>
        {p.corte_isopor > 0 && <div className="flex justify-between"><span className="flex items-center gap-2 text-neutro-600"><span className="h-2 w-2 rounded-sm bg-green-500" />Corte do isopor</span><span className="tnum">{brl(p.corte_isopor)}</span></div>}
        <div className="flex justify-between border-t pt-1.5 font-semibold"><span>CMV unitário</span><span className="tnum">{brl(p.cmv_unitario)}</span></div>
      </div>
    </div>
  );
}

const FILTROS = [["todos", "Todos"], ["sem_ficha", "Sem ficha técnica"], ["sem_sku", "Sem SKU ligado"]];

export default function Produtos() {
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/produtos");
  const { data: insumos } = useResource("/insumos");
  const { data: corte, reload: reloadCorte } = useResource("/config/corte-isopor");
  const [edit, setEdit] = useState(null);
  const [replicar, setReplicar] = useState(null);
  const [aberto, setAberto] = useState(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [versao, setVersao] = useState(0);
  const { data: skus } = useResource("/estoque-vendas/skus", { v: versao });
  const skusDe = (pid) => (skus || []).filter((x) => x.produto_id === pid).map((x) => x.codigo);
  const simples = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const lista = (data || []).filter((p) => {
    if (filtro === "sem_ficha" && p.ficha.length) return false;
    if (filtro === "sem_sku" && skusDe(p.id).length) return false;
    const t = simples(`${p.nome} ${p.sku} ${skusDe(p.id).join(" ")}`);
    return simples(busca).split(/\s+/).filter(Boolean).every((w) => t.includes(w));
  });
  const total = data?.length || 0;
  const semFicha = (data || []).filter((p) => !p.ficha.length).length;
  const comFicha = (data || []).filter((p) => p.ficha.length);
  const cmvMedio = comFicha.length ? comFicha.reduce((a, p) => a + p.cmv_unitario, 0) / comFicha.length : 0;
  const recarregar = () => { reload(); reloadCorte(); setVersao((v) => v + 1); };

  return (
    <div>
      <PageHeader title="Produtos" subtitle="Produtos vendidos, ficha técnica de insumos e custo (CMV) de cada unidade">
        {podeEditar && <Button onClick={() => setEdit({})} disabled={!insumos} data-testid="novo-produto-btn"><Plus className="h-4 w-4 mr-1" />Novo produto</Button>}
      </PageHeader>

      <EstoqueVendas produtos={data} versao={versao} onMudou={() => setVersao((v) => v + 1)} onCriarProduto={podeEditar ? (x) => setEdit({ nome: x.descricao || x.codigo, sku: x.codigo, _vincular: x.codigo }) : undefined} />

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4 mb-5">
        {[
          ["Produtos", total, null],
          ["Com ficha técnica", comFicha.length, null],
          ["Sem ficha técnica", semFicha, semFicha ? "text-amber-700" : null],
          ["CMV médio por unidade", brl(cmvMedio), null],
        ].map(([t, v, cor]) => (
          <Card key={t} className="shadow-none px-4 py-3">
            <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{t}</div>
            <div className={`mt-1 text-xl font-semibold tnum ${cor || "text-neutro-900"}`}>{v}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex gap-1 rounded-md border bg-card p-1 w-fit">
          {FILTROS.map(([v, t]) => (
            <button key={v} onClick={() => setFiltro(v)} className={`px-3 py-1.5 text-sm rounded whitespace-nowrap ${filtro === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
          ))}
        </div>
        <div className="relative sm:w-80">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou SKU" className="pl-8" data-testid="busca-produtos" />
        </div>
      </div>

      <Card className="shadow-none overflow-hidden">
        <table className="w-full text-sm md:table-fixed" data-testid="produtos-table">
          <thead>
            <tr className="border-b bg-neutro-50 text-xs text-neutro-500 text-left">
              <th className="w-9" />
              <th className="font-medium px-3 py-2.5">Produto</th>
              <th className="font-medium px-3 py-2.5 hidden xl:table-cell w-[230px]">SKUs nas notas</th>
              <th className="font-medium px-3 py-2.5 w-[120px] hidden md:table-cell">Ficha técnica</th>
              <th className="font-medium px-3 py-2.5 w-[104px] sm:w-[170px] text-right">CMV unitário</th>
              <th className="w-[84px] sm:w-[92px]" />
            </tr>
          </thead>
          <tbody>
            {data && !lista.length && <tr><td colSpan={6} className="text-center py-10 text-neutro-500">Nenhum produto encontrado.</td></tr>}
            {lista.map((p) => {
              const cods = skusDe(p.id);
              const exp = aberto === p.id;
              return [
                <tr key={p.id} className={`border-b align-middle hover:bg-neutro-50/70 ${exp ? "bg-neutro-50/70" : ""}`} data-testid={`produto-row-${p.id}`}>
                  <td className="pl-3">
                    {p.ficha.length > 0 && (
                      <button onClick={() => setAberto(exp ? null : p.id)} className="text-neutro-400 hover:text-neutro-700" title={exp ? "Esconder ficha" : "Ver ficha técnica"}>
                        {exp ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    )}
                  </td>
                  <td className="px-3 py-3 min-w-0">
                    <div className="font-medium text-neutro-900 line-clamp-2" title={p.nome}>{p.nome}</div>
                    <div className="text-xs text-neutro-500 font-mono mt-0.5">{p.sku || "sem SKU interno"}</div>
                    <div className="xl:hidden mt-1 flex flex-wrap gap-1">{cods.map((c) => <span key={c} className="rounded bg-neutro-100 text-neutro-700 px-1.5 py-0.5 font-mono text-[11px]">{c}</span>)}</div>
                  </td>
                  <td className="px-3 py-3 hidden xl:table-cell">
                    {cods.length
                      ? <div className="flex flex-wrap gap-1">{cods.map((c) => <span key={c} className="rounded bg-neutro-100 text-neutro-700 px-1.5 py-0.5 font-mono text-[11px]">{c}</span>)}</div>
                      : <span className="text-xs text-amber-700">nenhum ligado</span>}
                  </td>
                  <td className="px-3 py-3 hidden md:table-cell">
                    {p.ficha.length
                      ? <button onClick={() => setAberto(exp ? null : p.id)} className="text-xs rounded-full bg-brand-50 text-brand-800 px-2 py-0.5 hover:bg-brand-100">{p.ficha.length} insumos</button>
                      : <span className="text-xs rounded-full bg-amber-50 text-amber-800 px-2 py-0.5">sem ficha</span>}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <div className={`font-semibold tnum ${p.cmv_unitario ? "text-neutro-900" : "text-neutro-400"}`} data-testid={`produto-cmv-${p.id}`}>{brl(p.cmv_unitario)}</div>
                    {p.cmv_unitario > 0 && <div className="mt-1.5 ml-auto w-20 sm:w-28"><BarraCusto p={p} /></div>}
                  </td>
                  <td className="pr-3 text-right whitespace-nowrap">
                    {/* quem só vê consulta a ficha expandindo a linha */}
                    {podeEditar && p.ficha.length > 0 && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500" title="Replicar esta ficha técnica para outros produtos" onClick={() => setReplicar(p)} data-testid={`replicar-produto-${p.id}`}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                    {podeEditar && <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500" title="Editar" onClick={() => setEdit(p)} data-testid={`editar-produto-${p.id}`}><Pencil className="h-4 w-4" /></Button>}
                  </td>
                </tr>,
                exp && (
                  <tr key={`${p.id}-ficha`} className="border-b bg-neutro-50/70">
                    <td />
                    <td colSpan={5} className="px-3 pb-4"><FichaDetalhe p={p} /></td>
                  </tr>
                ),
              ];
            })}
          </tbody>
        </table>
      </Card>
      {(data || []).some((p) => p.cmv_unitario > 0) && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutro-500 justify-end">
          {[["Insumos", "bg-brand-600"], ["Mão de obra", "bg-argila-400"], ["Corte do isopor", "bg-green-500"]].map(([t, c]) => (
            <span key={t} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-sm ${c}`} />{t}</span>
          ))}
        </div>
      )}

      {edit && insumos && corte && <ProdutoDialog produto={edit} insumos={insumos} corteGlobal={corte.valor} skus={skus} produtos={data} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); recarregar(); }} />}
      {replicar && data && <ReplicarDialog origem={replicar} produtos={data} onClose={() => setReplicar(null)} onSaved={() => { setReplicar(null); recarregar(); }} />}
    </div>
  );
}
