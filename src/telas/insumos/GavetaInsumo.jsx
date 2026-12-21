"use client";
import { useState } from "react";
import { History, PackagePlus, SlidersHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PillSelect } from "@/components/PillSelect";
import { useApi, errMsg } from "@/lib/api";
import { brl, brl4, num, UNIDADES } from "@/lib/format";
import { fatorTroca, converter, plural } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";
import { GRUPOS, embalagemTexto, grupoDe, nivel, pctMinimo, qtdDetalhe, qtdTexto } from "./comum";
import { Medidor, SeloNivel } from "./Medidor";
import { Historico } from "./Historico";
import { MODELOS } from "./modelos";

const VAZIO = { grupo: "producao", nome: "", unidade: "g", estoque_minimo: "0", estoque_inicial: "0", custo_inicial: "0", usaEmb: false, embalagem_nome: "rolo", embalagem_qtd: "1000", unidade_consumo_nome: "" };
const ROLOS = [["1 kg", 1000], ["500 g", 500], ["250 g", 250]];

const Campo = ({ label, children, hint }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}{hint && <p className="text-[11px] text-neutro-500">{hint}</p>}</div>
);

function EmbalagemCampos({ f, setF }) {
  const qtd = Number(f.embalagem_qtd) || 0;
  const cons = f.unidade_consumo_nome.trim() || f.unidade;
  return (
    <div className="sm:col-span-2 rounded-xl border bg-neutro-50 p-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="insumo-embalagem-box">
      <div className="flex flex-wrap gap-2">
        {ROLOS.map(([l, q]) => (
          <Button key={q} type="button" size="sm" variant={f.unidade === "g" && qtd === q && f.embalagem_nome === "rolo" ? "default" : "outline"}
            onClick={() => setF({ ...f, unidade: "g", embalagem_nome: "rolo", embalagem_qtd: String(q), unidade_consumo_nome: "" })} data-testid={`preset-rolo-${q}`}>
            Filamento · rolo {l}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo label="Unidade de compra"><Input value={f.embalagem_nome} onChange={(e) => setF({ ...f, embalagem_nome: e.target.value })} placeholder="ex.: rolo, placa" data-testid="insumo-embalagem-nome" /></Campo>
        <Campo label="Unidade de consumo" hint={`Opcional · vazio = ${f.unidade}`}><Input value={f.unidade_consumo_nome} onChange={(e) => setF({ ...f, unidade_consumo_nome: e.target.value })} placeholder="ex.: bolinha" data-testid="insumo-consumo-nome" /></Campo>
        <Campo label={`${cons} por ${f.embalagem_nome || "compra"}`}><Input type="number" step="any" min="0" value={f.embalagem_qtd} onChange={(e) => setF({ ...f, embalagem_qtd: e.target.value })} data-testid="insumo-embalagem-qtd" /></Campo>
      </div>
      {qtd > 0 && <p className="text-sm font-medium text-brand-800" data-testid="insumo-embalagem-resumo">1 {f.embalagem_nome || "embalagem"} = {num(qtd)} {cons} · estoque e custo ficam em {cons}</p>}
      <label className="flex items-center gap-3 text-sm cursor-pointer">
        <Switch checked={!!f.corte_isopor} onCheckedChange={(v) => setF({ ...f, corte_isopor: v })} data-testid="insumo-corte-switch" />
        Cobrar "Corte do isopor" por {f.embalagem_nome || "embalagem"} cortada no CMV dos produtos
      </label>
    </div>
  );
}

/** Como o insumo novo vai aparecer na lista, atualizando enquanto a pessoa preenche. */
function Previa({ f, emb, estoqueBase, custoBase }) {
  const i = {
    nome: f.nome.trim() || "Novo insumo", unidade: f.unidade, embalagem_qtd: emb, embalagem_nome: f.embalagem_nome,
    unidade_consumo_nome: emb ? f.unidade_consumo_nome.trim() : "", estoque_atual: estoqueBase, estoque_minimo: Number(f.estoque_minimo) || 0,
  };
  const n = nivel(i);
  return (
    <div className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 p-3" data-testid="insumo-previa">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 mb-2">Prévia na lista</div>
      <div className="rounded-xl border bg-white p-3 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={`truncate font-semibold ${f.nome.trim() ? "text-neutro-900" : "text-neutro-400"}`}>{i.nome}</div>
            <div className="text-xs text-neutro-500">{emb ? embalagemTexto(i) : `Unidade: ${f.unidade}`} · {GRUPOS[f.grupo].curto}</div>
          </div>
          <SeloNivel n={n} pct={pctMinimo(i)} />
        </div>
        <Medidor estoque={i.estoque_atual} minimo={i.estoque_minimo} className="mt-3" />
        <div className="mt-2 flex flex-wrap justify-between gap-x-3 text-xs text-neutro-600 tnum">
          <span>Estoque {qtdTexto(i, i.estoque_atual)}</span>
          <span>Mínimo {qtdTexto(i, i.estoque_minimo)}</span>
          <span>{brl(estoqueBase * custoBase)}</span>
        </div>
      </div>
    </div>
  );
}

function Formulario({ insumo, onFechar, onSalvo, onExcluir }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const novo = !insumo?.id;
  const [f, setF] = useState(novo ? { ...VAZIO, grupo: insumo?.grupo || "producao" } : {
    ...VAZIO, ...insumo, estoque_minimo: String(insumo.estoque_minimo), usaEmb: !!insumo.embalagem_qtd,
    embalagem_nome: insumo.embalagem_nome || "rolo", embalagem_qtd: String(insumo.embalagem_qtd || 1000),
    unidade_consumo_nome: insumo.unidade_consumo_nome || "", corte_isopor: !!insumo.corte_isopor, grupo: grupoDe(insumo),
  });
  const [modelo, setModelo] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const emb = f.usaEmb && Number(f.embalagem_qtd) > 0 ? Number(f.embalagem_qtd) : null;
  const nomeEmb = f.embalagem_nome || "embalagem";
  const cons = (emb && f.unidade_consumo_nome.trim()) || f.unidade;
  const estoqueBase = (Number(f.estoque_inicial) || 0) * (emb || 1);
  const custoBase = (Number(f.custo_inicial) || 0) / (emb || 1);
  const k = novo ? 1 : fatorTroca(insumo, { unidade: f.unidade, embalagem_qtd: emb });
  const temDados = !novo && insumo.estoque_atual > 0;
  const minimo = Number(f.estoque_minimo) || 0;
  const placeholder = MODELOS.find((m) => m.id === modelo)?.placeholder || "Ex.: Filamento PLA Branco";

  const usarModelo = (m) => {
    setModelo(m.id);
    setF((x) => ({ ...x, embalagem_nome: VAZIO.embalagem_nome, embalagem_qtd: VAZIO.embalagem_qtd, ...m.f }));
  };

  const salvar = async (e) => {
    e?.preventDefault();
    if (!podeEditar || !f.nome.trim()) return;
    if (f.usaEmb && !emb) return toast.error("A quantidade por unidade de compra deve ser maior que zero");
    setSaving(true);
    try {
      const body = { nome: f.nome, unidade: f.unidade, estoque_minimo: minimo,
        embalagem_nome: emb ? f.embalagem_nome : "", embalagem_qtd: emb, unidade_consumo_nome: emb ? f.unidade_consumo_nome : "", corte_isopor: !!(emb && f.corte_isopor && f.grupo !== "uso_consumo"), grupo: f.grupo };
      if (novo) await api("post", "/insumos", { ...body, estoque_inicial: estoqueBase, custo_inicial: custoBase });
      else await api("put", `/insumos/${insumo.id}`, body);
      toast.success(novo ? "Insumo cadastrado" : "Insumo atualizado");
      onSalvo();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={salvar} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {novo && podeEditar && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutro-600"><PackagePlus className="h-3.5 w-3.5" />Começar de um modelo</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="insumo-modelos">
              {MODELOS.map((m, idx) => {
                const Ic = m.icon;
                const ativo = modelo === m.id;
                return (
                  <button key={m.id} type="button" onClick={() => usarModelo(m)} data-testid={`modelo-${m.id}`} aria-pressed={ativo}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm transition-all duration-300 active:scale-[.97] animate-in fade-in zoom-in-95 fill-mode-both
                      ${ativo ? "border-brand-500 bg-brand-50 text-brand-900 shadow-sm ring-1 ring-brand-200" : "bg-card text-neutro-700 hover:border-neutro-300 hover:-translate-y-0.5"}`}
                    style={{ animationDelay: `${idx * 40}ms` }}>
                    <span className={`grid place-items-center h-7 w-7 shrink-0 rounded-lg transition-colors ${ativo ? "bg-brand-600 text-white" : "bg-neutro-100 text-neutro-500"}`}><Ic className="h-4 w-4" /></span>
                    <span className="font-medium leading-tight">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* quem só vê abre para consulta: o fieldset desabilita todos os campos */}
        <fieldset disabled={!podeEditar} className="min-w-0">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Campo label="Tipo de estoque">
                <div className="grid grid-cols-2 gap-2" data-testid="insumo-grupo">
                  {Object.entries(GRUPOS).map(([v, g]) => (
                    <button key={v} type="button" onClick={() => setF({ ...f, grupo: v })}
                      className={`rounded-xl border px-3 py-2 text-left text-sm transition-colors ${f.grupo === v ? g.ativo : "border-neutro-200 bg-card text-neutro-600 hover:border-neutro-300"}`}
                      data-testid={`insumo-grupo-${v}`}>
                      <div className="font-medium">{g.titulo}</div>
                      <div className="text-xs opacity-80">{g.ajuda}</div>
                    </button>
                  ))}
                </div>
              </Campo>
            </div>
            <div className="sm:col-span-2"><Campo label="Nome"><Input value={f.nome} onChange={set("nome")} placeholder={placeholder} data-testid="insumo-nome-input" /></Campo></div>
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
            <Campo label={`Estoque mínimo (${f.unidade})`} hint={emb && minimo > 0 ? `= ${num(minimo / emb)} ${plural(nomeEmb, minimo / emb)}` : null}>
              <Input type="number" step="any" min="0" value={f.estoque_minimo} onChange={set("estoque_minimo")} data-testid="insumo-minimo-input" />
            </Campo>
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

        {novo && podeEditar && <Previa f={f} emb={emb} estoqueBase={estoqueBase} custoBase={custoBase} />}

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
      </div>
      <div className="flex items-center gap-2 border-t bg-card px-5 py-3">
        {!novo && podeEditar && (
          <Button type="button" variant="ghost" size="sm" className="text-neutro-500 hover:text-red-700" onClick={() => onExcluir(insumo)} data-testid="gaveta-excluir-insumo">
            <Trash2 className="h-4 w-4" />Excluir
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" onClick={onFechar} data-testid="insumo-cancelar-btn">{podeEditar ? "Cancelar" : "Fechar"}</Button>
          {podeEditar && <Button type="submit" disabled={saving || !f.nome.trim()} data-testid="insumo-salvar-btn">{saving ? "Salvando..." : "Salvar"}</Button>}
        </div>
      </div>
    </form>
  );
}

/** Cabeçalho com o nível atual do insumo. */
function Resumo({ i }) {
  const n = nivel(i);
  return (
    <div className="mt-3 rounded-2xl border bg-neutro-50/60 p-3 animate-in fade-in zoom-in-95 duration-500" data-testid="insumo-gaveta-resumo">
      <div className="flex items-center justify-between gap-2">
        <SeloNivel n={n} pct={pctMinimo(i)} testid="insumo-gaveta-nivel" />
        <span className="text-sm font-semibold tnum text-neutro-900">{brl(i.valor_estoque)}</span>
      </div>
      <Medidor estoque={i.estoque_atual} minimo={i.estoque_minimo} className="mt-3" />
      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
        <div><span className="text-neutro-500">Estoque</span><div className="font-semibold text-neutro-900 tnum">{qtdTexto(i, i.estoque_atual)}</div>{qtdDetalhe(i, i.estoque_atual) && <div className="text-neutro-500 tnum">{qtdDetalhe(i, i.estoque_atual)}</div>}</div>
        <div className="text-right"><span className="text-neutro-500">Mínimo</span><div className="font-semibold text-neutro-900 tnum">{qtdTexto(i, i.estoque_minimo)}</div>{qtdDetalhe(i, i.estoque_minimo) && <div className="text-neutro-500 tnum">{qtdDetalhe(i, i.estoque_minimo)}</div>}</div>
      </div>
    </div>
  );
}

function Conteudo({ insumo, onFechar, onSalvo, onExcluir }) {
  const podeEditar = useEdicao();
  const novo = !insumo?.id;
  const [aba, setAba] = useState("cadastro");
  return (
    <>
      <div className="border-b px-5 pt-5 pb-4 pr-12">
        <SheetTitle className="text-lg font-extrabold tracking-tight">{novo ? "Novo insumo" : podeEditar ? "Editar insumo" : "Detalhes do insumo"}</SheetTitle>
        <SheetDescription className="text-sm text-neutro-500 truncate">
          {novo ? "Escolha um modelo ou preencha do zero." : `${insumo.nome} · ${GRUPOS[grupoDe(insumo)].curto}${insumo.embalagem_qtd ? ` · ${embalagemTexto(insumo)}` : ""}`}
        </SheetDescription>
        {!novo && <Resumo i={insumo} />}
        {!novo && (
          <PillSelect className="mt-3" tamanho="sm" rotulo="Parte da gaveta" testid="insumo-gaveta-aba" valor={aba} onChange={setAba}
            opcoes={[{ valor: "cadastro", label: "Cadastro", icon: SlidersHorizontal }, { valor: "historico", label: "Histórico", icon: History }]} />
        )}
      </div>
      {aba === "historico" && !novo ? (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-4"><Historico insumo={insumo} /></div>
          <div className="flex justify-end border-t bg-card px-5 py-3">
            <Button type="button" variant="outline" onClick={onFechar} data-testid="insumo-fechar-btn">Fechar</Button>
          </div>
        </>
      ) : (
        <Formulario insumo={insumo} onFechar={onFechar} onSalvo={onSalvo} onExcluir={onExcluir} />
      )}
    </>
  );
}

/**
 * Gaveta lateral do insumo (no lugar do antigo modal): cadastro e histórico, com a lista visível atrás.
 * insumo: null (fechada), { grupo } (novo) ou o insumo. `chave` muda a cada abertura para começar limpo.
 */
export function GavetaInsumo({ aberto, insumo, chave, onFechar, onSalvo, onExcluir }) {
  return (
    // modal={false}: sem a camada escura, a lista continua visível e clicável atrás da gaveta
    <Sheet open={aberto} onOpenChange={(v) => !v && onFechar()} modal={false}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 shadow-2xl sm:max-w-xl" data-testid="insumo-dialog">
        {insumo && <Conteudo key={chave} insumo={insumo} onFechar={onFechar} onSalvo={onSalvo} onExcluir={onExcluir} />}
      </SheetContent>
    </Sheet>
  );
}
