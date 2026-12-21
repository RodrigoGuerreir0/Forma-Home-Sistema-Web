"use client";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, AlertOctagon, X, ArrowDown, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Anel } from "@/components/Anel";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { custosRateados } from "@/lib/nfe";
import { fmtCnpj } from "@/telas/fiscal/Certificado";
import { ComposicaoCusto } from "@/telas/fiscal/ComposicaoCusto";
import { ItemConferencia } from "@/telas/fiscal/importar/ItemConferencia";
import { NOVO, IMOB, itemPronto, aplicarInsumo, sugerirInsumo } from "@/telas/fiscal/importar/regras";

/** Uma nota lida do XML, como mesa de conferência: anel "5/7 itens prontos", composição do custo e itens em checklist. */
export function NotaConferencia({ nota, insumos, onUpdate, onRemove, onConfirmed }) {
  const api = useApi();
  const [saving, setSaving] = useState(false);
  const [destaque, setDestaque] = useState(null); // { idx, n } item apontado por "Faltam N"
  const custos = custosRateados(nota);
  const somaCustos = custos.reduce((s, c) => s + c, 0);
  const prontos = nota.itens.filter(itemPronto).length;
  const total = nota.itens.length;
  const faltam = total - prontos;
  const pendente = faltam > 0;

  const opcoes = useMemo(() => [
    [NOVO, "+ Criar novo insumo"],
    [IMOB, "Ativo imobilizado (máquina, móvel, computador...)"],
    ...insumos.map((i) => [i.id, `${i.nome} (${i.unidade})`]),
  ], [insumos]);

  // sugestão pelo nome do produto, só para itens ainda sem insumo
  const sugestoes = useMemo(
    () => nota.itens.map((i) => (i.insumo_id ? null : sugerirInsumo(i.xProd, insumos))),
    [nota.itens, insumos],
  );
  const nSugestoes = sugestoes.filter(Boolean).length;

  useEffect(() => {
    if (!destaque) return;
    const t = setTimeout(() => setDestaque(null), 1600);
    return () => clearTimeout(t);
  }, [destaque]);

  const domId = (idx) => `item-${nota.key}-${idx}`;
  const irParaPendente = () => {
    const idx = nota.itens.findIndex((i) => !itemPronto(i));
    if (idx < 0) return;
    document.getElementById(domId(idx))?.scrollIntoView({ behavior: "smooth", block: "center" });
    setDestaque({ idx, n: (destaque?.n || 0) + 1 });
  };

  const usarSugestoes = () => onUpdate({
    ...nota,
    itens: nota.itens.map((i, k) => (sugestoes[k] ? { ...aplicarInsumo(i, sugestoes[k].id, insumos), sugerido: true } : i)),
  });

  const confirmar = async () => {
    setSaving(true);
    try {
      const { itens, key, duplicada, ...cab } = nota;
      const r = await api("post", "/notas/importar", {
        ...cab,
        itens: itens.map((i, k) => ({
          codigo_produto_xml: i.cProd, descricao: i.xProd, unidade_xml: i.uCom, quantidade_xml: i.qCom,
          valor_unitario: i.vUnCom, valor_produto: i.vProd, valor_total_item: Math.round(custos[k] * 100) / 100,
          fator_conversao: Number(i.fator),
          insumo_id: i.insumo_id === NOVO || i.insumo_id === IMOB ? null : i.insumo_id,
          novo_insumo: i.insumo_id === NOVO ? { nome: i.novoNome, unidade: i.novoUnidade, grupo: i.novoGrupo || "producao" } : null,
          imobilizado: i.insumo_id === IMOB ? { descricao: i.imobNome.trim(), conta: i.imobConta, vida_util_anos: Number(String(i.imobVida).replace(",", ".")) } : null,
        })),
      });
      toast.success(`Nota ${nota.numero} importada com sucesso${r?.imobilizados ? ` · ${r.imobilizados} bem(ns) enviado(s) para Contabilidade › Imobilizado` : ""}`);
      onConfirmed();
    } catch (e) {
      toast.error(errMsg(e));
      if (e?.response?.status === 409 && errMsg(e).includes("já foi importada")) onUpdate({ ...nota, duplicada: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border bg-card shadow-sm overflow-hidden" data-testid={`nota-card-${nota.chave_acesso}`}>
      <header className="p-4 sm:p-5 border-b bg-gradient-to-b from-neutro-50 to-white space-y-4">
        <div className="flex items-start gap-4">
          <Anel partes={[{ valor: prontos, cor: pendente ? "stroke-amber-400" : "stroke-green-500" }]} total={total} tamanho="h-16 w-16" espessura={3.5}
            rotulo={`${prontos} de ${total} itens prontos`}>
            <span className="flex flex-col items-center leading-none" data-testid="nota-progresso">
              {pendente ? <span className="text-base font-bold tnum">{prontos}/{total}</span>
                : <CheckCircle2 className="h-6 w-6 text-green-600 animate-in zoom-in-50 spin-in-12 duration-500" />}
            </span>
          </Anel>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">NF-e {nota.numero}</span>
              {nota.duplicada && <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200" data-testid="nota-duplicada-badge"><AlertOctagon className="h-3 w-3 mr-1" />Nota já importada</Badge>}
            </div>
            <div className="text-sm text-neutro-600 break-words">{nota.fornecedor} · CNPJ {fmtCnpj(nota.cnpj_fornecedor)} · {dataBR(nota.data_emissao)}</div>
            <div className="text-[11px] text-neutro-400 break-all">Chave: {nota.chave_acesso}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
              <span className={pendente ? "text-amber-800 font-medium" : "text-green-700 font-medium"}>
                {pendente ? `${prontos} de ${total} itens prontos` : "Todos os itens prontos"}
              </span>
              {pendente && (
                <Button size="sm" variant="outline" className="h-7 border-amber-300 bg-white text-amber-800 hover:bg-amber-50" onClick={irParaPendente} data-testid="nota-faltam">
                  <ArrowDown className="h-3.5 w-3.5" />Faltam {faltam}
                </Button>
              )}
              {nSugestoes > 1 && (
                <Button size="sm" variant="outline" className="h-7 border-brand-200 bg-white text-brand-800 hover:bg-brand-50 animate-in fade-in duration-300" onClick={usarSugestoes} data-testid="nota-usar-sugestoes">
                  <Sparkles className="h-3.5 w-3.5" />Usar {nSugestoes} sugestões
                </Button>
              )}
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove} title="Tirar esta nota da conferência" data-testid="nota-remover-btn"><X className="h-4 w-4" /></Button>
        </div>
        <ComposicaoCusto nota={nota} total={somaCustos} />
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutro-600 tnum">
          <span>Total NF: <b>{brl(nota.valor_total)}</b></span>
          <span data-testid="nota-soma-custos">Soma dos custos: <b>{brl(somaCustos)}</b></span>
        </div>
      </header>
      <ul className="divide-y">
        {nota.itens.map((it, idx) => (
          <ItemConferencia key={idx} idx={idx} item={it} custo={custos[idx]} insumos={insumos} opcoes={opcoes} sugestao={sugestoes[idx]}
            destacar={destaque?.idx === idx ? destaque.n : null} domId={domId(idx)}
            onChange={(ni) => onUpdate({ ...nota, itens: nota.itens.map((x, i) => (i === idx ? ni : x)) })} />
        ))}
      </ul>
      <footer className="flex flex-wrap items-center justify-end gap-3 border-t bg-neutro-50/60 px-4 py-3">
        {pendente && !nota.duplicada && <span className="text-xs text-neutro-500">Complete os itens em amarelo para confirmar.</span>}
        <Button onClick={confirmar} disabled={saving || nota.duplicada || pendente} data-testid="nota-confirmar-btn"
          className={!pendente && !nota.duplicada && !saving ? "shadow-md shadow-brand-600/30 animate-in zoom-in-95 duration-300" : ""}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{saving ? "Importando..." : "Confirmar entrada"}
        </Button>
      </footer>
    </section>
  );
}
