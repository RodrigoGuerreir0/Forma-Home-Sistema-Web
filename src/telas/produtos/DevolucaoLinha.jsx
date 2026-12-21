"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, ChevronDown, PackageX, RotateCcw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { EstadoErro } from "@/components/Estado";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);
const lerNum = (t) => Number(String(t ?? "").replace(/\./g, "").replace(",", ".")) || 0;
const STATUS_DEV = { devolvida: ["Insumos devolvidos", "text-green-700"], sem_retorno: ["Nada voltou", "text-neutro-500"] };

/** Conteúdo aberto da devolução: os insumos sugeridos viram botões (volta / não volta) com a quantidade. */
function Analise({ id, insumos, onFeito }) {
  const api = useApi();
  const { data, error, reload } = useResource(`/estoque-vendas/devolucoes/${id}`);
  const [linhas, setLinhas] = useState(null);
  const [extra, setExtra] = useState("");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    if (data && !linhas) setLinhas(data.insumos.map((i) => ({ ...i, marcado: true, qtd: String(i.quantidade).replace(".", ",") })));
  }, [data, linhas]);
  if (error) return <EstadoErro erro={error} onTentar={reload} compacto />;
  if (!data || !linhas) return <div className="space-y-2 py-1"><Skeleton className="h-4 w-2/3" /><div className="flex gap-2"><Skeleton className="h-9 w-40" /><Skeleton className="h-9 w-36" /></div></div>;

  const marcados = linhas.filter((l) => l.marcado && lerNum(l.qtd) > 0);
  const muda = (i, x) => setLinhas(linhas.map((l, j) => (j === i ? { ...l, ...x } : l)));
  const salvar = async (nenhum) => {
    setSalvando(true);
    try {
      const itens = nenhum ? [] : marcados.map((l) => ({ insumo_id: l.insumo_id, quantidade: lerNum(l.qtd), custo_unitario: l.custo_unitario }));
      await api("post", `/estoque-vendas/devolucoes/${id}`, { itens });
      toast.success(itens.length ? `${itens.length} insumo(s) voltaram ao estoque` : "Devolução registrada sem retorno ao estoque");
      onFeito();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  const adicionar = (iid) => {
    const ins = (insumos || []).find((i) => i.id === iid);
    if (!ins || linhas.some((l) => l.insumo_id === iid)) return;
    setLinhas([...linhas, { insumo_id: iid, nome: ins.nome, unidade: ins.unidade, quantidade: 0, custo_unitario: ins.custo_medio, marcado: true, qtd: "" }]);
    setExtra("");
  };
  return (
    <div className="space-y-3">
      <div className="text-xs text-neutro-500 space-y-0.5">
        <div>{data.nota.itens.map((i) => `${num(i.quantidade)}× ${i.descricao || i.codigo}`).join("; ")}</div>
        {data.venda_referenciada && <div>Devolve a venda NF {data.venda_referenciada.numero}{data.venda_referenciada.baixada ? " (a sugestão usa os insumos baixados nessa venda)" : ""}</div>}
      </div>
      {data.aviso && <p className="text-xs text-amber-700 flex items-start gap-1.5"><AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />{data.aviso}</p>}
      <p className="text-xs text-neutro-600">Toque no que <b>volta</b> para o estoque e ajuste a quantidade. O que ficar apagado é considerado perdido.</p>
      <div className="flex flex-wrap gap-2">
        {linhas.map((l, i) => (
          <div key={l.insumo_id} className={`flex items-center rounded-xl border transition-all duration-300 ${l.marcado ? "border-green-300 bg-green-50 shadow-sm" : "border-neutro-200 bg-white"}`}
            style={{ transitionTimingFunction: MOLA }}>
            <button type="button" aria-pressed={l.marcado} onClick={() => muda(i, { marcado: !l.marcado })} data-testid={`dev-insumo-${id}-${l.insumo_id}`}
              className={`flex items-center gap-1.5 pl-2.5 pr-2 py-1.5 text-sm ${l.marcado ? "text-green-900 font-medium" : "text-neutro-400 line-through"}`}>
              <span className={`grid h-4 w-4 place-items-center rounded-full transition-colors ${l.marcado ? "bg-green-600 text-white" : "border border-neutro-300"}`}>{l.marcado && <Check className="h-3 w-3" />}</span>
              <span className="max-w-[180px] truncate" title={l.nome}>{l.nome}</span>
            </button>
            {l.marcado && (
              <span className="flex items-center gap-1 pr-2 animate-in fade-in slide-in-from-left-3 duration-200">
                <Input value={l.qtd} onChange={(e) => muda(i, { qtd: e.target.value })} className="h-7 w-20 tnum text-right bg-white" inputMode="decimal" data-testid={`dev-qtd-${id}-${l.insumo_id}`} />
                <span className="text-xs text-neutro-500">{l.unidade}</span>
              </span>
            )}
          </div>
        ))}
        {!linhas.length && <p className="text-sm text-neutro-500">Nenhum insumo sugerido.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {insumos && (
          <div className="w-64 max-w-full">
            <SelectBusca value={extra} onChange={adicionar} placeholder="+ Adicionar outro insumo" testid={`dev-adicionar-${id}`}
              opcoes={insumos.filter((i) => (i.grupo || "producao") === "producao" && !linhas.some((l) => l.insumo_id === i.id)).map((i) => [i.id, i.nome])} />
          </div>
        )}
        <div className="flex flex-1 flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => salvar(true)} disabled={salvando} data-testid={`dev-nada-${id}`}><PackageX className="h-4 w-4" />Nada volta</Button>
          <Button size="sm" onClick={() => salvar(false)} disabled={salvando || !marcados.length} data-testid={`dev-devolver-${id}`}>
            <Undo2 className="h-4 w-4" />{salvando ? "Salvando..." : `Devolver ${marcados.length} ao estoque`}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Uma nota de devolução na fila; aberta, resolve na própria linha (sem janela). */
export function DevolucaoLinha({ d, aberta, onAbrir, podeEditar, insumos, onMudou }) {
  const api = useApi();
  const desfazer = async () => {
    try { await api("post", `/estoque-vendas/devolucoes/${d.id}/desfazer`); toast.success("Análise desfeita"); onMudou(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className={`transition-colors ${aberta ? "bg-argila-50/40" : ""}`} data-testid={`devolucao-linha-${d.id}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
        <Undo2 className="h-4 w-4 text-argila-600 shrink-0" />
        <span className="tnum shrink-0 text-neutro-600">{dataBR(d.data_emissao)}</span>
        <span className="flex-1 min-w-0 truncate">NF {d.numero} · {d.cliente_nome}</span>
        <span className="tnum">{brl(d.valor_total)}</span>
        {d.estoque_status ? (
          <span className="flex items-center gap-2">
            <span className={`text-xs ${STATUS_DEV[d.estoque_status]?.[1] || ""}`}>{STATUS_DEV[d.estoque_status]?.[0] || d.estoque_status}</span>
            {podeEditar && <Button size="sm" variant="ghost" className="h-7 text-xs text-neutro-500" onClick={desfazer} data-testid={`dev-desfazer-${d.id}`}><RotateCcw className="h-3 w-3" />Desfazer</Button>}
          </span>
        ) : podeEditar ? (
          <Button size="sm" variant={aberta ? "ghost" : "default"} className="h-8" onClick={onAbrir} aria-expanded={aberta} data-testid={`analisar-dev-${d.id}`}>
            {aberta ? "Fechar" : "Analisar"}<ChevronDown className={`h-4 w-4 transition-transform duration-300 ${aberta ? "rotate-180" : ""}`} />
          </Button>
        ) : <span className="text-xs text-amber-700">Aguardando análise</span>}
      </div>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${aberta ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          {aberta && <div className="px-3 pb-3 pt-1"><Analise id={d.id} insumos={insumos} onFeito={onMudou} /></div>}
        </div>
      </div>
    </div>
  );
}
