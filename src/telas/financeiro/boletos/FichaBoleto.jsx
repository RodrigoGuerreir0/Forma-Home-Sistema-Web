import { forwardRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Barcode, CalendarPlus, Check, CheckCheck, Copy, EyeOff, FileText, Link2, Loader2, PenLine, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { criarCategoria } from "@/lib/categorias";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { MOLA_SUAVE } from "@/lib/movimento";
import { SEM } from "@/telas/financeiro/boletos/DialogosBoleto";

const fmtDoc = (d) => (d?.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d?.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : d || "");

function Prazo({ b }) {
  if (!b.vencimento) return <span className="text-xs text-neutro-400">sem data</span>;
  const n = b.dias;
  const pendente = b.status === "pendente";
  const tom = !pendente ? "bg-neutro-100 text-neutro-600" : n < 0 ? "bg-red-50 text-red-700 ring-1 ring-red-200" : n <= 7 ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-neutro-100 text-neutro-700";
  const txt = n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : n < 0 ? `venceu há ${-n} dia${n === -1 ? "" : "s"}` : `em ${n} dias`;
  return (
    <span className={`inline-flex flex-col items-center justify-center rounded-xl px-2.5 py-1.5 leading-tight ${tom}`}>
      <span className="text-sm font-bold tnum">{dataBR(b.vencimento).slice(0, 5)}</span>
      {pendente && <span className="text-[10px] font-medium whitespace-nowrap">{txt}</span>}
    </span>
  );
}

function Origem({ b }) {
  if (b.origem === "nfe") {
    return (
      <Link href={`/fiscal/notas?busca=${b.numero_nf}`} className="inline-flex items-center gap-1 text-xs text-neutro-600 hover:text-brand-700" title="Parcela que veio dentro da NF-e">
        <FileText className="h-3.5 w-3.5" /> NF-e {b.numero_nf}{b.parcela ? ` · ${b.parcela}` : ""}
      </Link>
    );
  }
  return <span className="inline-flex items-center gap-1 text-xs text-neutro-600"><Barcode className="h-3.5 w-3.5" />{b.origem === "arquivo" ? "DDA do banco" : "Incluído à mão"}</span>;
}

function CopiarLinha({ linha, formatada }) {
  const [ok, setOk] = useState(false);
  if (!linha) return <span className="text-xs text-neutro-400" title="A NF-e informa só a parcela. A linha digitável aparece quando você importa a lista do DDA ou inclui o boleto.">sem linha digitável</span>;
  const copiar = async (e) => {
    e.stopPropagation();
    try { await navigator.clipboard.writeText(linha); setOk(true); setTimeout(() => setOk(false), 1500); } catch { toast.error("Não foi possível copiar"); }
  };
  return (
    <button type="button" onClick={copiar} className="group flex items-center gap-1.5 text-left text-[11px] font-mono text-neutro-600 hover:text-neutro-900 min-w-0 max-w-full" title="Copiar linha digitável">
      <span className="truncate">{formatada}</span>
      {ok ? <Check className="h-3.5 w-3.5 text-green-600 shrink-0 animate-in zoom-in-50" /> : <Copy className="h-3.5 w-3.5 text-neutro-400 group-hover:text-neutro-700 shrink-0" />}
    </button>
  );
}

const Tecla = ({ children }) => <kbd className="hidden sm:inline-grid place-items-center h-4 min-w-4 rounded bg-black/10 px-1 text-[10px] font-bold">{children}</kbd>;

/**
 * Ficha de um boleto na caixa de entrada. Pendente: escolhe a categoria (últimas usadas para o beneficiário primeiro)
 * e resolve com Lançar (L), Já pago (V) ou Ignorar (I).
 */
export const FichaBoleto = forwardRef(function FichaBoleto({ b, foco, saindo, ocupado, categoria, nomesCat, opcoesCat, onFocar, onCategoria, onLancar, onJaPago, onIgnorar, onEditar, onRestaurar, anim }, ref) {
  const podeEditar = useEdicao();
  const pendente = b.status === "pendente";
  const sugeridas = b.categorias_sugeridas || [];
  const cat = categoria ?? sugeridas[0] ?? SEM;
  const jaPagoTexto = b.sugestao?.tipo === "conta" ? "Ligar à conta" : "Já pago";
  return (
    <div className={`grid transition-[grid-template-rows,opacity,transform] duration-500 ${saindo ? "grid-rows-[0fr] opacity-0 translate-x-6" : "grid-rows-[1fr] opacity-100"}`}
      style={{ transitionTimingFunction: MOLA_SUAVE }}>
      <div className="overflow-hidden">
        <article ref={ref} tabIndex={-1} onClick={onFocar} data-testid={`boleto-${b.id}`} data-foco={foco ? "1" : undefined} data-status={b.status}
          className={`relative mb-2.5 rounded-2xl border bg-card p-3 sm:p-4 outline-none transition-all duration-300 ${foco ? "ring-2 ring-brand-500 shadow-lg shadow-brand-600/10 border-brand-300" : "hover:border-neutro-300"} ${anim?.className || ""}`}
          style={anim?.style}>
          <div className="flex items-start gap-3">
            <Prazo b={b} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-neutro-900 truncate" title={b.beneficiario}>{b.beneficiario || b.banco || "—"}</div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                    {b.beneficiario_cnpj && <span className="text-xs text-neutro-500 tnum">{fmtDoc(b.beneficiario_cnpj)}</span>}
                    <Origem b={b} />
                    {b.banco && b.beneficiario && <span className="text-xs text-neutro-400">{b.banco}</span>}
                  </div>
                </div>
                <div className="text-lg font-bold tnum text-neutro-900 whitespace-nowrap">{brl(b.valor)}</div>
              </div>
              <div className="mt-1 min-w-0"><CopiarLinha linha={b.linha_digitavel} formatada={b.linha_formatada} /></div>
              {b.observacao && b.status === "ignorado" && <div className="text-xs text-neutro-400 mt-0.5">{b.observacao}</div>}
            </div>
          </div>

          {pendente && b.sugestao && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs text-brand-900" title={b.sugestao.descricao} data-testid={`boleto-sugestao-${b.id}`}>
              <Sparkles className="h-3.5 w-3.5 mt-px shrink-0 text-brand-600" />
              {b.sugestao.tipo === "conta"
                ? <span>Parece ser a conta <b>{b.sugestao.descricao}</b> ({dataBR(b.sugestao.vencimento)}).</span>
                : <span>Parece já pago em {dataBR(b.sugestao.data)} (extrato: {String(b.sugestao.descricao).slice(0, 40)}).</span>}
            </div>
          )}

          {pendente && (podeEditar ? (
            <div className="mt-3 space-y-2.5" onClick={(e) => e.stopPropagation()}>
              {/* categoria: últimas usadas para este beneficiário */}
              <div className="flex flex-wrap items-center gap-1.5">
                {sugeridas.map((id) => (
                  <button key={id} type="button" onClick={() => onCategoria(id)} data-testid={`boleto-cat-${b.id}-${id}`}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-all duration-200 active:scale-95 ${cat === id ? "bg-brand-600 border-brand-600 text-white shadow-sm shadow-brand-600/30" : "bg-white text-neutro-700 hover:border-brand-300"}`}>
                    {nomesCat[id] || "Categoria"}
                  </button>
                ))}
                <div className="min-w-[180px] flex-1 sm:flex-none sm:w-60">
                  <SelectBusca onCriar={criarCategoria} value={cat} onChange={onCategoria} opcoes={opcoesCat} busca="Pesquisar classificação..." quebrar
                    className="bg-white h-8 min-h-8 py-1 text-xs" testid={`boleto-categoria-${b.id}`} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" className="h-8" disabled={ocupado} onClick={() => onLancar(cat)} data-testid={`lancar-${b.id}`}>
                  {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarPlus className="h-3.5 w-3.5" />}Lançar <Tecla>L</Tecla>
                </Button>
                <Button size="sm" variant="outline" className="h-8" disabled={ocupado} onClick={onJaPago} data-testid={`ja-pago-${b.id}`}
                  title={b.sugestao?.tipo === "conta" ? "Liga o boleto à conta a pagar que já existe" : "Tira da lista: o boleto já foi pago"}>
                  {b.sugestao?.tipo === "conta" ? <Link2 className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}{jaPagoTexto} <Tecla>V</Tecla>
                </Button>
                <Button size="sm" variant="ghost" className="h-8 text-neutro-500" disabled={ocupado} title="Ignorar (cancelado ou não é da empresa)" onClick={onIgnorar} data-testid={`ignorar-${b.id}`}>
                  <EyeOff className="h-3.5 w-3.5" />Ignorar <Tecla>I</Tecla>
                </Button>
                <Button size="sm" variant="ghost" className="h-8 text-neutro-500 sm:ml-auto" disabled={ocupado} onClick={onEditar} data-testid={`lancar-editar-${b.id}`} title="Mudar descrição, vencimento ou valor antes de lançar">
                  <PenLine className="h-3.5 w-3.5" />Editar e lançar
                </Button>
              </div>
            </div>
          ) : <div className="mt-2 text-xs text-neutro-500">A lançar</div>)}

          {b.status === "lancado" && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <Link href="/financeiro/contas-pagar" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                <Link2 className="h-3.5 w-3.5" />{b.conta?.descricao || "Conta a pagar"}
              </Link>
              <span className="text-neutro-500">
                {b.conta?.status === "paga" ? `Pago em ${dataBR(b.conta.data_pagamento)}` : b.conta ? "Em aberto no contas a pagar" : "A conta foi apagada"}
              </span>
              {podeEditar && <button type="button" className="text-neutro-400 hover:text-neutro-700 inline-flex items-center gap-1" onClick={onRestaurar} data-testid={`restaurar-${b.id}`}>
                <RotateCcw className="h-3 w-3" />Desfazer ligação
              </button>}
            </div>
          )}
          {b.status === "ignorado" && (podeEditar ? (
            <Button size="sm" variant="outline" className="mt-2 h-8" onClick={onRestaurar} data-testid={`restaurar-${b.id}`}>
              <RotateCcw className="h-3.5 w-3.5" />Voltar para a lista
            </Button>
          ) : <div className="mt-2 text-xs text-neutro-500">Ignorado</div>)}
        </article>
      </div>
    </div>
  );
});
