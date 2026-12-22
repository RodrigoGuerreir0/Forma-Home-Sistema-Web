import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePaginacao } from "@/components/Paginacao";

// Complementos do Financeiro para a paginação de src/components/Paginacao (o rodapé e o "por página" continuam sendo os de lá).

/** Rola suavemente até o topo da tabela quando ela não está à vista (troca de página lá no rodapé). */
export function rolarAoTopo(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  // dentro de janela com rolagem própria, compara com o topo da área que rola; na página, com o topo da tela (descontando o cabeçalho)
  const caixa = el.parentElement?.closest(".overflow-y-auto, .overflow-auto");
  const topo = caixa ? caixa.getBoundingClientRect().top : 64;
  if (r.top < topo || r.top > window.innerHeight - 80) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** usePaginacao + rolagem até o topo da tabela ao trocar de página. Coloque `ref` no contêiner da tabela. */
export function usePaginacaoRolando(itens, opcoes) {
  const ref = useRef(null);
  const base = usePaginacao(itens, opcoes);
  const pag = { ...base, setPagina: (n) => { base.setPagina(n); requestAnimationFrame(() => rolarAoTopo(ref.current)); } };
  return { pag, ref };
}

/**
 * Paginação de fila: a página NÃO volta para a 1ª quando a lista encolhe porque um item foi resolvido
 * (modo Conciliar, notas que viram quitadas). Volta para a 1ª só quando `reiniciar` muda (filtros, modo).
 * O "por página" é o mesmo de usePaginacao (fica guardado no navegador pela `chave`).
 * setPagina(n, rolar = true): rolar=false quando quem muda é o teclado/painel (ele mesmo rola até a linha).
 */
export function usePaginacaoFila(itens, { chave, padrao = 25, reiniciar = "" } = {}) {
  const ref = useRef(null);
  const base = usePaginacao(itens, { chave, padrao }); // só para o tamanho guardado
  const [pagina, setPag] = useState(1);
  useEffect(() => { setPag(1); }, [reiniciar]);
  const lista = itens || [];
  const total = lista.length;
  const tamanho = base.tamanho;
  const paginas = Math.max(1, Math.ceil(total / tamanho));
  useEffect(() => { if (pagina > paginas) setPag(paginas); }, [pagina, paginas]);
  const p = Math.min(pagina, paginas);
  const inicio = (p - 1) * tamanho;
  const visiveis = useMemo(() => lista.slice(inicio, inicio + tamanho), [lista, inicio, tamanho]); // eslint-disable-line react-hooks/exhaustive-deps
  const setPagina = useCallback((n, rolar = true) => {
    setPag(n);
    if (rolar) requestAnimationFrame(() => rolarAoTopo(ref.current));
  }, []);
  const baseSetTamanho = base.setTamanho;
  const setTamanho = useCallback((n) => { baseSetTamanho(n); setPag(1); }, [baseSetTamanho]);
  return { pag: { visiveis, total, pagina: p, paginas, tamanho, setPagina, setTamanho, inicio }, ref };
}
