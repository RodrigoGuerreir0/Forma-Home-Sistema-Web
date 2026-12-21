import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useSearchParams } from "next/navigation";
import { Search, Download, ArrowLeftRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Skeleton, SkeletonLinhas } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { Periodo } from "@/telas/vendas/Periodo";
import { periodoMov, lembrarMov, BotaoRelatorio } from "./comum";
import { FaixaResumo } from "./FaixaResumo";
import { Extrato } from "./Extrato";
import { num } from "./tipos";

const PAGINA = 100;

function exportarCsv(ops) {
  const cab = ["Data", "Tipo", "Motivo", "Documento", "Fornecedor/cliente", "Produto", "Insumo", "Unidade", "Quantidade", "Custo unitário", "Valor"];
  const d = (v, n) => Number(v || 0).toFixed(n).replace(".", ",");
  const linhas = ops.flatMap((g) => g.itens.map((i) => [dataBR(g.data), g.tipo_nome, g.motivo_nome, g.documento, g.parceiro, g.produtos.map((p) => `${num(p.quantidade)}x ${p.nome}`).join(" + "),
    i.insumo, i.unidade, d(i.quantidade, 4), d(i.custo_unitario, 4), d((i.quantidade >= 0 ? 1 : -1) * i.custo_total, 2)]));
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob(["﻿" + [cab, ...linhas].map((l) => l.map(esc).join(";")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "movimentacoes.csv"; a.click(); URL.revokeObjectURL(url);
}

// filtros vindos de um link (ex.: clicar num insumo no CMV abre /movimentacoes?insumo=...&inicio=...&fim=...)
function doLink(q) {
  if (!q) return {};
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  return { insumo: q.get("insumo") || "", tipo: q.get("tipo") || "", periodo: ok(q.get("inicio")) && ok(q.get("fim")) ? { inicio: q.get("inicio"), fim: q.get("fim") } : null };
}

export default function Lista() {
  const api = useApi();
  const q = useSearchParams();
  const [link] = useState(() => doLink(q));
  const [p, setP] = useState(() => { if (link.periodo) lembrarMov(link.periodo); return link.periodo || periodoMov(); });
  const [tipo, setTipo] = useState(link.tipo);
  const [insumo, setInsumo] = useState(link.insumo);
  const [busca, setBusca] = useState("");
  const [buscaF, setBuscaF] = useState("");
  const [aberta, setAberta] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);
  const [extra, setExtra] = useState([]);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const pedindo = useRef(false);
  useEffect(() => { const t = setTimeout(() => setBuscaF(busca), 400); return () => clearTimeout(t); }, [busca]);
  const { data: insumos } = useResource("/insumos");
  const filtros = { ...p, ...(tipo && { tipo }), ...(insumo && { insumo_id: insumo }), ...(buscaF.trim() && { busca: buscaF.trim() }) };
  const { data, error, reload } = useResource("/movimentacoes/operacoes", { ...filtros, limite: PAGINA });
  const { data: geral, error: erroGeral, reload: reloadGeral } = useResource("/movimentacoes/operacoes", { ...p, limite: 1, ...(insumo && { insumo_id: insumo }), ...(buscaF.trim() && { busca: buscaF.trim() }) });
  // cada nova primeira página zera as páginas extras (rolagem infinita)
  const chave = JSON.stringify(filtros);
  const ger = useRef(0);
  useEffect(() => { ger.current++; setExtra([]); pedindo.current = false; setCarregandoMais(false); }, [data, chave]);
  const mudar = (v) => { lembrarMov(v); setP(v); };

  const ops = data ? [...data.operacoes, ...extra] : [];
  const carregarMais = async () => {
    if (!data || pedindo.current || ops.length >= data.total) return;
    pedindo.current = true;
    setCarregandoMais(true);
    const g = ger.current;
    try {
      const r = await api("get", "/movimentacoes/operacoes", null, { ...filtros, limite: PAGINA, offset: ops.length });
      if (g === ger.current) setExtra((e) => [...e, ...r.operacoes]);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      if (g === ger.current) { pedindo.current = false; setCarregandoMais(false); }
    }
  };

  const confirmarExclusao = async () => {
    setExcluindo(true);
    try {
      await api("delete", `/baixas/${excluir.itens[0].id}`);
      toast.success("Baixa excluída e insumos devolvidos ao estoque");
      setExcluir(null); reload(); reloadGeral();
    } catch (e) { toast.error(errMsg(e)); } finally { setExcluindo(false); }
  };
  const csv = async () => {
    try { const r = await api("get", "/movimentacoes/operacoes", null, { ...filtros, limite: 500, offset: 0 }); exportarCsv(r.operacoes); if (r.total > 500) toast.message("CSV com as 500 operações mais recentes. Para o período completo, use o relatório Excel."); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const limparFiltros = () => { setTipo(""); setInsumo(""); setBusca(""); };
  const nomeInsumo = insumo && (insumos || []).find((i) => i.id === insumo)?.nome;

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <Periodo valor={p} onChange={mudar} />
        <div className="flex gap-2">
          <Button variant="outline" onClick={csv} title="Lista simples em CSV" data-testid="mov-csv"><Download className="h-4 w-4" />CSV</Button>
          <BotaoRelatorio periodo={p} />
        </div>
      </div>

      {erroGeral ? <EstadoErro compacto erro={erroGeral} onTentar={reloadGeral} />
        : !geral ? (
          <div className="rounded-2xl border bg-card p-4 space-y-4">
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-28" /></div>)}</div>
            <Skeleton className="h-3.5 w-full rounded-full" />
          </div>
        ) : <FaixaResumo resumo={geral.resumo} total={geral.total} tipo={tipo} onTipo={setTipo} />}

      <div className="flex flex-col sm:flex-row gap-2 sm:justify-end">
        <div className="w-full sm:w-64"><SelectBusca value={insumo} onChange={setInsumo} placeholder="Todos os insumos" testid="mov-filtro-insumo" opcoes={[["", "Todos os insumos"], ...(insumos || []).map((i) => [i.id, i.nome])]} /></div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="NF, cliente, fornecedor, produto" className="pl-8" data-testid="mov-busca" />
        </div>
      </div>
      {nomeInsumo && (
        <div className="flex items-center gap-2 text-sm animate-in fade-in slide-in-from-top-2 duration-300" data-testid="mov-filtro-insumo-ativo">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-brand-800 ring-1 ring-inset ring-brand-200">Só operações com <b>{nomeInsumo}</b></span>
          <Button variant="ghost" size="sm" onClick={() => setInsumo("")} className="h-7 px-2 text-neutro-500"><X className="h-3.5 w-3.5" />Tirar</Button>
        </div>
      )}

      {error ? <EstadoErro erro={error} onTentar={reload} />
        : !data ? <SkeletonLinhas n={8} colunas={4} />
        : !data.operacoes.length ? (
          <div className="rounded-2xl border bg-card">
            <EstadoVazio icone={ArrowLeftRight} titulo="Nenhuma movimentação no período"
              texto={tipo || insumo || buscaF ? "Nada com estes filtros. Tente outro período ou limpe os filtros." : "Entradas de NF, vendas, baixas e ajustes aparecem aqui."}
              acao={tipo || insumo || buscaF ? <Button variant="outline" size="sm" onClick={limparFiltros} data-testid="mov-limpar-filtros">Limpar filtros</Button> : null} />
          </div>
        ) : (
          <Extrato ops={ops} total={data.total} aberta={aberta} onAbrir={setAberta} onExcluir={setExcluir} onMais={carregarMais} carregandoMais={carregandoMais} />
        )}

      {excluir && (
        <Dialog open onOpenChange={(o) => !o && !excluindo && setExcluir(null)}>
          <DialogContent className="max-w-md" data-testid="mov-excluir-dialog">
            <DialogHeader><DialogTitle>Excluir esta baixa?</DialogTitle></DialogHeader>
            <p className="text-sm text-neutro-600">{excluir.motivo_nome} de {dataBR(excluir.data)} ({brl(Math.abs(excluir.valor))}). Os insumos voltam para o estoque.</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setExcluir(null)} disabled={excluindo}>Cancelar</Button>
              <Button variant="destructive" onClick={confirmarExclusao} disabled={excluindo} data-testid="mov-excluir-confirmar">{excluindo ? "Excluindo..." : "Excluir"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
