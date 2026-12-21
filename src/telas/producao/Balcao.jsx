import { useMemo, useState } from "react";
import { Minus, X, Layers, Hand, List, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { PillSelect } from "@/components/PillSelect";
import { EstadoVazio } from "@/components/Estado";
import { entrada, MOLA } from "@/lib/movimento";
import { num, Bolinha, BarraSaldo, somarNaLinha, useLocal } from "./comum";

const PASSOS = [1, 5, 10];

/** Modo da tela de lançar/baixar: "balcao" (toque) ou "lista" (a de sempre). Celular começa no balcão; a escolha fica lembrada. */
export function useModo() {
  return useLocal("fh.prod.modo", () => (typeof window !== "undefined" && window.innerWidth < 640 ? "balcao" : "lista"));
}

export function SeletorModo({ modo, setModo }) {
  return (
    <PillSelect tamanho="sm" valor={modo} onChange={setModo} rotulo="Jeito de lançar" testid="modo" className="w-full sm:w-64"
      opcoes={[{ valor: "balcao", label: "Balcão de toque", icon: Hand }, { valor: "lista", label: "Lista", icon: List }]} />
  );
}

/** Barra de baixo com o total e o botão de gravar; gruda no rodapé da tela no celular. */
export function RodapeSalvar({ total, rotulo, onSalvar, desabilitado, salvando, testid, aviso }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 -mb-4 sm:-mx-6 sm:-mb-6 mt-2 flex items-center justify-between gap-3 rounded-b-xl border-t bg-card/95 px-4 sm:px-6 py-3 backdrop-blur">
      <div className="min-w-0">
        <span className="text-sm text-neutro-600">Total: <b className="text-lg text-neutro-900"><Contador valor={total} /></b> vaso(s)</span>
        {aviso && <p className="text-xs text-red-600 truncate">{aviso}</p>}
      </div>
      <Button onClick={onSalvar} disabled={desabilitado || salvando} data-testid={testid} className="h-11 px-5 text-base sm:h-10 sm:text-sm">
        {salvando ? "Salvando..." : rotulo}
      </Button>
    </div>
  );
}

/** Busca o último lançamento feito à mão (mesmo lote) do tipo pedido, para repetir. */
export async function ultimoLancamento(api, tipo) {
  const ini = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  const movs = await api("get", "/producao/movimentos", null, { tipo, inicio: ini });
  const primeiro = (movs || []).find((m) => m.responsavel !== "Automático (impressora)" && !String(m.observacao || "").startsWith("Impressão: "));
  if (!primeiro) return null;
  return { ...primeiro, itens: movs.filter((m) => m.lote === primeiro.lote) };
}

export function BotaoRepetir({ onClick, ocupado }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={ocupado} data-testid="repetir-ultimo" title="Preenche com os itens do último lançamento, para conferir e gravar">
      <Repeat className="h-4 w-4" />Repetir último
    </Button>
  );
}

/**
 * Balcão de toque (pensado para o celular da fábrica): fichas de modelo, bolinhas de cor e +1/+5/+10.
 * Cada toque cai na pilha (as mesmas `linhas` do modo lista, então dá para trocar de modo sem perder nada).
 * sel/setSel: modelo e cor escolhidos agora. saldo (só na baixa): Map "modelo|cor" -> qtd.
 */
export function Balcao({ cad, linhas, setLinhas, sel, setSel, saldo, tipo = "entrada" }) {
  const [pulo, setPulo] = useState(0); // muda a cada toque para a pilha "receber" o item
  const modelos = useMemo(() => (cad?.modelos || []).filter((m) => m.ativo), [cad]);
  const cores = useMemo(() => (cad?.cores || []).filter((c) => c.ativo), [cad]);
  const baixa = tipo === "baixa";
  const saldoDe = (m, c) => (saldo ? saldo.get(`${m}|${c}`) || 0 : null);
  const saldoModelo = (m) => (saldo ? cores.reduce((a, c) => a + Math.max(0, saldoDe(m, c.id)), 0) : null);
  const pilha = linhas.filter((l) => l.modelo_id && l.cor_id && Number(l.quantidade) > 0);
  const total = pilha.reduce((a, l) => a + Number(l.quantidade), 0);
  const atual = pilha.find((l) => l.modelo_id === sel.modelo_id && l.cor_id === sel.cor_id);
  const qtdAtual = Number(atual?.quantidade) || 0;
  const pronto = sel.modelo_id && sel.cor_id;
  const nomeModelo = (id) => modelos.find((m) => m.id === id)?.nome || cad?.modelos?.find((m) => m.id === id)?.nome || "?";
  const cor = (id) => cad?.cores?.find((c) => c.id === id);

  const somar = (n) => {
    if (!pronto) return;
    setLinhas((ls) => somarNaLinha(ls, sel.modelo_id, sel.cor_id, n));
    setPulo((p) => p + 1);
  };

  return (
    <div className="space-y-5" data-testid="balcao">
      {/* 1. modelo */}
      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-neutro-500 mb-2">1. Modelo</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {modelos.map((m, i) => {
            const ativo = sel.modelo_id === m.id;
            const s = saldoModelo(m.id);
            const vazio = baixa && !s;
            const e = entrada(i, { passo: 25, limite: 24 });
            return (
              <button key={m.id} type="button" disabled={vazio} onClick={() => setSel({ modelo_id: m.id, cor_id: ativo ? sel.cor_id : "" })}
                data-testid="balcao-modelo" data-id={m.id} aria-pressed={ativo}
                className={`${e.className} min-h-[56px] rounded-2xl border-2 px-3 py-2 text-left transition-all duration-200 active:scale-95 disabled:opacity-40 disabled:active:scale-100
                  ${ativo ? "border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-600/25" : "border-neutro-200 bg-white text-neutro-800 hover:border-brand-300"}`}
                style={{ ...e.style, transitionTimingFunction: MOLA }}>
                <span className="block text-base font-semibold leading-tight">{m.nome}</span>
                {s != null && <span className={`block text-xs tnum ${ativo ? "text-white/80" : "text-neutro-500"}`}>{s ? `${num(s)} em estoque` : "sem estoque"}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. cor */}
      <section className={sel.modelo_id ? "" : "opacity-40 pointer-events-none"} aria-disabled={!sel.modelo_id}>
        <p className="text-xs font-semibold uppercase tracking-wide text-neutro-500 mb-2">2. Cor</p>
        <div className="flex flex-wrap gap-x-3 gap-y-3">
          {cores.map((c) => {
            const ativo = sel.cor_id === c.id;
            const s = sel.modelo_id ? saldoDe(sel.modelo_id, c.id) : null;
            const vazio = baixa && sel.modelo_id && !(s > 0);
            return (
              <button key={c.id} type="button" disabled={!!vazio} onClick={() => setSel((x) => ({ ...x, cor_id: c.id }))}
                data-testid="balcao-cor" data-id={c.id} aria-pressed={ativo}
                className="group flex w-16 flex-col items-center gap-1 disabled:opacity-30">
                <span className={`relative grid h-14 w-14 place-items-center rounded-full border-2 transition-all duration-200 group-active:scale-90
                  ${ativo ? "border-brand-600 ring-4 ring-brand-200 scale-110" : "border-neutro-200"}`} style={{ background: c.hex || "#fff", transitionTimingFunction: MOLA }}>
                  {s != null && s > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[22px] rounded-full bg-neutro-900 px-1 text-[11px] font-bold leading-[20px] text-white tnum">{num(s)}</span>
                  )}
                </span>
                <span className={`w-full truncate text-center text-xs ${ativo ? "font-semibold text-neutro-900" : "text-neutro-600"}`}>{c.nome}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. quantidade */}
      <section className={pronto ? "" : "opacity-40 pointer-events-none"} aria-disabled={!pronto}>
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutro-500">3. Quantidade</p>
          {pronto && (
            <span className="text-sm text-neutro-600 truncate">
              {nomeModelo(sel.modelo_id)} · {cor(sel.cor_id)?.nome}: <b className="text-lg text-neutro-900"><Contador valor={qtdAtual} /></b>
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-2">
          <button type="button" onClick={() => somar(-1)} disabled={!qtdAtual} data-testid="balcao-menos"
            className="h-16 rounded-2xl border-2 border-neutro-200 bg-white text-neutro-600 grid place-items-center active:scale-95 transition-transform disabled:opacity-40" title="Tirar 1">
            <Minus className="h-6 w-6" />
          </button>
          {PASSOS.map((n) => (
            <button key={n} type="button" onClick={() => somar(n)} data-testid={`balcao-mais-${n}`}
              className={`h-16 rounded-2xl text-2xl font-bold tnum text-white shadow-sm active:scale-95 transition-transform ${baixa ? "bg-argila-600 hover:bg-argila-700" : "bg-brand-600 hover:bg-brand-700"}`}>
              +{n}
            </button>
          ))}
        </div>
        {pronto && saldo && <BarraSaldo saldo={saldoDe(sel.modelo_id, sel.cor_id)} pedido={qtdAtual} testid="balcao-saldo" className="mt-3" />}
      </section>

      {/* pilha */}
      <section className="rounded-2xl border bg-neutro-50/70 p-3" data-testid="balcao-pilha">
        <div className="flex items-center justify-between mb-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-neutro-500 flex items-center gap-1.5"><Layers className="h-3.5 w-3.5" />Pilha</p>
          <span key={pulo} className={`text-sm font-semibold text-neutro-900 ${pulo ? "animate-in zoom-in-50 duration-300" : ""}`}>
            <Contador valor={total} /> vaso(s)
          </span>
        </div>
        {!pilha.length ? (
          <EstadoVazio compacto icone={Layers} titulo="Pilha vazia" texto="Escolha modelo e cor e toque em +1, +5 ou +10." testid="balcao-pilha-vazia" />
        ) : (
          <ul className="space-y-1.5">
            {pilha.map((l) => {
              const c = cor(l.cor_id);
              const ativo = l.modelo_id === sel.modelo_id && l.cor_id === sel.cor_id;
              const s = saldoDe(l.modelo_id, l.cor_id);
              return (
                <li key={l.k} className={`rounded-xl border bg-white px-3 py-2 animate-in fade-in slide-in-from-top-4 zoom-in-95 duration-300 ${ativo ? "border-brand-300 ring-1 ring-brand-200" : ""}`}
                  data-testid="balcao-item">
                  <div className="flex items-center gap-2">
                    <button type="button" className="flex flex-1 min-w-0 items-center gap-2 text-left" onClick={() => setSel({ modelo_id: l.modelo_id, cor_id: l.cor_id })}>
                      <Bolinha hex={c?.hex} className="h-4 w-4" />
                      <span className="truncate text-sm font-medium text-neutro-800">{nomeModelo(l.modelo_id)} · {c?.nome || "?"}</span>
                    </button>
                    <span className="text-lg font-bold tnum text-neutro-900">{num(l.quantidade)}</span>
                    <button type="button" className="grid h-9 w-9 place-items-center rounded-lg text-neutro-400 hover:bg-red-50 hover:text-red-600"
                      onClick={() => setLinhas((ls) => somarNaLinha(ls, l.modelo_id, l.cor_id, -Number(l.quantidade)))} title="Tirar da pilha" data-testid="balcao-item-tirar">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {s != null && <BarraSaldo saldo={s} pedido={Number(l.quantidade)} className="mt-1.5" />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
