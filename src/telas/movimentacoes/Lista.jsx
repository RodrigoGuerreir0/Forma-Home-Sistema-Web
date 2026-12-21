import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Search, Trash2, Download, PackagePlus, ShoppingCart, Undo2, PackageMinus, SlidersHorizontal } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectBusca } from "@/components/ui/select-busca";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, brl4, dataBR } from "@/lib/format";
import { Periodo } from "@/telas/vendas/Periodo";
import { periodoMov, lembrarMov, BotaoRelatorio } from "./comum";
import { useEdicao } from "@/lib/edicao";

const num = (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(Number(v) || 0);
const TIPOS = [
  ["", "Todas", null, "slate"],
  ["entrada_nf", "Entradas (NF)", PackagePlus, "blue"],
  ["baixa_venda", "Vendas (NF)", ShoppingCart, "emerald"],
  ["devolucao_venda", "Devoluções", Undo2, "orange"],
  ["baixa_manual", "Baixas manuais", PackageMinus, "slate"],
  ["ajuste", "Ajustes", SlidersHorizontal, "amber"],
];
const COR = {
  blue: "bg-green-50 text-green-800 ring-green-200", emerald: "bg-brand-50 text-brand-800 ring-brand-200", orange: "bg-argila-50 text-argila-800 ring-argila-200",
  slate: "bg-neutro-100 text-neutro-700 ring-neutro-200", amber: "bg-amber-50 text-amber-800 ring-amber-200",
};
const tipoInfo = (t) => TIPOS.find((x) => x[0] === t) || [t, t, null, "slate"];

function exportarCsv(ops) {
  const cab = ["Data", "Tipo", "Motivo", "Documento", "Fornecedor/cliente", "Produto", "Insumo", "Unidade", "Quantidade", "Custo unitário", "Valor"];
  const d = (v, n) => Number(v || 0).toFixed(n).replace(".", ",");
  const linhas = ops.flatMap((g) => g.itens.map((i) => [dataBR(g.data), g.tipo_nome, g.motivo_nome, g.documento, g.parceiro, g.produtos.map((p) => `${num(p.quantidade)}x ${p.nome}`).join(" + "),
    i.insumo, i.unidade, d(i.quantidade, 4), d(i.custo_unitario, 4), d((i.quantidade >= 0 ? 1 : -1) * i.custo_total, 2)]));
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob(["﻿" + [cab, ...linhas].map((l) => l.map(esc).join(";")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = "movimentacoes.csv"; a.click(); URL.revokeObjectURL(url);
}

function Operacao({ g, aberta, onToggle, onExcluir }) {
  const [, , Icon, cor] = tipoInfo(g.tipo);
  const podeExcluir = useEdicao() && (g.tipo === "baixa_manual" || g.tipo === "ajuste") && g.valor < 0 && !g.documento;
  const titulo = g.produtos.length
    ? g.produtos.map((p) => `${num(p.quantidade)}× ${p.nome}`).join(" + ")
    : g.itens.length === 1 ? g.itens[0].insumo : `${g.itens.length} insumos`;
  return (
    <>
      <tr className={`border-b hover:bg-neutro-50/70 cursor-pointer ${aberta ? "bg-neutro-50/70" : ""}`} onClick={onToggle}>
        <td className="pl-3 w-8 text-neutro-400">{aberta ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
        <td className="px-3 py-2.5 tnum text-neutro-600 whitespace-nowrap w-[96px]">{dataBR(g.data)}</td>
        <td className="px-3 py-2.5 w-[190px]">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${COR[cor]}`}>
            {Icon && <Icon className="h-3 w-3" />}{g.tipo === "baixa_manual" || g.tipo === "ajuste" ? g.motivo_nome : g.tipo_nome}
          </span>
        </td>
        <td className="px-3 py-2.5 min-w-0">
          <div className="text-neutro-900 truncate" title={titulo}>{titulo}</div>
          <div className="text-xs text-neutro-500 truncate">{[g.documento, g.parceiro, `${g.itens.length} ${g.itens.length === 1 ? "item" : "itens"}`].filter(Boolean).join(" · ")}</div>
        </td>
        <td className={`px-3 py-2.5 text-right tnum font-semibold whitespace-nowrap w-[130px] ${g.valor >= 0 ? "text-green-700" : "text-neutro-900"}`}>
          {g.valor >= 0 ? "+" : "−"}{brl(Math.abs(g.valor))}
        </td>
        <td className="pr-3 w-10 text-right" onClick={(e) => e.stopPropagation()}>
          {podeExcluir && <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" title="Excluir baixa e devolver ao estoque" onClick={() => onExcluir(g)}><Trash2 className="h-4 w-4" /></Button>}
        </td>
      </tr>
      {aberta && (
        <tr className="border-b bg-neutro-50/70">
          <td />
          <td colSpan={5} className="px-3 pb-3">
            <table className="w-full text-xs bg-card rounded-md border">
              <thead><tr className="text-neutro-500 border-b"><th className="text-left font-medium px-3 py-1.5">Insumo / componente</th><th className="text-right font-medium px-3 py-1.5 w-32">Quantidade</th><th className="text-right font-medium px-3 py-1.5 w-32">Custo unitário</th><th className="text-right font-medium px-3 py-1.5 w-28">Valor</th></tr></thead>
              <tbody className="tnum">
                {g.itens.map((i) => (
                  <tr key={i.id} className="border-b last:border-0">
                    <td className="px-3 py-1.5 text-neutro-700">{i.insumo}</td>
                    <td className={`px-3 py-1.5 text-right ${i.quantidade < 0 ? "text-red-700" : "text-green-700"}`}>{i.quantidade > 0 ? "+" : ""}{num(i.quantidade)} {i.unidade}</td>
                    <td className="px-3 py-1.5 text-right text-neutro-600">{brl4(i.custo_unitario)}</td>
                    <td className="px-3 py-1.5 text-right">{brl(i.custo_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}

export default function Lista() {
  const api = useApi();
  const [p, setP] = useState(periodoMov());
  const [tipo, setTipo] = useState("");
  const [insumo, setInsumo] = useState("");
  const [busca, setBusca] = useState("");
  const [buscaF, setBuscaF] = useState("");
  const [limite, setLimite] = useState(50);
  const [aberta, setAberta] = useState(null);
  const [excluir, setExcluir] = useState(null);
  useEffect(() => { const t = setTimeout(() => setBuscaF(busca), 400); return () => clearTimeout(t); }, [busca]);
  useEffect(() => setLimite(50), [p, tipo, insumo, buscaF]);
  const { data: insumos } = useResource("/insumos");
  const params = { ...p, limite, ...(tipo && { tipo }), ...(insumo && { insumo_id: insumo }), ...(buscaF.trim() && { busca: buscaF.trim() }) };
  const { data, reload } = useResource("/movimentacoes/operacoes", params);
  const { data: geral } = useResource("/movimentacoes/operacoes", { ...p, limite: 1, ...(insumo && { insumo_id: insumo }), ...(buscaF.trim() && { busca: buscaF.trim() }) });
  const mudar = (v) => { lembrarMov(v); setP(v); };

  const confirmarExclusao = async () => {
    try { await api("delete", `/baixas/${excluir.itens[0].id}`); toast.success("Baixa excluída e insumos devolvidos ao estoque"); setExcluir(null); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const csv = async () => {
    try { const r = await api("get", "/movimentacoes/operacoes", null, { ...params, limite: 500, offset: 0 }); exportarCsv(r.operacoes); if (r.total > 500) toast.message("CSV com as 500 operações mais recentes. Para o período completo, use o relatório Excel."); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const r = geral?.resumo || {};
  const entradas = Object.entries(r).filter(([, v]) => v.valor > 0).reduce((a, [, v]) => a + v.valor, 0);
  const saidas = Object.entries(r).filter(([, v]) => v.valor < 0).reduce((a, [, v]) => a - v.valor, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <Periodo valor={p} onChange={mudar} />
        <div className="flex gap-2">
          <Button variant="outline" onClick={csv} title="Lista simples em CSV"><Download className="h-4 w-4" />CSV</Button>
          <BotaoRelatorio periodo={p} />
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          ["Entradas no estoque", brl(entradas), "compras, devoluções e ajustes", "text-green-700"],
          ["Saídas do estoque", brl(saidas), "vendas, baixas e ajustes", "text-neutro-900"],
          ["Operações", num(geral?.total || 0), "no período", "text-neutro-900"],
          ["Vendas que deram baixa", num(r.baixa_venda?.qtd || 0), `${brl(Math.abs(r.baixa_venda?.valor || 0))} de custo`, "text-neutro-900"],
        ].map(([t, v, d, c]) => (
          <Card key={t} className="shadow-none px-4 py-3">
            <div className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{t}</div>
            <div className={`mt-1 text-xl font-semibold tnum ${c}`}>{v}</div>
            <div className="text-xs text-neutro-500">{d}</div>
          </Card>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-md border bg-card p-1">
          {TIPOS.filter(([v]) => !v || r[v]).map(([v, t]) => (
            <button key={v} onClick={() => setTipo(v)} className={`px-3 py-1.5 text-sm rounded whitespace-nowrap ${tipo === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>
              {t}{v && r[v] ? <span className={`ml-1.5 text-xs ${tipo === v ? "text-brand-100" : "text-neutro-400"}`}>{num(r[v].qtd)}</span> : null}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 lg:ml-auto">
          <div className="w-full sm:w-64"><SelectBusca value={insumo} onChange={setInsumo} placeholder="Todos os insumos" opcoes={[["", "Todos os insumos"], ...(insumos || []).map((i) => [i.id, i.nome])]} /></div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
            <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="NF, cliente, fornecedor, produto" className="pl-8" />
          </div>
        </div>
      </div>

      <Card className="shadow-none overflow-x-auto">
        {!data ? <p className="text-sm text-neutro-500 p-6">Carregando...</p> : !data.operacoes.length ? (
          <p className="text-sm text-neutro-500 p-10 text-center">Nenhuma movimentação no período.</p>
        ) : (
          <table className="w-full min-w-[720px] text-sm table-fixed" data-testid="tabela-operacoes">
            <thead>
              <tr className="border-b bg-neutro-50 text-xs text-neutro-500 text-left">
                <th className="w-8" /><th className="font-medium px-3 py-2.5 w-[96px]">Data</th><th className="font-medium px-3 py-2.5 w-[190px]">Tipo</th>
                <th className="font-medium px-3 py-2.5">Descrição</th><th className="font-medium px-3 py-2.5 w-[130px] text-right">Valor</th><th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {data.operacoes.map((g) => <Operacao key={g.id} g={g} aberta={aberta === g.id} onToggle={() => setAberta(aberta === g.id ? null : g.id)} onExcluir={setExcluir} />)}
            </tbody>
          </table>
        )}
        {data && data.total > data.operacoes.length && (
          <div className="border-t px-4 py-3 flex items-center justify-between text-sm text-neutro-500">
            <span>Mostrando {num(data.operacoes.length)} de {num(data.total)} operações</span>
            <Button variant="outline" size="sm" onClick={() => setLimite(limite + 100)}>Mostrar mais</Button>
          </div>
        )}
      </Card>

      {excluir && (
        <Dialog open onOpenChange={(o) => !o && setExcluir(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Excluir esta baixa?</DialogTitle></DialogHeader>
            <p className="text-sm text-neutro-600">{excluir.motivo_nome} de {dataBR(excluir.data)} ({brl(Math.abs(excluir.valor))}). Os insumos voltam para o estoque.</p>
            <DialogFooter><Button variant="outline" onClick={() => setExcluir(null)}>Cancelar</Button><Button variant="destructive" onClick={confirmarExclusao}>Excluir</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
