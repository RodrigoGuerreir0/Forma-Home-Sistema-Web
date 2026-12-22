"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MOLA } from "@/lib/movimento";

// Quantos itens por página: atalhos fixos + campo para digitar qualquer número.
export const TAMANHOS = [10, 25, 50, 100];
const MAX = 1000;
const LS = "fh-pag:";

function lerTamanho(chave, padrao) {
  try {
    const n = Number(localStorage.getItem(LS + chave));
    return n >= 1 && n <= MAX ? n : padrao;
  } catch { return padrao; }
}

/**
 * Paginação no navegador para qualquer lista ou tabela.
 *   const pag = usePaginacao(itensFiltrados, { chave: "insumos" });
 *   pag.visiveis.map(...)   e embaixo   <Paginacao pag={pag} rotulo="insumos" />
 * A quantidade por página fica guardada no navegador por tabela (chave). Volta para a 1ª página quando a lista muda de tamanho
 * (filtro, busca). Para listas paginadas no servidor, use só <Paginacao> com total/pagina/tamanho controlados por fora.
 */
export function usePaginacao(itens, { chave, padrao = 25, reiniciarCom } = {}) {
  const lista = itens || [];
  const [tamanho, setTam] = useState(padrao);
  const [pagina, setPagina] = useState(1);
  useEffect(() => { if (chave) setTam(lerTamanho(chave, padrao)); }, [chave, padrao]);
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / tamanho));
  // Volta para a 1ª página quando a lista muda de verdade (filtro, busca). Se só saiu ou entrou 1 item
  // (pagou uma conta, apagou uma linha), fica na mesma página. Com reiniciarCom, volta só quando esses valores mudam.
  const anterior = useRef(total);
  const chaveReinicio = reiniciarCom ? JSON.stringify(reiniciarCom) : null;
  const reinicioAnterior = useRef(chaveReinicio);
  useEffect(() => {
    const delta = Math.abs(total - anterior.current);
    anterior.current = total;
    if (reiniciarCom) {
      if (reinicioAnterior.current !== chaveReinicio) { reinicioAnterior.current = chaveReinicio; setPagina(1); }
    } else if (delta > 1) setPagina(1);
  }, [total, chaveReinicio]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (pagina > paginas) setPagina(paginas); }, [pagina, paginas]);
  const setTamanho = (n) => {
    const v = Math.min(MAX, Math.max(1, Math.round(Number(n) || padrao)));
    setTam(v); setPagina(1);
    if (chave) try { localStorage.setItem(LS + chave, String(v)); } catch {}
  };
  const ini = (Math.min(pagina, paginas) - 1) * tamanho;
  const visiveis = useMemo(() => lista.slice(ini, ini + tamanho), [lista, ini, tamanho]);
  return { visiveis, total, pagina: Math.min(pagina, paginas), paginas, tamanho, setPagina, setTamanho, inicio: ini };
}

/** Números de página com reticências: 1 … 4 5 6 … 20 */
function faixa(p, n) {
  if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
  const r = new Set([1, n, p - 1, p, p + 1]);
  if (p <= 3) [2, 3, 4].forEach((x) => r.add(x));
  if (p >= n - 2) [n - 3, n - 2, n - 1].forEach((x) => r.add(x));
  const ord = [...r].filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);
  const out = [];
  ord.forEach((x, i) => { if (i && x - ord[i - 1] > 1) out.push("…" + x); out.push(x); });
  return out;
}

/**
 * Rodapé de paginação: "Mostrando 1–25 de 340", itens por página (10 / 25 / 50 / 100 / digitar) e páginas.
 * pag: o retorno de usePaginacao, ou { total, pagina, paginas, tamanho, setPagina, setTamanho } controlado por fora.
 * Esconde as páginas quando tudo cabe numa só, mas mantém o seletor (para a pessoa poder diminuir).
 */
export function Paginacao({ pag, rotulo = "itens", testid = "paginacao", className = "" }) {
  const { total, pagina, paginas, tamanho, setPagina, setTamanho } = pag;
  const [outro, setOutro] = useState("");
  const [editando, setEditando] = useState(false);
  const caixa = useRef(null);
  const [pilula, setPilula] = useState(null);
  const fixo = TAMANHOS.includes(tamanho);

  useEffect(() => {
    const el = caixa.current?.querySelector('[aria-checked="true"]');
    setPilula(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [tamanho, editando]);

  if (!total) return null;
  const ini = (pagina - 1) * tamanho + 1;
  const fim = Math.min(total, pagina * tamanho);
  const aplicarOutro = () => {
    const n = Number(String(outro).replace(/\D/g, ""));
    if (n >= 1) setTamanho(n);
    setEditando(false); setOutro("");
  };
  const botao = "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-sm font-semibold tnum transition-colors";

  return (
    <div data-testid={testid} className={`flex flex-col gap-3 border-t px-1 pt-3 text-sm sm:flex-row sm:items-center sm:justify-between ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-neutro-500" data-testid={`${testid}-resumo`}>
          Mostrando <b className="font-semibold text-neutro-800 tnum">{ini}–{fim}</b> de <b className="font-semibold text-neutro-800 tnum">{total.toLocaleString("pt-BR")}</b> {rotulo}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutro-400">Por página</span>
          <div ref={caixa} role="radiogroup" aria-label="Itens por página" className="relative flex rounded-lg bg-neutro-100 p-0.5">
            {pilula && (
              <span aria-hidden className="absolute top-0.5 bottom-0.5 left-0 rounded-md bg-white shadow-sm transition-all duration-300"
                style={{ width: pilula.w, transform: `translateX(${pilula.x}px)`, transitionTimingFunction: MOLA }} />
            )}
            {TAMANHOS.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={!editando && tamanho === n} onClick={() => { setEditando(false); setTamanho(n); }}
                data-testid={`${testid}-tamanho-${n}`}
                className={`relative z-10 h-7 rounded-md px-2.5 text-xs font-semibold tnum transition-colors ${!editando && tamanho === n ? "text-neutro-900" : "text-neutro-500 hover:text-neutro-800"}`}>{n}</button>
            ))}
            {editando ? (
              <input autoFocus inputMode="numeric" value={outro} onChange={(e) => setOutro(e.target.value.replace(/\D/g, "").slice(0, 4))}
                onKeyDown={(e) => { if (e.key === "Enter") aplicarOutro(); if (e.key === "Escape") { setEditando(false); setOutro(""); } }}
                onBlur={aplicarOutro} placeholder="Qtd" aria-label="Quantos por página" data-testid={`${testid}-outro-campo`}
                className="relative z-10 ml-0.5 h-7 w-14 rounded-md border border-brand-300 bg-white px-1.5 text-center text-xs font-semibold tnum outline-none" />
            ) : (
              <button type="button" role="radio" aria-checked={!fixo} onClick={() => { setOutro(fixo ? "" : String(tamanho)); setEditando(true); }}
                data-testid={`${testid}-outro`} title="Digitar quantos por página"
                className={`relative z-10 h-7 rounded-md px-2.5 text-xs font-semibold tnum transition-colors ${!fixo ? "text-neutro-900" : "text-neutro-500 hover:text-neutro-800"}`}>{fixo ? "Outro" : tamanho}</button>
            )}
          </div>
        </div>
      </div>
      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex items-center gap-1 self-end sm:self-auto">
          <button type="button" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior" data-testid={`${testid}-anterior`}
            className={`${botao} text-neutro-600 hover:bg-neutro-100 disabled:opacity-30 disabled:hover:bg-transparent`}><ChevronLeft className="h-4 w-4" /></button>
          {faixa(pagina, paginas).map((x) => typeof x === "string"
            ? <span key={x} className="px-1 text-neutro-400">…</span>
            : (
              <button key={x} type="button" onClick={() => setPagina(x)} aria-current={x === pagina ? "page" : undefined} data-testid={`${testid}-pagina-${x}`}
                className={`${botao} ${x === pagina ? "bg-lateral text-white" : "text-neutro-600 hover:bg-neutro-100"} ${Math.abs(x - pagina) > 1 && x !== 1 && x !== paginas ? "hidden sm:grid" : ""}`}>{x}</button>
            ))}
          <button type="button" onClick={() => setPagina(pagina + 1)} disabled={pagina >= paginas} aria-label="Próxima página" data-testid={`${testid}-proxima`}
            className={`${botao} text-neutro-600 hover:bg-neutro-100 disabled:opacity-30 disabled:hover:bg-transparent`}><ChevronRight className="h-4 w-4" /></button>
        </nav>
      )}
    </div>
  );
}
