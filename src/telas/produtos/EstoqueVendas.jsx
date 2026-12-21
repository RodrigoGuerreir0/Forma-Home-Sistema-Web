import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link2, AlertTriangle, CheckCircle2, Undo2, ChevronDown, ChevronUp, Plus, RotateCcw, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);
const lerNum = (t) => Number(String(t ?? "").replace(/\./g, "").replace(",", ".")) || 0;

/** Lista de SKUs das notas e a qual produto cada um está ligado. */
function Skus({ skus, produtos, onMudou, onCriarProduto }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [mostrarTodos, setMostrarTodos] = useState(false);
  const [salvando, setSalvando] = useState(null);
  const lista = mostrarTodos ? skus : skus.filter((s) => !s.produto_id);
  const opcoes = [["", "Sem produto"], ...produtos.map((p) => [p.id, p.nome])];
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
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-neutro-800">Códigos (SKU) das notas de venda</div>
        <button className="text-xs text-brand-700 hover:underline" onClick={() => setMostrarTodos(!mostrarTodos)}>
          {mostrarTodos ? "Mostrar só os sem vínculo" : `Mostrar todos (${skus.length})`}
        </button>
      </div>
      {!lista.length ? (
        <p className="text-sm text-green-700 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" />Todos os SKUs vendidos estão ligados a um produto.</p>
      ) : (
        <div className="rounded-md border divide-y max-h-[420px] overflow-y-auto">
          {lista.map((s) => (
            <div key={s.codigo} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_260px_auto] items-center px-3 py-2">
              <div className="min-w-0">
                <div className="font-mono text-xs text-neutro-800">{s.codigo}</div>
                <div className="text-xs text-neutro-500 truncate" title={s.descricao}>{s.descricao || "—"} · {num(s.quantidade)} un. em {num(s.notas)} nota(s)</div>
              </div>
              {podeEditar
                ? <SelectBusca value={s.produto_id || ""} onChange={(v) => ligar(s.codigo, v)} opcoes={opcoes} placeholder="Ligar a um produto" testid={`sku-${s.codigo}`} />
                : <span className={`text-sm truncate ${s.produto_id ? "text-neutro-800" : "text-amber-700"}`}>{produtos.find((p) => p.id === s.produto_id)?.nome || "Sem produto"}</span>}
              <div className="flex items-center gap-1 justify-end">
                {salvando === s.codigo ? <Loader2 className="h-4 w-4 animate-spin text-neutro-400" /> : !s.produto_id && podeEditar && onCriarProduto && (
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => onCriarProduto(s)} title="Cadastrar um produto novo já ligado a este SKU">
                    <Plus className="h-3.5 w-3.5" />Novo produto
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DevolucaoDialog({ id, onClose, onSaved }) {
  const api = useApi();
  const { data } = useResource(`/estoque-vendas/devolucoes/${id}`);
  const { data: insumos } = useResource("/insumos");
  const [linhas, setLinhas] = useState(null);
  const [extra, setExtra] = useState("");
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    if (data && !linhas) setLinhas(data.insumos.map((i) => ({ ...i, marcado: true, qtd: String(i.quantidade).replace(".", ",") })));
  }, [data, linhas]);
  const salvar = async (nenhum) => {
    setSalvando(true);
    try {
      const itens = nenhum ? [] : linhas.filter((l) => l.marcado && lerNum(l.qtd) > 0).map((l) => ({ insumo_id: l.insumo_id, quantidade: lerNum(l.qtd), custo_unitario: l.custo_unitario }));
      await api("post", `/estoque-vendas/devolucoes/${id}`, { itens });
      toast.success(itens.length ? `${itens.length} insumo(s) voltaram ao estoque` : "Devolução registrada sem retorno ao estoque");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  const adicionar = (iid) => {
    const ins = insumos.find((i) => i.id === iid);
    if (!ins || linhas.some((l) => l.insumo_id === iid)) return;
    setLinhas([...linhas, { insumo_id: iid, nome: ins.nome, unidade: ins.unidade, quantidade: 0, custo_unitario: ins.custo_medio, marcado: true, qtd: "" }]);
    setExtra("");
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Devolução de venda — o que volta ao estoque?</DialogTitle></DialogHeader>
        {!data || !linhas ? <p className="text-sm text-neutro-500">Carregando...</p> : (
          <div className="space-y-4 text-sm">
            <div className="rounded-md bg-neutro-50 px-3 py-2 space-y-0.5">
              <div><b>NF {data.nota.numero}</b> · {dataBR(data.nota.data)} · {data.nota.cliente} · <span className="tnum">{brl(data.nota.valor)}</span></div>
              <div className="text-xs text-neutro-500">{data.nota.itens.map((i) => `${num(i.quantidade)}× ${i.descricao || i.codigo}`).join("; ")}</div>
              {data.venda_referenciada && <div className="text-xs text-neutro-500">Devolve a venda NF {data.venda_referenciada.numero}{data.venda_referenciada.baixada ? " (a sugestão usa os insumos baixados nessa venda)" : ""}</div>}
            </div>
            {data.aviso && <p className="text-xs text-amber-700 flex items-start gap-1.5"><AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />{data.aviso}</p>}
            <p className="text-xs text-neutro-500">Marque só o que vai voltar para o estoque e ajuste as quantidades. O que não for marcado é considerado perdido.</p>
            <div className="rounded-md border divide-y">
              {linhas.map((l, i) => (
                <div key={l.insumo_id} className="grid grid-cols-[24px_minmax(0,1fr)_120px_40px] items-center gap-2 px-3 py-2">
                  <Checkbox checked={l.marcado} onCheckedChange={(v) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, marcado: !!v } : x)))} />
                  <span className={`truncate ${l.marcado ? "" : "text-neutro-400 line-through"}`} title={l.nome}>{l.nome}</span>
                  <Input value={l.qtd} onChange={(e) => setLinhas(linhas.map((x, j) => (j === i ? { ...x, qtd: e.target.value } : x)))} className="h-8 tnum text-right" inputMode="decimal" disabled={!l.marcado} />
                  <span className="text-xs text-neutro-500">{l.unidade}</span>
                </div>
              ))}
              {!linhas.length && <p className="px-3 py-3 text-neutro-500">Nenhum insumo sugerido.</p>}
            </div>
            {insumos && (
              <div className="max-w-sm">
                <SelectBusca value={extra} onChange={adicionar} placeholder="+ Adicionar outro insumo"
                  opcoes={insumos.filter((i) => (i.grupo || "producao") === "producao" && !linhas.some((l) => l.insumo_id === i.id)).map((i) => [i.id, i.nome])} />
              </div>
            )}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => salvar(true)} disabled={!linhas || salvando}>Nada volta ao estoque</Button>
          <Button onClick={() => salvar(false)} disabled={!linhas || salvando || !linhas.some((l) => l.marcado && lerNum(l.qtd) > 0)}>Devolver ao estoque</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_DEV = { devolvida: ["Insumos devolvidos", "text-green-700"], sem_retorno: ["Nada voltou", "text-neutro-500"] };

export default function EstoqueVendas({ produtos, onCriarProduto, versao, onMudou }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/estoque-vendas", { v: versao });
  const { data: skus, reload: reloadSkus } = useResource("/estoque-vendas/skus", { v: versao });
  const [aberto, setAberto] = useState(false);
  const [inicio, setInicio] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [dev, setDev] = useState(null);
  const [verDev, setVerDev] = useState(false);
  useEffect(() => { if (data && inicio === null) setInicio(data.inicio || ""); }, [data, inicio]);
  const recarregar = () => { reload(); reloadSkus(); onMudou?.(); };

  const salvarInicio = async () => {
    setSalvando(true);
    try {
      const r = await api("put", "/estoque-vendas/inicio", { data: inicio || null });
      toast.success(inicio ? `Data salva · ${num(r.baixadas)} nota(s) baixada(s)${r.revertidas ? `, ${num(r.revertidas)} baixa(s) desfeita(s)` : ""}` : "Baixa automática desligada");
      recarregar();
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };
  const desfazerDev = async (id) => {
    try { await api("post", `/estoque-vendas/devolucoes/${id}/desfazer`); toast.success("Análise desfeita"); recarregar(); } catch (e) { toast.error(errMsg(e)); }
  };

  if (!data || !skus) return null;
  const semVinculo = skus.filter((s) => !s.produto_id).length;
  const pendDev = data.devolucoes.filter((d) => !d.estoque_status);
  const alerta = semVinculo > 0 || pendDev.length > 0 || data.insumos_negativos.length > 0 || !data.inicio;

  return (
    <Card className={`shadow-none mb-5 ${alerta ? "border-amber-200" : ""}`} data-testid="estoque-vendas">
      <CardHeader className="pb-3 cursor-pointer" onClick={() => setAberto(!aberto)}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2"><Link2 className="h-4 w-4 text-neutro-400" />Estoque pelas notas de venda</CardTitle>
            <p className="text-xs text-neutro-500 mt-1">
              {data.inicio
                ? <>Desde {dataBR(data.inicio)}: <b>{num(data.notas_baixadas)}</b> nota(s) já deram baixa nos insumos
                    {data.notas_pendentes ? <> · <span className="text-amber-700">{num(data.notas_pendentes)} aguardando vínculo de SKU</span></> : null}
                    {pendDev.length ? <> · <span className="text-amber-700">{pendDev.length} devolução(ões) para analisar</span></> : null}</>
                : "Desligado. Escolha a data de início para as notas de venda darem baixa nos insumos automaticamente."}
            </p>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">{aberto ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button>
        </div>
      </CardHeader>
      {aberto && (
        <CardContent className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="space-y-2">
              <div className="text-sm font-medium text-neutro-800">Data de início</div>
              <p className="text-xs text-neutro-500">Notas de venda a partir desta data dão baixa nos insumos (pela ficha técnica do produto) e entram no CMV. Use o dia em que você contou o estoque de insumos. Notas anteriores ficam só no faturamento.</p>
              {podeEditar ? <div className="flex items-center gap-2">
                <div className="w-44"><DateField value={inicio || ""} onChange={setInicio} /></div>
                <Button onClick={salvarInicio} disabled={salvando || (inicio || "") === (data.inicio || "")} data-testid="estoque-vendas-salvar">{salvando ? "Processando..." : "Salvar"}</Button>
              </div> : <p className="text-sm font-medium tnum">{data.inicio ? dataBR(data.inicio) : "Não definida"}</p>}
              {data.insumos_negativos.length > 0 && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  <div className="font-medium flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" />Insumos com estoque negativo (falta dar entrada de nota de compra):</div>
                  <div className="mt-1">{data.insumos_negativos.map((i) => `${i.nome} (${num(i.estoque_atual, 2)} ${i.unidade})`).join(" · ")}</div>
                </div>
              )}
            </div>
            <Skus skus={skus} produtos={produtos || []} onMudou={recarregar} onCriarProduto={onCriarProduto} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-neutro-800">Notas de devolução {data.inicio ? `desde ${dataBR(data.inicio)}` : ""}</div>
              {data.devolucoes.length > pendDev.length && (
                <button className="text-xs text-brand-700 hover:underline" onClick={() => setVerDev(!verDev)}>{verDev ? "Mostrar só as pendentes" : "Mostrar as já analisadas"}</button>
              )}
            </div>
            {!data.inicio ? <p className="text-xs text-neutro-500">Escolha a data de início primeiro.</p>
              : !(verDev ? data.devolucoes : pendDev).length ? <p className="text-sm text-green-700 flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" />Nenhuma devolução para analisar.</p>
              : (
                <div className="rounded-md border divide-y max-h-80 overflow-y-auto">
                  {(verDev ? data.devolucoes : pendDev).map((d) => (
                    <div key={d.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <Undo2 className="h-4 w-4 text-argila-600 shrink-0" />
                      <span className="tnum w-20 shrink-0">{dataBR(d.data_emissao)}</span>
                      <span className="flex-1 min-w-0 truncate">NF {d.numero} · {d.cliente_nome}</span>
                      <span className="tnum w-24 text-right">{brl(d.valor_total)}</span>
                      {d.estoque_status ? (
                        <span className="flex items-center gap-2 w-56 justify-end">
                          <span className={`text-xs ${STATUS_DEV[d.estoque_status]?.[1]}`}>{STATUS_DEV[d.estoque_status]?.[0] || d.estoque_status}</span>
                          {podeEditar && <Button size="sm" variant="ghost" className="h-7 text-xs text-neutro-500" onClick={() => desfazerDev(d.id)}><RotateCcw className="h-3 w-3" />Desfazer</Button>}
                        </span>
                      ) : (
                        <span className="w-56 flex justify-end">{podeEditar
                          ? <Button size="sm" className="h-8" onClick={() => setDev(d.id)} data-testid={`analisar-dev-${d.id}`}>Analisar</Button>
                          : <span className="text-xs text-amber-700">Aguardando análise</span>}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div>
        </CardContent>
      )}
      {dev && <DevolucaoDialog id={dev} onClose={() => setDev(null)} onSaved={() => { setDev(null); recarregar(); }} />}
    </Card>
  );
}
