import { useRef, useState } from "react";
import { Check, ChevronRight, Eye, Link2, Loader2, MoreHorizontal, Paperclip, Pencil, Sparkles, Trash2, Undo2, Wallet, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Contador } from "@/components/Contador";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { entrada, MOLA_SUAVE } from "@/lib/movimento";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { rolandoAoTopo } from "@/telas/financeiro/cartoes/util";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const maisDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export const SITUACAO = {
  vencida: ["Vencida", "bg-red-50 text-red-800 border-red-200", "bg-red-500"],
  hoje: ["Vence hoje", "bg-amber-50 text-amber-800 border-amber-300", "bg-amber-500"],
  a_vencer: ["A vencer", "bg-neutro-100 text-neutro-700 border-neutro-300", "bg-brand-400"],
  paga: ["Paga", "bg-green-50 text-green-800 border-green-200", "bg-green-500"],
  conciliada: ["Conciliada", "bg-green-100 text-green-900 border-green-300", "bg-green-600"],
};

const GRUPOS = [
  ["vencidas", "Vencidas", "text-red-700"],
  ["hoje", "Hoje", "text-amber-700"],
  ["semana", "Próximos 7 dias", "text-neutro-800"],
  ["depois", "Depois", "text-neutro-800"],
  ["pagas", "Pagas", "text-green-700"],
];

/** Separa as contas em Vencidas / Hoje / Semana / Depois / Pagas. */
export function agrupar(contas) {
  const h = hojeISO();
  const sete = maisDias(h, 7);
  const g = { vencidas: [], hoje: [], semana: [], depois: [], pagas: [] };
  for (const c of contas) {
    if (c.status === "paga") g.pagas.push(c);
    else if (c.situacao === "vencida") g.vencidas.push(c);
    else if (c.situacao === "hoje") g.hoje.push(c);
    else if (c.vencimento <= sete) g.semana.push(c);
    else g.depois.push(c);
  }
  g.pagas.sort((a, b) => ((b.data_pagamento || b.vencimento) > (a.data_pagamento || a.vencimento) ? 1 : -1));
  return GRUPOS.map(([chave, titulo, cor]) => ({ chave, titulo, cor, contas: g[chave] })).filter((x) => x.contas.length);
}

function Selos({ c }) {
  return (
    <span className="flex flex-wrap gap-1 mt-0.5">
      {c.origem === "recorrente" && <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200" data-testid={`conta-selo-recorrente-${c.id}`}>Recorrente</Badge>}
      {c.origem === "fatura" && <Badge variant="outline" className="bg-violet-50 text-violet-800 border-violet-200">Fatura cartão</Badge>}
      {c.valor_estimado && c.status !== "paga" && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`conta-selo-estimado-${c.id}`}>Valor estimado</Badge>}
    </span>
  );
}

/** Menu "…" com as ações que não são Pagar. */
function MenuAcoes({ c, onAcao }) {
  const podeEditar = useEdicao();
  const [aberto, setAberto] = useState(false);
  const fatura = c.origem === "fatura";
  const paga = c.status === "paga";
  const itens = [
    (podeEditar || c.anexos_qtd > 0) && ["anexos", Paperclip, c.anexos_qtd ? `Anexos (${c.anexos_qtd})` : "Anexar PDF"],
    !podeEditar && !fatura && ["detalhes", Eye, "Detalhes"],
    podeEditar && paga && !c.lancamento_id && ["vincular", Link2, "Vincular ao extrato"],
    podeEditar && paga && c.lancamento_id && ["desvincular", X, "Desvincular do extrato"],
    podeEditar && paga && ["desfazer", Undo2, "Desfazer pagamento"],
    podeEditar && !fatura && ["editar", Pencil, "Editar"],
    podeEditar && !fatura && ["excluir", Trash2, "Excluir", true],
  ].filter(Boolean);
  if (!itens.length) return <span className="w-8" />;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-neutro-500" aria-label="Mais ações" data-testid={`conta-menu-${c.id}`}><MoreHorizontal className="h-4 w-4" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1">
        {itens.map(([acao, Ic, rotulo, perigo]) => (
          <button key={acao} type="button" onClick={() => { setAberto(false); onAcao(acao, c); }} data-testid={acao === "anexos" ? `conta-anexos-${c.id}` : `conta-${acao}-${c.id}`}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-left transition-colors ${perigo ? "text-red-700 hover:bg-red-50" : "text-neutro-700 hover:bg-neutro-100"}`}>
            <Ic className="h-4 w-4" />{rotulo}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** Uma conta: data grande, descrição, valor, sugestão do extrato e só "Pagar" à vista. */
function ContaItem({ c, onAcao, onPagar1, estado, anim }) {
  const podeEditar = useEdicao();
  const [rot, cls, barra] = SITUACAO[c.situacao];
  const paga = c.status === "paga";
  const [, mes, dia] = c.vencimento.split("-");
  const sug = !paga && c.sugestao_extrato;
  const pagando = estado === "pagando";
  const pagou = estado === "pagou";
  return (
    <div className={`grid transition-[grid-template-rows,opacity] duration-500 ${pagou ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}
      style={{ transitionTimingFunction: MOLA_SUAVE, transitionDelay: pagou ? "650ms" : "0ms" }}>
      <div className="overflow-hidden">
        <div data-testid={`conta-row-${c.id}`} data-situacao={c.situacao}
          className={`relative flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 sm:px-4 py-3 transition-colors duration-300 ${pagou ? "bg-green-50" : "hover:bg-neutro-50/60"} ${anim?.className || ""}`} style={anim?.style}>
          <span className={`absolute left-0 top-2 bottom-2 w-1 rounded-r-full ${pagou ? "bg-green-500" : barra}`} aria-hidden />
          {/* data */}
          <div className={`grid place-items-center h-11 w-11 shrink-0 rounded-xl text-center leading-none ${c.situacao === "vencida" ? "bg-red-50 text-red-700" : c.situacao === "hoje" ? "bg-amber-50 text-amber-800" : paga ? "bg-green-50 text-green-800" : "bg-neutro-100 text-neutro-700"}`}
            title={`Vencimento ${dataBR(c.vencimento)}`}>
            <span><span className="block text-base font-bold tnum">{dia}</span><span className="block text-[10px] uppercase">{MESES[Number(mes) - 1]}</span></span>
          </div>
          {/* descrição */}
          <div className="min-w-0 flex-1 basis-40">
            <div className="text-sm font-medium text-neutro-900 break-words">{c.descricao}</div>
            <div className="text-xs text-neutro-500 truncate">{[c.fornecedor, c.categoria_nome].filter(Boolean).join(" · ") || "Sem categoria"}</div>
            <Selos c={c} />
            {paga && (
              <div className="text-xs text-neutro-500 mt-0.5">
                Paga em {dataBR(c.data_pagamento)}
                {c.lancamento && <span title={c.lancamento.descricao}> · extrato {dataBR(c.lancamento.data)} · {brl(c.lancamento.valor)}</span>}
              </div>
            )}
          </div>
          {/* valor e situação */}
          <div className="text-right ml-auto">
            <div className="tnum text-sm font-semibold text-neutro-900 whitespace-nowrap">{brl(paga ? c.valor_pago : c.valor)}</div>
            {paga && Math.abs((c.valor_pago || 0) - c.valor) >= 0.005 && <div className="text-[11px] text-neutro-500">conta: {brl(c.valor)}</div>}
            <Badge variant="outline" className={`mt-0.5 px-1.5 py-0 text-[10px] ${pagou ? SITUACAO.paga[1] : cls}`} data-testid={`conta-status-${c.id}`}>{pagou ? "Paga" : rot}</Badge>
          </div>
          {/* ações */}
          <div className="flex items-center gap-1 w-full sm:w-auto justify-end">
            {c.anexos_qtd > 0 && (
              <button type="button" onClick={() => onAcao("anexos", c)} title={`${c.anexos_qtd} PDF(s) anexado(s)`} className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50" data-testid={`conta-clipe-${c.id}`}>
                <Paperclip className="h-3.5 w-3.5" />{c.anexos_qtd}
              </button>
            )}
            {podeEditar && !paga && !pagou && (
              <Button size="sm" variant="outline" className="h-8 border-brand-200 text-brand-700 hover:bg-brand-50 hover:text-brand-800" disabled={pagando}
                onClick={() => onAcao("pagar", c)} data-testid={`conta-pagar-${c.id}`}><Wallet className="h-3.5 w-3.5" />Pagar</Button>
            )}
            <MenuAcoes c={c} onAcao={onAcao} />
          </div>
          {/* sugestão do extrato: pagar e conciliar num clique */}
          {sug && !pagou && (
            <div className="w-full sm:pl-14 animate-in fade-in slide-in-from-top-2 duration-300">
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50/70 px-2.5 py-1.5 text-xs text-brand-900" data-testid={`conta-sugestao-${c.id}`}>
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span className="min-w-0 flex-1" title={sug.descricao}>Achei no extrato <b className="tnum">{dataBR(sug.data).slice(0, 5)}</b>{sug.conta_nome ? <> · <b>{sug.conta_nome}</b></> : null} <span className="text-brand-700/80 truncate">· {String(sug.descricao).slice(0, 48)}</span></span>
                {podeEditar && (
                  <Button size="sm" className="h-7 px-2.5 text-xs" disabled={pagando} onClick={() => onPagar1(c)} data-testid={`conta-pagar-1clique-${c.id}`}>
                    {pagando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Pagar e conciliar
                  </Button>
                )}
              </div>
            </div>
          )}
          {/* selo de pago (animação) */}
          {pagou && (
            <span className="absolute inset-0 grid place-items-center bg-green-50/80 pointer-events-none" aria-live="polite">
              <span className="inline-flex items-center gap-2 rounded-full bg-green-600 px-3 py-1.5 text-sm font-semibold text-white shadow-lg shadow-green-600/30 animate-in zoom-in-50 spin-in-12 duration-500">
                <Check className="h-4 w-4" />Paga
              </span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Lista em grupos (Vencidas / Hoje / Semana / Depois / Pagas). estados: { [id]: "pagando" | "pagou" } para a animação do pagamento.
 * pagasFechadas: o grupo Pagas começa recolhido (quando vem só como histórico recente).
 */
export function ListaContas({ contas, onAcao, onPagar1, estados, pagasFechadas }) {
  const grupos = agrupar(contas);
  const [fechados, setFechados] = useState(() => new Set(pagasFechadas ? ["pagas"] : []));
  const alternar = (k) => setFechados((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return (
    <div className="space-y-4" data-testid="contas-tabela">
      {grupos.map((g, k) => (
        <GrupoContas key={g.chave} g={g} fechado={fechados.has(g.chave)} onAlternar={() => alternar(g.chave)} base={k * 4}
          onAcao={onAcao} onPagar1={onPagar1} estados={estados} />
      ))}
    </div>
  );
}

/** Um grupo (Vencidas, Hoje...) com paginação própria: o total do cabeçalho soma o grupo inteiro; as linhas são as da página. */
function GrupoContas({ g, fechado, onAlternar, base, onAcao, onPagar1, estados }) {
  const ref = useRef(null);
  const pagBase = usePaginacao(g.contas, { chave: `fin.contas.${g.chave}`, padrao: 25 });
  const pag = rolandoAoTopo(pagBase, ref);
  const total = g.contas.reduce((s, c) => s + (c.status === "paga" ? c.valor_pago || 0 : c.valor), 0);
  // o rodapé só aparece quando o grupo passa de 10 (a menor opção) ou da quantidade escolhida
  const comRodape = g.contas.length > Math.min(10, pag.tamanho);
  return (
    <section ref={ref} className="scroll-mt-20 rounded-2xl border bg-card overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid={`contas-grupo-${g.chave}`}>
      <button type="button" onClick={onAlternar} aria-expanded={!fechado}
        className="flex w-full items-center gap-2 border-b bg-neutro-50/70 px-3 sm:px-4 py-2.5 text-left hover:bg-neutro-50">
        <ChevronRight className={`h-4 w-4 text-neutro-400 transition-transform duration-300 ${fechado ? "" : "rotate-90"}`} />
        <span className={`text-sm font-semibold ${g.cor}`}>{g.titulo}</span>
        <span className="rounded-full bg-white px-2 text-xs font-semibold text-neutro-600 ring-1 ring-neutro-200 tnum">{g.contas.length}</span>
        <span className="ml-auto text-sm font-semibold text-neutro-900"><Contador valor={total} formato={brl} /></span>
      </button>
      {!fechado && pag.visiveis.map((c, i) => <ContaItem key={c.id} c={c} onAcao={onAcao} onPagar1={onPagar1} estado={estados[c.id]} anim={entrada(base + i, { passo: 25, limite: 18 })} />)}
      {!fechado && comRodape && <div className="-mt-px px-3 sm:px-4 pb-3"><Paginacao pag={pag} rotulo="contas" testid={`contas-grupo-${g.chave}-paginacao`} /></div>}
    </section>
  );
}
