"use client";
import { Check, Link2, Landmark, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SelectBusca } from "@/components/ui/select-busca";
import { brl, brl4, num, UNIDADES } from "@/lib/format";
import { sugerirFator } from "@/lib/nfe";
import { NOVO, IMOB, CONTAS_IMOB, itemPronto, faltaNoItem, aplicarInsumo } from "@/telas/fiscal/importar/regras";

const Rotulo = ({ children }) => <div className="text-[10px] font-semibold uppercase tracking-wide text-neutro-500 mb-1">{children}</div>;

/**
 * Um item da nota como linha de checklist: o círculo fica verde quando o item está pronto para dar entrada.
 * sugestao: insumo que parece ser o produto (aceitar em 1 clique). destacar: muda quando "Faltam N" aponta para este item.
 */
export function ItemConferencia({ item, idx, custo, insumos, opcoes, sugestao, destacar, onChange, domId }) {
  const ins = insumos.find((i) => i.id === item.insumo_id);
  const imob = item.insumo_id === IMOB;
  const unidade = item.insumo_id === NOVO ? item.novoUnidade : ins?.unidade;
  const qtd = item.qCom * (Number(item.fator) || 0);
  const pronto = itemPronto(item);
  const falta = faltaNoItem(item);
  const selecionar = (v) => onChange(aplicarInsumo(item, v, insumos));

  return (
    <li id={domId} data-testid={`item-row-${idx}`} data-pronto={pronto ? "sim" : "nao"}
      className={`grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)_minmax(0,0.9fr)] scroll-mt-24 transition-colors duration-500
        ${pronto ? "bg-white" : "bg-amber-50/40"} ${destacar ? "ring-2 ring-inset ring-amber-400 animate-tremer" : ""}`}
      key={destacar ? `d${destacar}` : undefined}>
      {/* produto da nota */}
      <div className="flex items-start gap-3 min-w-0">
        <span className={`grid place-items-center h-7 w-7 shrink-0 rounded-full border-2 text-[11px] font-bold tnum transition-all duration-300
          ${pronto ? "border-green-500 bg-green-500 text-white" : "border-amber-400 bg-white text-amber-700"}`} aria-label={pronto ? "Item pronto" : `Falta ${falta}`}
          data-testid={`item-check-${idx}`}>
          {pronto ? <Check className="h-4 w-4 animate-in zoom-in-50 spin-in-12 duration-300" /> : idx + 1}
        </span>
        <div className="min-w-0">
          <div className="font-medium text-sm leading-snug">{item.xProd}</div>
          <div className="text-xs text-neutro-500 tnum">{num(item.qCom)} {item.uCom} × {brl4(item.vUnCom)} = {brl(item.vProd)}</div>
          {item.cProd && <div className="text-[11px] text-neutro-400">cód. {item.cProd}</div>}
          {!pronto && <div className="mt-1 text-[11px] font-medium text-amber-800" data-testid={`item-falta-${idx}`}>Falta {falta}</div>}
        </div>
      </div>

      {/* insumo */}
      <div className="min-w-0">
        <Rotulo>Insumo</Rotulo>
        <SelectBusca value={item.insumo_id} onChange={selecionar} opcoes={opcoes} placeholder="Selecione o insumo" busca="Pesquisar insumo..."
          className={`bg-card ${!item.insumo_id ? "border-amber-300" : ""}`} testid={`item-insumo-select-${idx}`} />
        {sugestao && !item.insumo_id && (
          <button type="button" onClick={() => onChange({ ...aplicarInsumo(item, sugestao.id, insumos), sugerido: true })}data-testid={`item-sugestao-${idx}`}
            className="mt-1.5 flex w-full items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-left text-xs text-brand-900 hover:bg-brand-100 transition-colors animate-in fade-in slide-in-from-top-2 duration-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" />
            <span className="min-w-0 flex-1 truncate">Parece ser <b>{sugestao.nome}</b> ({sugestao.unidade})</span>
            <span className="shrink-0 rounded-md bg-brand-600 px-2 py-0.5 font-semibold text-white">Usar</span>
          </button>
        )}
        {item.auto && <div className="mt-1 text-xs text-brand-700 flex items-center gap-1"><Link2 className="h-3 w-3" />Vínculo memorizado</div>}
        {item.sugerido && <div className="mt-1 text-xs text-brand-700 flex items-center gap-1"><Sparkles className="h-3 w-3" />Sugestão aceita</div>}
        {ins?.embalagem_qtd && <div className="mt-1 text-xs text-neutro-500">1 {ins.embalagem_nome || "embalagem"} = {num(ins.embalagem_qtd)} {ins.unidade}</div>}
        {imob && (
          <div className="mt-2 space-y-2 rounded-md border border-argila-200 bg-argila-50/60 p-2 animate-in fade-in slide-in-from-top-2 duration-300" data-testid={`item-imob-${idx}`}>
            <Input value={item.imobNome} onChange={(e) => onChange({ ...item, imobNome: e.target.value })} placeholder="Nome do bem" className="bg-card" data-testid={`item-imob-nome-${idx}`} />
            <div className="flex gap-2">
              <Select value={item.imobConta} onValueChange={(v) => onChange({ ...item, imobConta: v, imobVida: String(CONTAS_IMOB.find((c) => c[0] === v)?.[2] || item.imobVida) })}>
                <SelectTrigger className="bg-card min-w-0" data-testid={`item-imob-conta-${idx}`}><SelectValue /></SelectTrigger>
                <SelectContent>{CONTAS_IMOB.map(([c, n]) => <SelectItem key={c} value={c}>{n}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex items-center gap-1 shrink-0"><Input className="w-16 bg-card" inputMode="decimal" value={item.imobVida} onChange={(e) => onChange({ ...item, imobVida: e.target.value })} title="Vida útil em anos" /><span className="text-xs text-neutro-500">anos</span></div>
            </div>
            <div className="text-[11px] text-argila-800 flex items-center gap-1"><Landmark className="h-3 w-3 shrink-0" />Não entra no estoque: vai para Contabilidade › Imobilizado, com o XML anexado.</div>
          </div>
        )}
        {item.insumo_id === NOVO && (
          <div className="mt-2 grid gap-2 grid-cols-[minmax(0,1fr)_5rem] sm:grid-cols-[minmax(0,1fr)_5rem_10rem] animate-in fade-in slide-in-from-top-2 duration-300">
            <Input value={item.novoNome} onChange={(e) => onChange({ ...item, novoNome: e.target.value })} placeholder="Nome do insumo" className="bg-card" data-testid={`item-novo-nome-${idx}`} />
            <Select value={item.novoUnidade} onValueChange={(v) => onChange({ ...item, novoUnidade: v, fator: String(sugerirFator(item.uCom, v)) })}>
              <SelectTrigger className="bg-card" data-testid={`item-novo-unidade-${idx}`}><SelectValue /></SelectTrigger>
              <SelectContent>{UNIDADES.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={item.novoGrupo || "producao"} onValueChange={(v) => onChange({ ...item, novoGrupo: v })}>
              <SelectTrigger className="bg-card col-span-2 sm:col-span-1" title="Tipo de estoque" data-testid={`item-novo-grupo-${idx}`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="producao">Produção (CMV)</SelectItem>
                <SelectItem value="uso_consumo">Uso e consumo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {/* fator e custos */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 content-start">
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <Rotulo>Fator</Rotulo>
          {imob ? <span className="text-xs text-neutro-400">não se aplica</span> : <>
            <Input type="number" step="any" min="0" value={item.fator} onChange={(e) => onChange({ ...item, fator: e.target.value })} className="bg-card" data-testid={`item-fator-${idx}`} />
            {item.insumo_id && !(Number(item.fator) > 0)
              ? <div className="text-[11px] text-amber-700 mt-1" data-testid={`item-fator-aviso-${idx}`}>Informe quanto 1 {item.uCom} vale em {unidade || "unidade do insumo"}</div>
              : <div className="text-[11px] text-neutro-500 mt-1">1 {item.uCom} = {item.fator || 0} {unidade || ""}</div>}
          </>}
        </div>
        <div>
          <Rotulo>Entrada</Rotulo>
          <div className="text-sm tnum">{imob ? <span className="text-argila-700 text-xs">imobilizado</span> : <>{num(qtd)} {unidade || ""}</>}</div>
        </div>
        <div className="text-right">
          <Rotulo>Custo total</Rotulo>
          <div className="text-sm tnum">{brl(custo)}</div>
        </div>
        <div className="col-span-2 flex items-baseline justify-between rounded-lg bg-neutro-50 px-2 py-1">
          <span className="text-[11px] text-neutro-500">Custo unitário</span>
          <span className="text-sm font-semibold tnum" data-testid={`item-custo-unit-${idx}`}>{imob ? "—" : qtd > 0 ? brl4(custo / qtd) : "—"}</span>
        </div>
      </div>
    </li>
  );
}
