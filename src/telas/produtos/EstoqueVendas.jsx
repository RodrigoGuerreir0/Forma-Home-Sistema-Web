"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDownToLine, ChevronDown, Link2, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { Contador } from "@/components/Contador";
import { EstadoErro } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { FilaPendencias } from "@/telas/produtos/FilaPendencias";
import { DevolucaoLinha } from "@/telas/produtos/DevolucaoLinha";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);

/** Data de início com prévia: antes de salvar mostra quantas notas vão dar baixa e quantas baixas serão desfeitas. */
function DataInicio({ data, podeEditar, onSalvo }) {
  const api = useApi();
  const [inicio, setInicio] = useState(data.inicio || "");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => { setInicio(data.inicio || ""); }, [data.inicio]);
  const mudou = (inicio || "") !== (data.inicio || "");
  const { data: resp, error, reload } = useResource(mudou && podeEditar ? "/estoque-vendas" : null, { previa: inicio || "nenhuma" });
  const previa = mudou && resp?.previa && (resp.previa.data || "") === (inicio || "") ? resp.previa : null;

  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await api("put", "/estoque-vendas/inicio", { data: inicio || null });
      toast.success(inicio ? `Data salva · ${num(r.baixadas)} nota(s) baixada(s)${r.revertidas ? `, ${num(r.revertidas)} baixa(s) desfeita(s)` : ""}` : "Baixa automática desligada");
      onSalvo();
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-neutro-800">Data de início</div>
      <p className="text-xs text-neutro-500">Notas de venda a partir desta data dão baixa nos insumos (pela ficha técnica) e entram no CMV. Use o dia em que você contou o estoque de insumos. Notas anteriores ficam só no faturamento.</p>
      {podeEditar ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-44"><DateField value={inicio || ""} onChange={setInicio} testid="estoque-vendas-data" /></div>
          {mudou && <Button variant="ghost" size="sm" onClick={() => setInicio(data.inicio || "")} data-testid="estoque-vendas-voltar">Voltar</Button>}
          <Button onClick={salvar} disabled={salvando || !mudou || (mudou && !previa && !error)} data-testid="estoque-vendas-salvar">
            {salvando ? "Processando..." : previa && inicio ? `Salvar e baixar ${num(previa.baixar)}` : "Salvar"}
          </Button>
        </div>
      ) : <p className="text-sm font-medium tnum">{data.inicio ? dataBR(data.inicio) : "Não definida"}</p>}

      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${mudou && podeEditar ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <div className="mt-1 rounded-xl border border-brand-200 bg-brand-50/60 p-3 space-y-2" data-testid="previa-inicio">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-800">{inicio ? `Ao salvar ${dataBR(inicio)}` : "Ao desligar"}</div>
            {error ? <EstadoErro erro={error} onTentar={reload} compacto /> : !previa ? (
              <div className="flex items-center gap-2 text-xs text-neutro-500"><Loader2 className="h-3.5 w-3.5 animate-spin" />Calculando...</div>
            ) : (
              <ul className="space-y-1 text-sm">
                {inicio && (
                  <li className="flex items-center gap-2" data-testid="previa-baixar">
                    <ArrowDownToLine className="h-4 w-4 text-brand-600" /><b className="tnum"><Contador valor={previa.baixar} /></b> nota(s) vão dar baixa nos insumos
                  </li>
                )}
                <li className="flex items-center gap-2" data-testid="previa-desfazer">
                  <Undo2 className={`h-4 w-4 ${previa.desfazer ? "text-argila-600" : "text-neutro-400"}`} /><b className="tnum"><Contador valor={previa.desfazer} /></b> baixa(s) serão desfeitas{inicio ? " (notas antes da data ou canceladas)" : ""}
                </li>
                {previa.sem_vinculo > 0 && <li className="text-xs text-amber-700 pl-6" data-testid="previa-sem-vinculo">{num(previa.sem_vinculo)} nota(s) ficam esperando vínculo de SKU</li>}
                {previa.mantidas > 0 && <li className="text-xs text-neutro-500 pl-6">{num(previa.mantidas)} nota(s) já baixadas continuam como estão</li>}
              </ul>
            )}
            <p className="text-[11px] text-neutro-500">Nada muda até você clicar em Salvar.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Todos os SKUs (inclusive os já ligados), para trocar o vínculo. */
function TodosSkus({ skus, produtos, podeEditar, onMudou }) {
  const api = useApi();
  const [salvando, setSalvando] = useState(null);
  const opcoes = [["", "Sem produto"], ...produtos.map((p) => [p.id, p.nome])];
  const pag = usePaginacao(skus, { chave: "produtos.todos-skus", padrao: 25 });
  const ligar = async (codigo, produto_id) => {
    setSalvando(codigo);
    try {
      const r = await api("put", `/estoque-vendas/skus/${encodeURIComponent(codigo)}`, { produto_id: produto_id || null });
      toast.success(produto_id ? `SKU ligado${r.baixadas ? ` · ${num(r.baixadas)} nota(s) baixada(s) no estoque` : ""}` : "Vínculo removido");
      onMudou();
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(null);
  };
  return (
    <div className="space-y-2">
      <div className="rounded-xl border divide-y" data-testid="todos-skus">
        {pag.visiveis.map((s) => (
          <div key={s.codigo} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_260px_24px] items-center px-3 py-2">
            <div className="min-w-0">
              <div className="font-mono text-xs text-neutro-800">{s.codigo}</div>
              <div className="text-xs text-neutro-500 truncate" title={s.descricao}>{s.descricao || "—"} · {num(s.quantidade)} un. em {num(s.notas)} nota(s)</div>
            </div>
            {podeEditar
              ? <SelectBusca value={s.produto_id || ""} onChange={(v) => ligar(s.codigo, v)} opcoes={opcoes} placeholder="Ligar a um produto" testid={`sku-todos-${s.codigo}`} />
              : <span className={`text-sm truncate ${s.produto_id ? "text-neutro-800" : "text-amber-700"}`}>{produtos.find((p) => p.id === s.produto_id)?.nome || "Sem produto"}</span>}
            <span>{salvando === s.codigo && <Loader2 className="h-4 w-4 animate-spin text-neutro-400" />}</span>
          </div>
        ))}
      </div>
      <Paginacao pag={pag} rotulo="SKUs" testid="todos-skus-paginacao" />
    </div>
  );
}

/** Devoluções já analisadas, paginadas. */
function Analisadas({ lista, podeEditar, insumos, onMudou }) {
  const pag = usePaginacao(lista, { chave: "produtos.devolucoes-analisadas", padrao: 10 });
  return (
    <div className="space-y-2">
      <div className="rounded-xl border divide-y" data-testid="devolucoes-analisadas">
        {pag.visiveis.map((d) => <DevolucaoLinha key={d.id} d={d} aberta={false} onAbrir={() => {}} podeEditar={podeEditar} insumos={insumos} onMudou={onMudou} />)}
      </div>
      <Paginacao pag={pag} rotulo="devoluções" testid="devolucoes-analisadas-paginacao" />
    </div>
  );
}

/** Seção que abre e fecha com a altura animada. */
function Dobra({ titulo, testid, children }) {
  const [aberta, setAberta] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setAberta(!aberta)} className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline" aria-expanded={aberta} data-testid={testid}>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-300 ${aberta ? "rotate-180" : ""}`} />{titulo}
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ${aberta ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">{aberta && <div className="pt-2">{children}</div>}</div>
      </div>
    </div>
  );
}

export default function EstoqueVendas({ produtos, insumos, onCriarProduto, versao, onMudou }) {
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/estoque-vendas", { v: versao });
  const { data: skus, error: errSkus, reload: reloadSkus } = useResource("/estoque-vendas/skus", { v: versao });
  const [aberto, setAberto] = useState(false);
  const recarregar = () => { if (onMudou) onMudou(); else { reload(); reloadSkus(); } };

  if (error || errSkus) return <div className="mb-5"><EstadoErro erro={error || errSkus} onTentar={() => { reload(); reloadSkus(); }} compacto /></div>;
  if (!data || !skus) return <Skeleton className="mb-5 h-[76px] w-full rounded-2xl" />;

  const semVinculo = skus.filter((s) => !s.produto_id).length;
  const pendDev = data.devolucoes.filter((d) => !d.estoque_status);
  const analisadas = data.devolucoes.filter((d) => d.estoque_status);
  const pendencias = semVinculo + pendDev.length + data.insumos_negativos.length;
  const alerta = pendencias > 0 || !data.inicio;

  return (
    <section className={`mb-5 rounded-2xl border bg-card transition-colors ${alerta ? "border-amber-200" : ""}`} data-testid="estoque-vendas">
      <button type="button" className="flex w-full items-start justify-between gap-3 p-4 text-left" onClick={() => setAberto(!aberto)} aria-expanded={aberto} data-testid="estoque-vendas-abrir">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-base font-semibold text-neutro-900">
            <Link2 className="h-4 w-4 text-neutro-400" />Estoque pelas notas de venda
            {pendencias > 0 && (
              <span className="relative inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800" data-testid="estoque-vendas-pendencias">
                <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full rounded-full bg-amber-500 opacity-75 motion-safe:animate-ping" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-amber-600" /></span>
                {pendencias} pendência{pendencias > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="text-xs text-neutro-500 mt-1">
            {data.inicio
              ? <>Desde {dataBR(data.inicio)}: <b>{num(data.notas_baixadas)}</b> nota(s) já deram baixa nos insumos
                  {data.notas_pendentes ? <> · <span className="text-amber-700">{num(data.notas_pendentes)} aguardando vínculo de SKU</span></> : null}
                  {pendDev.length ? <> · <span className="text-amber-700">{pendDev.length} devolução(ões) para analisar</span></> : null}</>
              : "Desligado. Escolha a data de início para as notas de venda darem baixa nos insumos automaticamente."}
          </p>
        </div>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-neutro-500 transition-transform duration-300 ${aberto ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-500 ease-out ${aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          {aberto && (
            <div className="space-y-5 px-4 pb-4 animate-in fade-in duration-300">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
                <DataInicio data={data} podeEditar={podeEditar} onSalvo={recarregar} />
                <FilaPendencias data={data} skus={skus} produtos={produtos || []} insumos={insumos} podeEditar={podeEditar} onMudou={recarregar} onCriarProduto={onCriarProduto} />
              </div>
              <div className="flex flex-col gap-3 border-t pt-3">
                <Dobra titulo={`Todos os SKUs das notas (${skus.length})`} testid="ver-todos-skus">
                  <TodosSkus skus={skus} produtos={produtos || []} podeEditar={podeEditar} onMudou={recarregar} />
                </Dobra>
                {analisadas.length > 0 && (
                  <Dobra titulo={`Devoluções já analisadas (${analisadas.length})`} testid="ver-devolucoes-analisadas">
                    <Analisadas lista={analisadas} podeEditar={podeEditar} insumos={insumos} onMudou={recarregar} />
                  </Dobra>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
