"use client";
import { ArrowRight, Check, Minus, Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/format";
import { diffFicha, qtdTexto, pctTexto, variacao } from "@/telas/produtos/calculo";

const qtd = (f) => `${qtdTexto(f.quantidade)} ${f.unidade_consumo || f.unidade || ""}`.trim();

/** Lista do que entra (+), sai (−) e muda (↻) numa ficha. Usada na cópia e no replicar. */
export function DiffFichaLista({ diff, compacto = false }) {
  const { entra, sai, muda } = diff;
  if (!entra.length && !sai.length && !muda.length) return <p className="text-xs text-neutro-500">A ficha fica igual.</p>;
  const it = compacto ? "text-[11px] px-1.5 py-0.5" : "text-xs px-2 py-1";
  return (
    <div className="flex flex-wrap gap-1">
      {entra.map((f) => (
        <span key={`e${f.insumo_id}`} className={`inline-flex items-center gap-1 rounded-md bg-green-50 text-green-800 ${it}`}><Plus className="h-3 w-3" />{f.insumo_nome} <span className="tnum opacity-70">{qtd(f)}</span></span>
      ))}
      {muda.map(({ de, para }) => (
        <span key={`m${para.insumo_id}`} className={`inline-flex items-center gap-1 rounded-md bg-amber-50 text-amber-800 ${it}`}><RefreshCw className="h-3 w-3" />{para.insumo_nome} <span className="tnum opacity-70">{qtd(de)} → {qtd(para)}</span></span>
      ))}
      {sai.map((f) => (
        <span key={`s${f.insumo_id}`} className={`inline-flex items-center gap-1 rounded-md bg-red-50 text-red-700 line-through decoration-red-300 ${it}`}><Minus className="h-3 w-3" />{f.insumo_nome}</span>
      ))}
    </div>
  );
}

/** Variação do CMV "R$ 12,40 → R$ 13,10 (+5,6%)". */
export function CmvDePara({ de, para, className = "" }) {
  const v = variacao(de, para);
  const igual = Math.abs(para - de) < 0.005;
  return (
    <span className={`inline-flex items-center gap-1.5 tnum whitespace-nowrap ${className}`}>
      <span className="text-neutro-500">{brl(de)}</span>
      <ArrowRight className="h-3.5 w-3.5 text-neutro-400" />
      <b className="text-neutro-900">{brl(para)}</b>
      {!igual && v != null && <span className={`rounded-full px-1.5 text-[11px] font-semibold ${para > de ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{pctTexto(v)}</span>}
    </span>
  );
}

/** Prévia de "copiar a ficha de outro produto", antes de aplicar no rascunho. */
export function CopiarPrevia({ origem, fichaAtual, cmvAtual, cmvNovo, maoAtual, onAplicar, onCancelar }) {
  const diff = diffFicha(origem.ficha, fichaAtual);
  const maoMuda = Math.abs((origem.mao_de_obra || 0) - (maoAtual || 0)) >= 0.005;
  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-3 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="copiar-previa">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-neutro-700">Copiar a ficha de <b className="text-neutro-900">{origem.nome}</b></p>
        <CmvDePara de={cmvAtual} para={cmvNovo} className="text-sm" />
      </div>
      <DiffFichaLista diff={diff} />
      {maoMuda && <p className="text-xs text-neutro-600">Mão de obra: {brl(maoAtual)} → <b>{brl(origem.mao_de_obra)}</b></p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar} data-testid="copiar-cancelar"><X className="h-4 w-4" />Cancelar</Button>
        <Button type="button" size="sm" onClick={onAplicar} data-testid="copiar-aplicar"><Check className="h-4 w-4" />Aplicar cópia</Button>
      </div>
      <p className="text-[11px] text-neutro-500">Aplicar só muda o rascunho. Nada é gravado até você salvar.</p>
    </div>
  );
}
