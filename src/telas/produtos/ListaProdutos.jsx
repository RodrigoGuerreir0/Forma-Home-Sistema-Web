"use client";
import { useEffect, useRef } from "react";
import { Search, PackageSearch } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PillSelect } from "@/components/PillSelect";
import { EstadoVazio } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { BarraCustoMini } from "@/telas/produtos/BarraCmv";

const ORDENS = [
  { valor: "nome", label: "Nome" },
  { valor: "cmv", label: "CMV" },
  { valor: "margem", label: "Margem" },
];

export function ordenar(lista, ordem) {
  const l = [...lista];
  if (ordem === "cmv") l.sort((a, b) => b.cmv_unitario - a.cmv_unitario);
  else if (ordem === "margem") l.sort((a, b) => (a.margem?.percentual ?? Infinity) - (b.margem?.percentual ?? Infinity));
  return l;
}

/** Lista compacta de produtos (lado esquerdo): nome, SKU, CMV com a composição e a margem. */
export function ListaProdutos({ lista, total, selId, sujo, podeEditar, skusDe, busca, onBusca, ordem, onOrdem, onEscolher, buscaRef, filtrando, onLimpar }) {
  const pag = usePaginacao(lista, { chave: "produtos.lista", padrao: 25 });
  const { setPagina } = pag;
  // nova busca, ordem ou filtro: volta para a 1ª página
  useEffect(() => { setPagina(1); }, [busca, ordem, filtrando, setPagina]);
  const caixa = useRef(null);
  const rolagem = useRef(null);
  const irParaPagina = (n) => {
    setPagina(n);
    if (rolagem.current) rolagem.current.scrollTop = 0;
    const el = caixa.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div ref={caixa} className="space-y-2 scroll-mt-4">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
        <Input ref={buscaRef} value={busca} onChange={(e) => onBusca(e.target.value)} placeholder="Buscar por nome ou SKU  ( / )" className="pl-8" data-testid="busca-produtos" />
      </div>
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-neutro-500 whitespace-nowrap">
          {lista.length === total ? `${total} produtos` : `${lista.length} de ${total}`}
        </span>
        <PillSelect opcoes={ORDENS} valor={ordem} onChange={onOrdem} rotulo="Ordenar por" testid="ordem-produtos" tamanho="sm" className="w-[210px]" />
      </div>
      <ul ref={rolagem} className="space-y-1.5 lg:max-h-[calc(100vh-17rem)] lg:overflow-y-auto lg:pr-1 lg:-mr-1 pb-1" data-testid="produtos-table">
        {!lista.length && (
          <li>
            <EstadoVazio compacto icone={PackageSearch} titulo="Nenhum produto encontrado" texto={filtrando ? "Tente outra busca ou limpe os filtros." : undefined}
              acao={filtrando ? <button type="button" onClick={onLimpar} className="text-sm font-medium text-brand-700 hover:underline" data-testid="limpar-filtros">Limpar filtros</button> : null} />
          </li>
        )}
        {pag.visiveis.map((p, i) => {
          const ativo = p.id === selId;
          const cods = skusDe(p.id);
          const e = entrada(i, { passo: 25, limite: 18, de: "left-3" });
          const m = p.margem?.percentual;
          return (
            <li key={`${pag.pagina}-${p.id}`} className={e.className} style={e.style} data-testid={`produto-row-${p.id}`}>
              <button type="button" onClick={() => onEscolher(p.id)} data-testid={podeEditar ? `editar-produto-${p.id}` : `ver-produto-${p.id}`} aria-current={ativo || undefined}
                className={`relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-all duration-300
                  ${ativo ? "border-brand-300 bg-white shadow-md shadow-brand-900/5 ring-1 ring-brand-200" : "bg-card hover:border-neutro-300 hover:shadow-sm"}`}>
                <span className={`absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-brand-600 transition-transform duration-300 ${ativo ? "scale-y-100" : "scale-y-0"}`} />
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-neutro-900 truncate text-sm" title={p.nome}>{p.nome}</span>
                      {ativo && sujo && <span className="h-2 w-2 shrink-0 rounded-full bg-argila-500 motion-safe:animate-pulse" title="Alterações não salvas" />}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px]">
                      <span className="font-mono text-neutro-500">{p.sku || "sem SKU interno"}</span>
                      {!p.ficha.length && <span className="rounded-full bg-amber-50 px-1.5 text-amber-800">sem ficha</span>}
                      {!cods.length && <span className="rounded-full bg-amber-50 px-1.5 text-amber-800">sem SKU ligado</span>}
                      {cods.length > 0 && <span className="text-neutro-400">{cods.length} SKU{cods.length > 1 ? "s" : ""}</span>}
                    </div>
                  </div>
                  <div className="w-24 shrink-0 text-right">
                    <div className={`text-sm font-semibold tnum ${p.cmv_unitario ? "text-neutro-900" : "text-neutro-400"}`} data-testid={`produto-cmv-${p.id}`}>{brl(p.cmv_unitario)}</div>
                    <div className="mt-1"><BarraCustoMini p={p} /></div>
                    {m != null && (
                      <div className={`mt-0.5 text-[11px] font-medium tnum ${m < 0 ? "text-red-700" : m < 30 ? "text-amber-700" : "text-green-700"}`} title="Margem sobre o preço médio de venda">
                        margem {Math.round(m)}%
                      </div>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      {/* na coluna estreita do computador o rodapé empilha */}
      <Paginacao pag={{ ...pag, setPagina: irParaPagina }} rotulo="produtos" testid="produtos-paginacao" className="lg:!flex-col lg:!items-start" />
    </div>
  );
}
