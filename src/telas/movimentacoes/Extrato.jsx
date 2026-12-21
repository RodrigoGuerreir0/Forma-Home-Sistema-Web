import { useEffect, useRef, useState } from "react";
import { ChevronRight, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brl, brl4 } from "@/lib/format";
import { SoEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { tipoInfo, ehBaixaExcluivel, num } from "./tipos";

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function nomeDia(iso) {
  const d = new Date(iso + "T12:00:00");
  return { semana: SEMANA[d.getDay()], dia: `${d.getDate()} de ${MESES[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ` de ${d.getFullYear()}` : ""}` };
}

/** Agrupa as operações (já em ordem de data decrescente) por dia, com entradas e saídas do dia. */
function porDia(ops) {
  const dias = [];
  for (const g of ops) {
    let d = dias[dias.length - 1];
    if (!d || d.data !== g.data) { d = { data: g.data, ops: [], entradas: 0, saidas: 0 }; dias.push(d); }
    d.ops.push(g);
    if (g.valor >= 0) d.entradas += g.valor; else d.saidas -= g.valor;
  }
  return dias;
}

function Detalhe({ g }) {
  return (
    <div className="ml-0 sm:ml-9 mb-3 mt-1 rounded-xl border bg-card text-xs" data-testid={`mov-detalhe-${g.id}`}>
      <div className="hidden sm:grid grid-cols-[1fr_8rem_8rem_7rem] gap-2 border-b px-3 py-1.5 text-neutro-500 font-medium">
        <span>Insumo / componente</span><span className="text-right">Quantidade</span><span className="text-right">Custo unitário</span><span className="text-right">Valor</span>
      </div>
      <ul className="divide-y tnum">
        {g.itens.map((i, k) => {
          const e = entrada(k, { passo: 30, limite: 12, de: "top-2" });
          return (
            <li key={i.id} className={`grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_8rem_8rem_7rem] gap-x-2 gap-y-0.5 px-3 py-1.5 ${e.className}`} style={e.style}>
              <span className="text-neutro-700 min-w-0 truncate" title={i.insumo}>{i.insumo}</span>
              <span className={`text-right ${i.quantidade < 0 ? "text-red-700" : "text-green-700"}`}>{i.quantidade > 0 ? "+" : ""}{num(i.quantidade)} {i.unidade}</span>
              <span className="text-neutro-500 sm:text-right">{brl4(i.custo_unitario)}<span className="sm:hidden"> cada</span></span>
              <span className="text-right">{brl(i.custo_total)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Operacao({ g, aberta, onToggle, onExcluir, i }) {
  const info = tipoInfo(g.tipo);
  const Icon = info.icone;
  const [montado, setMontado] = useState(aberta);
  useEffect(() => { if (aberta) setMontado(true); }, [aberta]);
  const titulo = g.produtos.length
    ? g.produtos.map((p) => `${num(p.quantidade)}× ${p.nome}`).join(" + ")
    : g.itens.length === 1 ? g.itens[0].insumo : `${g.itens.length} insumos`;
  const e = entrada(i, { passo: 25, limite: 15 });
  return (
    <li className={`border-b last:border-0 ${e.className}`} style={e.style} data-testid={`mov-op-${g.id}`}>
      <div role="button" tabIndex={0} aria-expanded={aberta} onClick={onToggle}
        onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onToggle(); } }}
        className={`flex items-center gap-2 sm:gap-3 px-3 py-2.5 cursor-pointer transition-colors hover:bg-neutro-50/70 focus-visible:outline-none focus-visible:bg-brand-50/50 ${aberta ? "bg-neutro-50/70" : ""}`}>
        <ChevronRight className={`h-4 w-4 shrink-0 text-neutro-400 transition-transform duration-300 ${aberta ? "rotate-90" : ""}`} />
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap sm:w-[170px] sm:shrink-0 ${info.chip}`}>
            {Icon && <Icon className="h-3 w-3" />}{g.tipo === "baixa_manual" || g.tipo === "ajuste" ? g.motivo_nome : g.tipo_nome}
          </span>
          <div className="min-w-0 mt-1 sm:mt-0 sm:flex-1">
            <div className="text-sm text-neutro-900 truncate" title={titulo}>{titulo}</div>
            <div className="text-xs text-neutro-500 truncate">{[g.documento, g.parceiro, `${g.itens.length} ${g.itens.length === 1 ? "item" : "itens"}`].filter(Boolean).join(" · ")}</div>
          </div>
        </div>
        <span className={`shrink-0 text-right text-sm tnum font-semibold whitespace-nowrap ${g.valor >= 0 ? "text-green-700" : "text-neutro-900"}`}>
          {g.valor >= 0 ? "+" : "−"}{brl(Math.abs(g.valor))}
        </span>
        <span className="w-8 shrink-0 text-right" onClick={(ev) => ev.stopPropagation()}>
          {ehBaixaExcluivel(g) && (
            <SoEdicao>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" title="Excluir baixa e devolver ao estoque"
                onClick={() => onExcluir(g)} data-testid={`mov-excluir-${g.id}`}><Trash2 className="h-4 w-4" /></Button>
            </SoEdicao>
          )}
        </span>
      </div>
      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out px-3 ${aberta ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">{montado && <Detalhe g={g} />}</div>
      </div>
    </li>
  );
}

/** Extrato por dia: cabeçalho fixo com entradas e saídas do dia; carrega mais sozinho ao chegar no fim. */
export function Extrato({ ops, total, aberta, onAbrir, onExcluir, onMais, carregandoMais }) {
  const fim = useRef(null);
  const mais = useRef(onMais);
  mais.current = onMais;
  const falta = total > ops.length;
  useEffect(() => {
    if (!falta || !fim.current || typeof IntersectionObserver === "undefined") return;
    const ob = new IntersectionObserver(([e]) => { if (e.isIntersecting) mais.current(); }, { rootMargin: "400px 0px" });
    ob.observe(fim.current);
    return () => ob.disconnect();
  }, [falta, ops.length]);
  const dias = porDia(ops);
  let n = 0;
  return (
    <div data-testid="tabela-operacoes">
      {dias.map((d) => {
        const { semana, dia } = nomeDia(d.data);
        return (
          <section key={d.data} className="rounded-2xl border bg-card mb-3" data-testid={`mov-dia-${d.data}`}>
            <header className="sticky top-14 md:top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl border-b bg-neutro-50/95 px-3 sm:px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-neutro-50/80">
              <div className="min-w-0">
                <span className="text-sm font-semibold text-neutro-900 capitalize">{semana}</span>
                <span className="ml-1.5 text-sm text-neutro-500">{dia}</span>
              </div>
              <div className="flex items-center gap-3 text-xs tnum whitespace-nowrap">
                {d.entradas > 0 && <span className="text-green-700 font-semibold" data-testid={`mov-dia-entradas-${d.data}`}>+{brl(d.entradas)}</span>}
                {d.saidas > 0 && <span className="text-neutro-700 font-semibold" data-testid={`mov-dia-saidas-${d.data}`}>−{brl(d.saidas)}</span>}
                <span className="hidden sm:inline text-neutro-400">{d.ops.length} {d.ops.length === 1 ? "operação" : "operações"}</span>
              </div>
            </header>
            <ul>
              {d.ops.map((g) => <Operacao key={g.id} g={g} i={n++} aberta={aberta === g.id} onToggle={() => onAbrir(aberta === g.id ? null : g.id)} onExcluir={onExcluir} />)}
            </ul>
          </section>
        );
      })}
      <div ref={fim} className="flex items-center justify-between gap-3 px-1 py-2 text-sm text-neutro-500" data-testid="mov-rodape">
        <span>Mostrando {num(ops.length, 0)} de {num(total, 0)} operações</span>
        {falta && (
          <Button variant="outline" size="sm" onClick={() => onMais()} disabled={carregandoMais} data-testid="mov-mostrar-mais">
            {carregandoMais ? <><Loader2 className="h-4 w-4 animate-spin" />Carregando...</> : "Mostrar mais"}
          </Button>
        )}
      </div>
    </div>
  );
}
