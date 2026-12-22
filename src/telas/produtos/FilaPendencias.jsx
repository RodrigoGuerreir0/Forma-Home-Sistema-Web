"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Link2, Loader2, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { PillSelect } from "@/components/PillSelect";
import { EstadoVazio } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, errMsg } from "@/lib/api";
import { entrada } from "@/lib/movimento";
import { indiceSugestao, sugerir } from "@/telas/produtos/calculo";
import { DevolucaoLinha } from "@/telas/produtos/DevolucaoLinha";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);

/** SKU sem produto: sugere o produto mais parecido ("Ligar a Vaso Onda P?") para aceitar com 1 clique. */
function LinhaSku({ s, sug, opcoes, podeEditar, onLigar, onCriarProduto, ligando }) {
  return (
    <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center" data-testid={`pendencia-sku-${s.codigo}`}>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700"><Link2 className="h-3.5 w-3.5" /></span>
        <div className="min-w-0">
          <div className="font-mono text-xs text-neutro-800">{s.codigo}</div>
          <div className="text-xs text-neutro-500 truncate" title={s.descricao}>{s.descricao || "—"} · {num(s.quantidade)} un. em {num(s.notas)} nota(s)</div>
        </div>
      </div>
      {podeEditar ? (
        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
          {ligando ? <Loader2 className="h-4 w-4 animate-spin text-neutro-400" /> : (
            <>
              {sug && (
                <Button size="sm" variant="outline" onClick={() => onLigar(s.codigo, sug.produto.id)} data-testid={`sugestao-ligar-${s.codigo}`}
                  className="h-8 max-w-[260px] border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100" title={`Parecido com "${sug.produto.nome}"`}>
                  <Sparkles className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Ligar a <b>{sug.produto.nome}</b>?</span>
                </Button>
              )}
              <div className="w-44">
                <SelectBusca value="" onChange={(v) => v && onLigar(s.codigo, v)} opcoes={opcoes} placeholder={sug ? "Outro produto" : "Ligar a um produto"} testid={`sku-${s.codigo}`} />
              </div>
              {onCriarProduto && (
                <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => onCriarProduto(s)} title="Cadastrar um produto novo já ligado a este SKU" data-testid={`sku-novo-produto-${s.codigo}`}>
                  <Plus className="h-3.5 w-3.5" />Novo produto
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <span className="text-xs text-amber-700 sm:text-right">Sem produto{sug ? <span className="text-neutro-500"> · parece {sug.produto.nome}</span> : null}</span>
      )}
    </div>
  );
}

/** A linha fecha com animação antes de sair da lista (quando a tela recarrega). */
function Saindo({ saindo, children }) {
  return (
    <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${saindo ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}>
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

/**
 * Fila única de pendências do estoque pelas notas: SKUs sem vínculo (com sugestão), devoluções para analisar
 * (resolvidas na própria linha) e insumos com estoque negativo.
 */
export function FilaPendencias({ data, skus, produtos, insumos, podeEditar, onMudou, onCriarProduto }) {
  const api = useApi();
  const [tipo, setTipo] = useState("todos");
  const [aberta, setAberta] = useState(null);
  const [ligando, setLigando] = useState(null);
  const [saindo, setSaindo] = useState([]);
  const indice = useMemo(() => indiceSugestao(produtos, skus), [produtos, skus]);
  const semVinculo = useMemo(() => skus.filter((s) => !s.produto_id), [skus]);
  const sugestoes = useMemo(() => Object.fromEntries(semVinculo.map((s) => [s.codigo, sugerir(s, indice)])), [semVinculo, indice]);
  const opcoes = useMemo(() => [["", "Sem produto"], ...produtos.map((p) => [p.id, p.nome])], [produtos]);
  const pendDev = data.devolucoes.filter((d) => !d.estoque_status);
  const negativos = data.insumos_negativos;

  const ligar = async (codigo, produto_id) => {
    setLigando(codigo);
    try {
      const r = await api("put", `/estoque-vendas/skus/${encodeURIComponent(codigo)}`, { produto_id: produto_id || null });
      const nome = produtos.find((p) => p.id === produto_id)?.nome;
      toast.success(produto_id ? `${codigo} ligado a ${nome || "produto"}${r.baixadas ? ` · ${num(r.baixadas)} nota(s) baixada(s) no estoque` : ""}` : "Vínculo removido");
      setSaindo((x) => [...x, codigo]);
      setTimeout(onMudou, 280);
    } catch (e) { toast.error(errMsg(e)); }
    setLigando(null);
  };

  const filtros = [
    { valor: "todos", label: `Tudo · ${semVinculo.length + pendDev.length + negativos.length}` },
    { valor: "skus", label: `SKUs · ${semVinculo.length}` },
    { valor: "devolucoes", label: `Devoluções · ${pendDev.length}` },
    { valor: "negativos", label: `Negativos · ${negativos.length}` },
  ];
  const ver = (t) => tipo === "todos" || tipo === t;
  // fila única (SKUs, depois devoluções, depois negativos), paginada
  const fila = [
    ...(ver("skus") ? semVinculo.map((s) => ({ k: `s-${s.codigo}`, t: "sku", x: s })) : []),
    ...(ver("devolucoes") ? pendDev.map((d) => ({ k: `d-${d.id}`, t: "dev", x: d })) : []),
    ...(ver("negativos") ? negativos.map((n) => ({ k: `n-${n.id}`, t: "neg", x: n })) : []),
  ];
  const vazio = !fila.length;
  const pag = usePaginacao(fila, { chave: "produtos.pendencias", padrao: 10 });
  const { setPagina } = pag;
  useEffect(() => { setPagina(1); }, [tipo, setPagina]);
  const caixa = useRef(null);
  const irParaPagina = (n) => { setPagina(n); if (caixa.current) caixa.current.scrollTop = 0; };

  return (
    <div className="space-y-2" data-testid="fila-pendencias">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium text-neutro-800">Pendências</div>
        <div className="w-full overflow-x-auto sm:w-auto">
          <PillSelect opcoes={filtros} valor={tipo} onChange={setTipo} rotulo="Tipo de pendência" testid="fila-filtro" tamanho="sm" className="min-w-[400px]" />
        </div>
      </div>
      {!data.inicio && ver("devolucoes") && <p className="text-xs text-neutro-500">As devoluções aparecem aqui depois que você escolher a data de início.</p>}
      {vazio ? (
        <EstadoVazio compacto icone={CheckCircle2} testid="fila-vazia" titulo={tipo === "todos" ? "Nada pendente" : "Nada pendente aqui"}
          texto={tipo === "todos" ? "SKUs ligados, devoluções analisadas e nenhum insumo negativo." : undefined} />
      ) : (
        <>
          <div ref={caixa} className="rounded-xl border divide-y max-h-[520px] overflow-y-auto bg-card">
            {pag.visiveis.map(({ k, t, x }, i) => {
              const e = entrada(i, { passo: 30, limite: 12 });
              if (t === "sku") {
                return (
                  <div key={`${pag.pagina}-${k}`} className={e.className} style={e.style}>
                    <Saindo saindo={saindo.includes(x.codigo)}>
                      <LinhaSku s={x} sug={sugestoes[x.codigo]} opcoes={opcoes} podeEditar={podeEditar} ligando={ligando === x.codigo} onLigar={ligar} onCriarProduto={onCriarProduto} />
                    </Saindo>
                  </div>
                );
              }
              if (t === "dev") {
                return (
                  <div key={`${pag.pagina}-${k}`} className={e.className} style={e.style}>
                    <DevolucaoLinha d={x} aberta={aberta === x.id} onAbrir={() => setAberta(aberta === x.id ? null : x.id)} podeEditar={podeEditar} insumos={insumos}
                      onMudou={() => { setAberta(null); onMudou(); }} />
                  </div>
                );
              }
              return (
                <div key={`${pag.pagina}-${k}`} className={`flex items-center gap-2.5 px-3 py-2.5 text-sm ${e.className}`} style={e.style} data-testid={`pendencia-negativo-${x.id}`}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600"><AlertTriangle className="h-3.5 w-3.5" /></span>
                  <span className="flex-1 min-w-0 truncate">{x.nome}</span>
                  <span className="tnum text-red-700 font-medium whitespace-nowrap">{num(x.estoque_atual, 2)} {x.unidade}</span>
                  <span className="hidden sm:inline text-xs text-neutro-500 whitespace-nowrap">falta nota de compra</span>
                </div>
              );
            })}
          </div>
          <Paginacao pag={{ ...pag, setPagina: irParaPagina }} rotulo="pendências" testid="fila-pendencias-paginacao" />
        </>
      )}
    </div>
  );
}
