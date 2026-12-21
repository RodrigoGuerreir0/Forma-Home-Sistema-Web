"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Package, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Skeleton, SkeletonKpis, SkeletonLinhas } from "@/components/ui/skeleton";
import { useResource } from "@/lib/api";
import { useEdicao, SoEdicao } from "@/lib/edicao";
import EstoqueVendas from "@/telas/produtos/EstoqueVendas";
import { KpisProdutos } from "@/telas/produtos/Kpis";
import { ListaProdutos, ordenar } from "@/telas/produtos/ListaProdutos";
import { FichaProduto } from "@/telas/produtos/FichaProduto";
import { ReplicarDialog } from "@/telas/produtos/ReplicarDialog";
import { casaBusca } from "@/telas/produtos/calculo";

/**
 * Produtos: cada vaso é uma receita. Lista compacta à esquerda e a ficha à direita (sem janela),
 * com o custo montando ao vivo. No celular: lista e depois a ficha.
 */
export default function Produtos() {
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/produtos");
  const { data: insumos, error: errInsumos, reload: reloadInsumos } = useResource("/insumos");
  const { data: corte, error: errCorte, reload: reloadCorte } = useResource("/config/corte-isopor");
  const [versao, setVersao] = useState(0);
  const { data: skus, error: errSkus, reload: reloadSkus } = useResource("/estoque-vendas/skus", { v: versao });

  const [selId, setSelId] = useState(null); // id do produto | "novo"
  const [novoBase, setNovoBase] = useState(null);
  const [mobileDetalhe, setMobileDetalhe] = useState(false);
  const [sujo, setSujo] = useState(false);
  const [tremer, setTremer] = useState(0);
  const [salvos, setSalvos] = useState(0); // muda a cada gravação para a ficha recomeçar do que foi salvo
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [faixa, setFaixa] = useState(null);
  const [ordem, setOrdem] = useState("nome");
  const [replicar, setReplicar] = useState(null);
  const anterior = useRef(null);
  const painel = useRef(null);
  const buscaRef = useRef(null);

  const skusDe = useCallback((pid) => (skus || []).filter((x) => x.produto_id === pid).map((x) => x.codigo), [skus]);

  const lista = useMemo(() => ordenar((data || []).filter((p) => {
    if (filtro === "sem_ficha" && p.ficha.length) return false;
    if (filtro === "com_ficha" && !p.ficha.length) return false;
    if (filtro === "sem_sku" && skusDe(p.id).length) return false;
    if (faixa && !(p.ficha.length && p.cmv_unitario > 0 && p.cmv_unitario >= faixa.de && p.cmv_unitario < faixa.ate)) return false;
    return casaBusca(busca, `${p.nome} ${p.sku} ${skusDe(p.id).join(" ")}`);
  }), ordem), [data, filtro, faixa, busca, ordem, skusDe]);

  // escolhe o primeiro produto ao abrir a tela (no computador a ficha já aparece ao lado)
  useEffect(() => {
    if (data?.length && selId === null) setSelId((lista[0] || data[0]).id);
  }, [data, lista, selId]);

  // "/" vai para a busca (fora de campos de texto)
  useEffect(() => {
    const f = (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t?.closest?.("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      e.preventDefault();
      setMobileDetalhe(false);
      buscaRef.current?.focus();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const bloquear = () => {
    setTremer((t) => t + 1);
    toast.warning("Salve ou desfaça as alterações antes de trocar de produto.");
  };
  const mostrarPainel = () => {
    setMobileDetalhe(true);
    requestAnimationFrame(() => { if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: "smooth" }); else painel.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
  };
  const escolher = (id) => {
    if (id === selId) { mostrarPainel(); return; }
    if (sujo) return bloquear();
    setSelId(id);
    setNovoBase(null);
    mostrarPainel();
  };
  const novo = (base) => {
    if (sujo) return bloquear();
    if (selId !== "novo") anterior.current = selId;
    setNovoBase(base || {});
    setSelId("novo");
    setSalvos((s) => s + 1);
    mostrarPainel();
  };
  const descartarNovo = () => {
    setSujo(false);
    setNovoBase(null);
    setSelId(anterior.current && data?.some((p) => p.id === anterior.current) ? anterior.current : data?.[0]?.id ?? null);
    setMobileDetalhe(false);
  };
  const sujoRef = useRef(false);
  sujoRef.current = sujo;
  const recarregar = async () => {
    await Promise.all([reload(), reloadCorte(), reloadSkus(), reloadInsumos()]);
    setVersao((v) => v + 1);
    // sem rascunho aberto, a ficha recomeça do que está gravado (ex.: um SKU ligado pela fila de pendências)
    if (!sujoRef.current) setSalvos((s) => s + 1);
  };
  const aoSalvar = async (id) => {
    await recarregar();
    setSujo(false);
    setNovoBase(null);
    setSelId(id);
    setSalvos((s) => s + 1);
  };
  const limparFiltros = () => { setFiltro("todos"); setFaixa(null); setBusca(""); };

  const erro = error || errInsumos || errCorte || errSkus;
  const prontos = data && insumos && corte && skus;
  const sel = selId === "novo" ? null : (data || []).find((p) => p.id === selId) || null;

  return (
    <div className="pb-28">
      <PageHeader title="Produtos" subtitle="Cada vaso é uma receita: ficha técnica de insumos e o custo (CMV) de cada unidade">
        <SoEdicao>
          <Button onClick={() => novo()} disabled={!prontos} data-testid="novo-produto-btn"><Plus className="h-4 w-4" />Novo produto</Button>
        </SoEdicao>
      </PageHeader>

      <EstoqueVendas produtos={data} insumos={insumos} versao={versao} onMudou={recarregar}
        onCriarProduto={podeEditar ? (x) => novo({ nome: x.descricao || x.codigo, sku: x.codigo, _vincular: x.codigo }) : undefined} />

      {erro ? (
        <EstadoErro erro={erro} onTentar={() => { reload(); reloadInsumos(); reloadCorte(); reloadSkus(); }} />
      ) : !prontos ? (
        <div className="space-y-5">
          <SkeletonKpis n={4} />
          <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
            <SkeletonLinhas n={7} colunas={2} />
            <Skeleton className="hidden lg:block h-[420px] rounded-3xl" />
          </div>
        </div>
      ) : !data.length && selId !== "novo" ? (
        <EstadoVazio icone={Package} titulo="Nenhum produto cadastrado" texto="Cadastre os vasos que você vende e monte a ficha técnica de cada um."
          acao={<SoEdicao><Button onClick={() => novo()} data-testid="novo-produto-vazio"><Plus className="h-4 w-4" />Cadastrar o primeiro</Button></SoEdicao>} />
      ) : (
        <>
          <KpisProdutos produtos={data} skusDe={skusDe} filtro={filtro} onFiltro={setFiltro} faixa={faixa} onFaixa={setFaixa} />

          <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] items-start">
            <aside className={`${mobileDetalhe ? "hidden lg:block" : ""} lg:sticky lg:top-4 min-w-0`}>
              <ListaProdutos lista={lista} total={data.length} selId={selId} sujo={sujo} podeEditar={podeEditar} skusDe={skusDe}
                busca={busca} onBusca={setBusca} ordem={ordem} onOrdem={setOrdem} onEscolher={escolher} buscaRef={buscaRef}
                filtrando={filtro !== "todos" || !!faixa || !!busca} onLimpar={limparFiltros} />
            </aside>

            <div ref={painel} className={`${mobileDetalhe ? "" : "hidden lg:block"} min-w-0 scroll-mt-4`}>
              {selId === "novo" || sel ? (
                <FichaProduto key={`${selId}-${salvos}`} produto={sel} base={novoBase} insumos={insumos} corteGlobal={corte.valor} skus={skus} produtos={data}
                  podeEditar={podeEditar} tremer={tremer} onSujo={setSujo} onSalvo={aoSalvar} onDescartarNovo={descartarNovo}
                  onReplicar={setReplicar} onVoltar={() => setMobileDetalhe(false)} />
              ) : (
                <EstadoVazio icone={Package} titulo="Escolha um produto" texto="A ficha técnica aparece aqui." />
              )}
            </div>
          </div>
        </>
      )}

      {replicar && data && <ReplicarDialog origem={replicar} produtos={data} onClose={() => setReplicar(null)} onSaved={() => { setReplicar(null); recarregar(); }} />}
    </div>
  );
}
