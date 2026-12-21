import { useState } from "react";
import { Plus, Pencil, Search, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, brl4, num, UNIDADES } from "@/lib/format";
import { temConsumo, nomeConsumo, estoqueDuplo, plural, fatorTroca, converter } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";

const VAZIO = { grupo: "producao", nome: "", unidade: "g", estoque_minimo: "0", estoque_inicial: "0", custo_inicial: "0", usaEmb: false, embalagem_nome: "rolo", embalagem_qtd: "1000", unidade_consumo_nome: "" };
export const GRUPOS = {
  producao: { titulo: "Produção (CMV)", curto: "Produção", ajuda: "Vira vaso. A baixa entra no CMV.", ativo: "border-brand-600 bg-brand-50 text-brand-900" },
  uso_consumo: { titulo: "Uso e consumo", curto: "Uso e consumo", ajuda: "Material da empresa. A baixa é despesa, fora do CMV.", ativo: "border-brand-600 bg-brand-50 text-brand-900" },
};

const ROLOS = [["1 kg", 1000], ["500 g", 500], ["250 g", 250]];

const Campo = ({ label, children, hint }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}{hint && <p className="text-[11px] text-neutro-500">{hint}</p>}</div>
);

export const embalagemTexto = (i) => (i.embalagem_qtd ? `1 ${i.embalagem_nome || "embalagem"} = ${num(i.embalagem_qtd)} ${temConsumo(i) ? plural(nomeConsumo(i), i.embalagem_qtd) : i.unidade}` : "");

function EmbalagemCampos({ f, setF }) {
  const qtd = Number(f.embalagem_qtd) || 0;
  const cons = f.unidade_consumo_nome.trim() || f.unidade;
  return (
    <div className="sm:col-span-2 rounded-md border bg-neutro-50 p-3 space-y-3" data-testid="insumo-embalagem-box">
      <div className="flex flex-wrap gap-2">
        {ROLOS.map(([l, q]) => (
          <Button key={q} type="button" size="sm" variant={f.unidade === "g" && qtd === q && f.embalagem_nome === "rolo" ? "default" : "outline"}
            onClick={() => setF({ ...f, unidade: "g", embalagem_nome: "rolo", embalagem_qtd: String(q), unidade_consumo_nome: "" })} data-testid={`preset-rolo-${q}`}>
            Filamento · rolo {l}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Campo label="Unidade de compra"><Input value={f.embalagem_nome} onChange={(e) => setF({ ...f, embalagem_nome: e.target.value })} placeholder="ex.: rolo, placa" data-testid="insumo-embalagem-nome" /></Campo>
        <Campo label="Unidade de consumo" hint={`Opcional · vazio = ${f.unidade}`}><Input value={f.unidade_consumo_nome} onChange={(e) => setF({ ...f, unidade_consumo_nome: e.target.value })} placeholder="ex.: bolinha" data-testid="insumo-consumo-nome" /></Campo>
        <Campo label={`Quantidade por unidade de compra (${cons} por ${f.embalagem_nome || "compra"})`}><Input type="number" step="any" min="0" value={f.embalagem_qtd} onChange={(e) => setF({ ...f, embalagem_qtd: e.target.value })} data-testid="insumo-embalagem-qtd" /></Campo>
      </div>
      {qtd > 0 && <p className="text-sm font-medium text-brand-800" data-testid="insumo-embalagem-resumo">1 {f.embalagem_nome || "embalagem"} = {num(qtd)} {cons} · estoque e custo ficam em {cons}</p>}
      <label className="flex items-center gap-3 text-sm cursor-pointer">
        <Switch checked={!!f.corte_isopor} onCheckedChange={(v) => setF({ ...f, corte_isopor: v })} data-testid="insumo-corte-switch" />
        Cobrar "Corte do isopor" por {f.embalagem_nome || "embalagem"} cortada no CMV dos produtos
      </label>
    </div>
  );
}

function InsumoDialog({ insumo, onClose, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const novo = !insumo?.id;
  const [f, setF] = useState(novo ? { ...VAZIO, grupo: insumo?.grupo || "producao" } : {
    ...VAZIO, ...insumo, estoque_minimo: String(insumo.estoque_minimo), usaEmb: !!insumo.embalagem_qtd,
    embalagem_nome: insumo.embalagem_nome || "rolo", embalagem_qtd: String(insumo.embalagem_qtd || 1000),
    unidade_consumo_nome: insumo.unidade_consumo_nome || "", corte_isopor: !!insumo.corte_isopor, grupo: insumo.grupo || "producao",
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const emb = f.usaEmb && Number(f.embalagem_qtd) > 0 ? Number(f.embalagem_qtd) : null;
  const nomeEmb = f.embalagem_nome || "embalagem";
  const cons = (emb && f.unidade_consumo_nome.trim()) || f.unidade;
  const estoqueBase = (Number(f.estoque_inicial) || 0) * (emb || 1);
  const custoBase = (Number(f.custo_inicial) || 0) / (emb || 1);
  const k = novo ? 1 : fatorTroca(insumo, { unidade: f.unidade, embalagem_qtd: emb });
  const temDados = !novo && insumo.estoque_atual > 0;

  const salvar = async () => {
    if (f.usaEmb && !emb) return toast.error("A quantidade por unidade de compra deve ser maior que zero");
    setSaving(true);
    try {
      const body = { nome: f.nome, unidade: f.unidade, estoque_minimo: Number(f.estoque_minimo) || 0,
        embalagem_nome: emb ? f.embalagem_nome : "", embalagem_qtd: emb, unidade_consumo_nome: emb ? f.unidade_consumo_nome : "", corte_isopor: !!(emb && f.corte_isopor && f.grupo !== "uso_consumo"), grupo: f.grupo };
      if (novo) await api("post", "/insumos", { ...body, estoque_inicial: estoqueBase, custo_inicial: custoBase });
      else await api("put", `/insumos/${insumo.id}`, body);
      toast.success(novo ? "Insumo cadastrado" : "Insumo atualizado");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-xl" data-testid="insumo-dialog">
        <DialogHeader><DialogTitle>{novo ? "Novo insumo" : podeEditar ? "Editar insumo" : "Detalhes do insumo"}</DialogTitle></DialogHeader>
        {/* quem só vê abre para consulta: o fieldset desabilita todos os campos */}
        <fieldset disabled={!podeEditar} className="min-w-0">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Campo label="Tipo de estoque">
              <div className="grid grid-cols-2 gap-2" data-testid="insumo-grupo">
                {Object.entries(GRUPOS).map(([v, g]) => (
                  <button key={v} type="button" onClick={() => setF({ ...f, grupo: v })}
                    className={`rounded-md border px-3 py-2 text-left text-sm transition-colors ${f.grupo === v ? g.ativo : "border-neutro-200 bg-card text-neutro-600 hover:border-neutro-300"}`}
                    data-testid={`insumo-grupo-${v}`}>
                    <div className="font-medium">{g.titulo}</div>
                    <div className="text-xs opacity-80">{g.ajuda}</div>
                  </button>
                ))}
              </div>
            </Campo>
          </div>
          <div className="sm:col-span-2"><Campo label="Nome"><Input value={f.nome} onChange={set("nome")} placeholder="Ex.: Filamento PLA Branco" data-testid="insumo-nome-input" /></Campo></div>
          <Campo label="Unidade de uso">
            <Select value={f.unidade} onValueChange={(v) => {
              const r = converter(f.unidade, v);
              const esc = (x) => String(Number(((Number(x) || 0) * r).toPrecision(12)));
              setF({ ...f, unidade: v, ...(r && r !== 1 && { estoque_minimo: esc(f.estoque_minimo), embalagem_qtd: esc(f.embalagem_qtd) }) });
            }}>
              <SelectTrigger data-testid="insumo-unidade-select"><SelectValue /></SelectTrigger>
              <SelectContent>{UNIDADES.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
          </Campo>
          <Campo label={`Estoque mínimo (${f.unidade})`}><Input type="number" step="any" min="0" value={f.estoque_minimo} onChange={set("estoque_minimo")} data-testid="insumo-minimo-input" /></Campo>
          <label className="sm:col-span-2 flex items-center gap-3 text-sm cursor-pointer">
            <Switch checked={f.usaEmb} onCheckedChange={(v) => setF({ ...f, usaEmb: v, ...(v && novo && f.unidade !== "g" ? { unidade: "g" } : {}) })} data-testid="insumo-embalagem-switch" />
            Comprado em embalagem (ex.: rolo de filamento de 1 kg)
          </label>
          {f.usaEmb && <EmbalagemCampos f={f} setF={setF} />}
          {novo && (
            <>
              <Campo label={emb ? `Estoque inicial (${nomeEmb}s)` : "Estoque inicial"} hint={emb ? `= ${num(estoqueBase)} ${cons}` : null}>
                <Input type="number" step="any" min="0" value={f.estoque_inicial} onChange={set("estoque_inicial")} data-testid="insumo-estoque-inicial-input" />
              </Campo>
              <Campo label={emb ? `Custo por ${nomeEmb} (R$)` : "Custo unitário inicial (R$)"} hint={emb ? `= ${brl4(custoBase)} por ${cons}` : null}>
                <Input type="number" step="any" min="0" value={f.custo_inicial} onChange={set("custo_inicial")} data-testid="insumo-custo-inicial-input" />
              </Campo>
            </>
          )}
        </div>
        </fieldset>
        {!novo && k !== null && k !== 1 && (
          <p className="text-xs text-amber-800 bg-amber-50 rounded-md px-3 py-2" data-testid="insumo-conversao-aviso">
            Ao salvar, estoque, custo médio e fichas técnicas serão convertidos (1 {insumo.unidade} = {num(k)} {f.unidade})
            {temDados && <>: {num(insumo.estoque_atual)} {insumo.unidade} → {num(insumo.estoque_atual * k)} {f.unidade}; {brl4(insumo.custo_medio)}/{insumo.unidade} → {brl4(insumo.custo_medio / k)}/{f.unidade}</>}.
            Vendas e movimentações passadas não mudam.
          </p>
        )}
        {!novo && k === null && temDados && (
          <p className="text-xs text-red-700" data-testid="insumo-conversao-erro">Para trocar {insumo.unidade} por {f.unidade}, ligue "Comprado em embalagem" e informe a quantidade por unidade de compra.</p>
        )}
        {!novo && <p className="text-xs text-neutro-500">Estoque e custo médio mudam apenas por entradas de NF e baixas.</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="insumo-cancelar-btn">{podeEditar ? "Cancelar" : "Fechar"}</Button>
          {podeEditar && <Button onClick={salvar} disabled={saving || !f.nome.trim()} data-testid="insumo-salvar-btn">Salvar</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InsumoRow({ i, onEdit, onExcluir }) {
  const emb = i.embalagem_qtd;
  const podeEditar = useEdicao();
  if (emb) return <InsumoConsumoRow i={i} onEdit={onEdit} onExcluir={onExcluir} />;
  return (
    <TableRow data-testid={`insumo-row-${i.id}`}>
      <TableCell className="font-medium">
        {i.nome}
        {emb && <div className="text-xs font-normal text-neutro-500" data-testid={`insumo-embalagem-${i.id}`}>{embalagemTexto(i)}</div>}
      </TableCell>
      <TableCell>{i.unidade}</TableCell>
      <TableCell className="text-right tnum">
        {num(i.estoque_atual)}
        {emb && <div className="text-xs text-neutro-500">{num(i.estoque_atual / emb)} {i.embalagem_nome || "emb."}</div>}
      </TableCell>
      <TableCell className="text-right tnum">{num(i.estoque_minimo)}</TableCell>
      <TableCell className="text-right tnum">
        {brl4(i.custo_medio)}/{i.unidade}
        {emb && <div className="text-xs text-neutro-500">{brl(i.custo_medio * emb)}/{i.embalagem_nome || "emb."}</div>}
      </TableCell>
      <TableCell className="text-right tnum">{brl(i.valor_estoque)}</TableCell>
      <TableCell>
        {i.estoque_atual < i.estoque_minimo
          ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Abaixo do mínimo</Badge>
          : <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">Regular</Badge>}
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <Button variant="ghost" size="icon" title={podeEditar ? "Editar" : "Ver detalhes"} onClick={() => onEdit(i)} data-testid={`editar-insumo-${i.id}`}>{podeEditar ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
        {podeEditar && <Button variant="ghost" size="icon" className="text-neutro-500 hover:text-red-700" title="Excluir" onClick={() => onExcluir(i)} data-testid={`excluir-insumo-${i.id}`}><Trash2 className="h-4 w-4" /></Button>}
      </TableCell>
    </TableRow>
  );
}

const Status = ({ i }) => (i.estoque_atual < i.estoque_minimo
  ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Abaixo do mínimo</Badge>
  : <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">Regular</Badge>);

function InsumoConsumoRow({ i, onEdit, onExcluir }) {
  const cons = nomeConsumo(i);
  const podeEditar = useEdicao();
  return (
    <TableRow data-testid={`insumo-row-${i.id}`}>
      <TableCell className="font-medium">
        {i.nome}
        <div className="text-xs font-normal text-neutro-500" data-testid={`insumo-embalagem-${i.id}`}>{embalagemTexto(i)}</div>
      </TableCell>
      <TableCell>{cons}</TableCell>
      <TableCell className="text-right tnum whitespace-nowrap" data-testid={`insumo-estoque-${i.id}`}>{estoqueDuplo(i, i.estoque_atual)}</TableCell>
      <TableCell className="text-right tnum">{num(i.estoque_minimo)}</TableCell>
      <TableCell className="text-right tnum">
        {brl4(i.custo_medio)}/{cons}
        <div className="text-xs text-neutro-500">{brl(i.custo_medio * i.embalagem_qtd)}/{i.embalagem_nome}</div>
      </TableCell>
      <TableCell className="text-right tnum">{brl(i.valor_estoque)}</TableCell>
      <TableCell><Status i={i} /></TableCell>
      <TableCell className="whitespace-nowrap">
        <Button variant="ghost" size="icon" title={podeEditar ? "Editar" : "Ver detalhes"} onClick={() => onEdit(i)} data-testid={`editar-insumo-${i.id}`}>{podeEditar ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
        {podeEditar && <Button variant="ghost" size="icon" className="text-neutro-500 hover:text-red-700" title="Excluir" onClick={() => onExcluir(i)} data-testid={`excluir-insumo-${i.id}`}><Trash2 className="h-4 w-4" /></Button>}
      </TableCell>
    </TableRow>
  );
}

function ConfirmarExclusao({ insumo, onClose, onDone }) {
  const api = useApi();
  const [saving, setSaving] = useState(false);
  const excluir = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("delete", `/insumos/${insumo.id}`);
      toast.success(`Insumo "${insumo.nome}" excluído`);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
      onClose();
    } finally {
      setSaving(false);
    }
  };
  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent data-testid="excluir-insumo-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Deseja realmente excluir este insumo?</AlertDialogTitle>
          <AlertDialogDescription>
            <b>{insumo.nome}</b> será excluído definitivamente. Só é possível excluir insumos que não estão em nenhuma ficha técnica
            e não têm entradas de nota nem baixas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="excluir-insumo-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={saving} onClick={excluir} data-testid="excluir-insumo-confirmar">
            {saving ? "Excluindo…" : "Sim, excluir"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default function Insumos() {
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/insumos");
  const [busca, setBusca] = useState("");
  const [grupo, setGrupo] = useState("producao");
  const [edit, setEdit] = useState(null);
  const [excluindo, setExcluindo] = useState(null);
  const doGrupo = (g) => (data || []).filter((i) => (i.grupo || "producao") === g);
  const lista = doGrupo(grupo).filter((i) => i.nome.toLowerCase().includes(busca.toLowerCase()));
  const resumo = (g) => {
    const l = doGrupo(g);
    return { qtd: l.length, valor: l.reduce((s, i) => s + i.valor_estoque, 0), baixo: l.filter((i) => i.estoque_atual < i.estoque_minimo).length };
  };
  return (
    <div>
      <PageHeader title="Insumos" subtitle="Estoque de produção (entra no CMV) e de uso e consumo (despesa)">
        {podeEditar && <Button onClick={() => setEdit({ grupo })} data-testid="novo-insumo-btn"><Plus className="h-4 w-4 mr-1" />Novo insumo</Button>}
      </PageHeader>
      <div className="grid gap-3 sm:grid-cols-2 mb-4">
        {Object.entries(GRUPOS).map(([g, info]) => {
          const r = resumo(g);
          const ativo = grupo === g;
          return (
            <button key={g} type="button" onClick={() => setGrupo(g)} data-testid={`insumos-aba-${g}`}
              className={`rounded-lg border-2 p-4 text-left transition-colors ${ativo ? info.ativo : "border-neutro-200 bg-card hover:border-neutro-300"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{info.titulo}</span>
                <span className="text-xs text-neutro-500">{r.qtd} item(ns){r.baixo ? ` · ${r.baixo} abaixo do mínimo` : ""}</span>
              </div>
              <div className="mt-1 text-xl font-semibold tnum">{brl(r.valor)}</div>
              <div className="text-xs text-neutro-500">{info.ajuda}</div>
            </button>
          );
        })}
      </div>
      <div className="relative max-w-sm mb-4">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutro-400" />
        <Input placeholder="Buscar insumo..." className="pl-9 bg-card" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="insumo-busca-input" />
      </div>
      <Card className="shadow-none overflow-x-auto">
        <Table data-testid="insumos-table">
          <TableHeader>
            <TableRow className="bg-neutro-50">
              <TableHead>Nome</TableHead><TableHead>Unid.</TableHead>
              <TableHead className="text-right">Estoque</TableHead><TableHead className="text-right">Mínimo</TableHead>
              <TableHead className="text-right">Custo médio (PEPS)</TableHead><TableHead className="text-right">Valor em estoque</TableHead>
              <TableHead>Status</TableHead><TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data && lista.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-neutro-500">
                {grupo === "uso_consumo" && podeEditar ? "Nenhum material de uso e consumo. Cadastre um novo ou edite um insumo e mude o Tipo de estoque." : "Nenhum insumo encontrado."}
              </TableCell></TableRow>
            )}
            {lista.map((i) => <InsumoRow key={i.id} i={i} onEdit={setEdit} onExcluir={setExcluindo} />)}
          </TableBody>
        </Table>
      </Card>
      {edit && <InsumoDialog insumo={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {excluindo && <ConfirmarExclusao insumo={excluindo} onClose={() => setExcluindo(null)} onDone={() => { setExcluindo(null); reload(); }} />}
    </div>
  );
}
