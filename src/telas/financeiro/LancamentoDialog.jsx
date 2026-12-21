import { useEffect, useState } from "react";
import { Plus, Trash2, Lightbulb, Check, PackagePlus, FileDown, Loader2, PackageCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AnexosPainel } from "@/components/AnexosPainel";
import { pedirXmlCompleto } from "@/lib/fiscal";
import { SelectBusca } from "@/components/ui/select-busca";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { DevolucaoSecao } from "@/telas/financeiro/DevolucaoSecao";
import { FreteSecao } from "@/telas/financeiro/FreteSecao";
import { useEdicao } from "@/lib/edicao";

function LinhaVinculo({ v, idx, notas, atual, onChange, onRemove, podeEditar }) {
  const n = notas.find((x) => x.id === v.nota_id);
  const jaNeste = atual.find((x) => x.nota_id === v.nota_id)?.valor || 0;
  const aberto = n ? n.em_aberto + jaNeste : 0;
  const opcoes = notas.filter((x) => x.em_aberto > 0.005 || atual.some((a) => a.nota_id === x.id) || x.id === v.nota_id);
  return (
    <div className="grid grid-cols-12 gap-2 items-start" data-testid={`vinculo-linha-${idx}`}>
      <div className="col-span-7">
        <Select value={v.nota_id} onValueChange={(id) => onChange({ ...v, nota_id: id })} disabled={!podeEditar}>
          <SelectTrigger data-testid={`vinculo-nota-select-${idx}`}><SelectValue placeholder="Selecione a nota" /></SelectTrigger>
          <SelectContent>
            {opcoes.map((x) => <SelectItem key={x.id} value={x.id}>NF {x.numero} · {x.fornecedor} · {dataBR(x.data_emissao)} · {brl(x.valor_total)}</SelectItem>)}
          </SelectContent>
        </Select>
        {n && <div className="text-xs text-neutro-500 mt-1">Em aberto para este pagamento: {brl(aberto)}</div>}
      </div>
      <Input className="col-span-4" type="number" step="0.01" min="0" value={v.valor} onChange={(e) => onChange({ ...v, valor: e.target.value })} disabled={!podeEditar} data-testid={`vinculo-valor-${idx}`} />
      {podeEditar && <Button variant="ghost" size="icon" className="col-span-1" onClick={onRemove} data-testid={`vinculo-remover-${idx}`}><Trash2 className="h-4 w-4" /></Button>}
    </div>
  );
}

function Sugestoes({ lista, onLigar }) {
  if (!lista.length) return null;
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50/60 p-3 space-y-2" data-testid="sugestoes-notas">
      <div className="flex items-center gap-1.5 text-sm font-medium text-amber-900"><Lightbulb className="h-4 w-4" />Sugestões pelo valor e pela data</div>
      {lista.slice(0, 5).map((x) => (
        <div key={`${x.origem}-${x.id}`} className="flex items-center gap-2 rounded bg-white border px-2.5 py-1.5" data-testid={`sugestao-${x.id}`}>
          <div className="min-w-0 flex-1 text-sm">
            <div className="truncate"><b>{x.rotulo}</b> · {x.nome}</div>
            <div className="text-xs text-neutro-500">
              Emitida em {dataBR(x.data)} ({x.dias > 0 ? `${x.dias} dia(s) antes do pagamento` : x.dias < 0 ? `${-x.dias} dia(s) depois` : "no mesmo dia"}) · {brl(x.valor)}
              {x.origem === "fiscal" && <Badge variant="outline" className="ml-1.5 py-0 text-[10px]">do Fiscal</Badge>}
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => onLigar(x)} data-testid={`sugestao-ligar-${x.id}`}><Check className="h-4 w-4 mr-1" />Ligar</Button>
        </div>
      ))}
      <p className="text-[11px] text-amber-800">Nada é ligado sozinho: clique em Ligar, confira o valor e depois em Salvar.</p>
    </div>
  );
}

/** Janela de detalhes (o painel lateral da lista usa o mesmo corpo). */
export function LancamentoDialog({ lanc, onClose, onSaved, onAnexos }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="lancamento-dialog">
        <DialogHeader><DialogTitle>Detalhes do lançamento</DialogTitle></DialogHeader>
        <LancamentoCorpo lanc={lanc} onClose={onClose} onSaved={() => onSaved()} onAnexos={onAnexos} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Notas ligadas, frete, devolução, anexos e observação de um lançamento, com Salvar/Excluir.
 * onSaved({ excluido }) depois de salvar ou excluir. onSujo(bool) avisa se há alteração não salva.
 */
export function LancamentoCorpo({ lanc, onClose, onSaved, onAnexos, onSujo, rotuloFechar }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: notas } = useResource("/fin/notas");
  const pagamento = lanc.valor < 0 && !lanc.transferencia;
  const [obs, setObs] = useState(lanc.observacao || "");
  const [vinc, setVinc] = useState(lanc.vinculos.map((v) => ({ nota_id: v.nota_id, valor: String(v.valor) })));
  const [fisc, setFisc] = useState((lanc.docs_fiscais || []).map((d) => ({ doc_id: d.doc_id, valor: String(d.valor_ligado) })));
  const { data: sugestoes } = useResource(pagamento ? `/fin/lancamentos/${lanc.id}/sugestoes` : null);
  const { data: fiscais } = useResource(pagamento ? `/fin/lancamentos/${lanc.id}/fiscais-disponiveis` : null);
  const [saving, setSaving] = useState(false);
  const [pedindo, setPedindo] = useState(null);
  const router = useRouter();
  const infoFiscal = (id) => ({ ...((fiscais || []).find((d) => d.id === id) || {}), ...((lanc.docs_fiscais || []).find((d) => d.doc_id === id) || {}), ...(atualizados[id] || {}) });
  // salva as ligações e abre a nota em Importar XML; depois de importar, volta para os lançamentos
  const darEntrada = (docId) => salvar(() => router.push(`/fiscal/importar-xml?doc=${docId}&volta=${encodeURIComponent("/financeiro/lancamentos")}`));
  const [atualizados, setAtualizados] = useState({});
  const pedirXml = async (docId) => {
    setPedindo(docId);
    if (await pedirXmlCompleto(api, docId)) {
      const lista = await api("get", `/fin/lancamentos/${lanc.id}/fiscais-disponiveis`).catch(() => []);
      const d = lista.find((x) => x.id === docId);
      if (d) setAtualizados((a) => ({ ...a, [docId]: { resumo: d.resumo } }));
    }
    setPedindo(null);
  };
  const sujo = obs !== (lanc.observacao || "")
    || JSON.stringify(vinc) !== JSON.stringify(lanc.vinculos.map((v) => ({ nota_id: v.nota_id, valor: String(v.valor) })))
    || JSON.stringify(fisc) !== JSON.stringify((lanc.docs_fiscais || []).map((d) => ({ doc_id: d.doc_id, valor: String(d.valor_ligado) })));
  useEffect(() => { onSujo?.(sujo); }, [sujo, onSujo]);
  const total = vinc.reduce((s, v) => s + (Number(v.valor) || 0), 0) + fisc.reduce((s, v) => s + (Number(v.valor) || 0), 0);
  const restante = Math.abs(lanc.valor) - total;

  const adicionar = () => setVinc([...vinc, { nota_id: "", valor: String(Math.max(restante, 0).toFixed(2)) }]);
  const excluir = async (inteira) => {
    const msg = inteira ? `Excluir os ${lanc.importacao_qtd} lançamentos desta importação?` : "Excluir este lançamento?";
    if (!window.confirm(msg)) return;
    try {
      const r = await api("delete", `/fin/lancamentos/${lanc.id}${inteira ? "?importacao_inteira=true" : ""}`);
      toast.success(`${r.excluidos} lançamento(s) excluído(s)`);
      onSujo?.(false);
      onSaved({ excluido: true });
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const salvar = async (depois) => {
    const lista = vinc.filter((v) => v.nota_id);
    if (lista.some((v) => !(Number(v.valor) > 0))) return toast.error("Informe valores maiores que zero");
    if (restante < -0.005) return toast.error("A soma das notas passa do valor do pagamento");
    setSaving(true);
    try {
      if (obs !== (lanc.observacao || "")) await api("patch", `/fin/lancamentos/${lanc.id}`, { observacao: obs });
      if (pagamento) await api("put", `/fin/lancamentos/${lanc.id}/vinculos`, { vinculos: lista.map((v) => ({ nota_id: v.nota_id, valor: Number(v.valor) })) });
      const listaF = fisc.filter((v) => v.doc_id);
      if (listaF.some((v) => !(Number(v.valor) > 0))) throw { response: { data: { detail: "Informe valores maiores que zero nas notas do Fiscal" } } };
      if (pagamento) await api("put", `/fin/lancamentos/${lanc.id}/docs-fiscais`, { docs: listaF.map((v) => ({ doc_id: v.doc_id, valor: Number(v.valor) })) });
      onSujo?.(false);
      if (depois) return depois();
      toast.success("Lançamento atualizado");
      onSaved({});
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
        <div className="rounded-md bg-neutro-50 px-4 py-3 text-sm flex flex-wrap justify-between gap-2">
          <span><b>{dataBR(lanc.data)}</b> · {lanc.descricao} <span className="text-neutro-500">· {lanc.conta_nome}</span></span>
          <span className={`tnum font-semibold ${pagamento ? "text-red-700" : "text-green-700"}`}>{brl(lanc.valor)}</span>
        </div>
        {pagamento && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Notas de compra pagas com este lançamento</Label>
              {podeEditar && <Button variant="outline" size="sm" onClick={adicionar} disabled={!notas} data-testid="vinculo-adicionar-btn"><Plus className="h-4 w-4 mr-1" />Ligar nota</Button>}
            </div>
            {podeEditar && <Sugestoes lista={(sugestoes || []).filter((x) => !(x.origem === "compra" ? vinc : fisc).some((v) => (v.nota_id || v.doc_id) === x.id))}
              onLigar={(x) => {
                const valor = String(Math.min(x.em_aberto || x.valor, Math.max(restante, 0) || x.valor).toFixed(2));
                if (x.origem === "compra") setVinc([...vinc.filter((v) => v.nota_id), { nota_id: x.id, valor }]);
                else setFisc([...fisc.filter((v) => v.doc_id), { doc_id: x.id, valor }]);
                toast.success(`${x.rotulo} adicionada. Confira e clique em Salvar.`);
              }} />}
            {vinc.length === 0 && fisc.length === 0 && <p className="text-sm text-neutro-500">Nenhuma nota ligada.</p>}
            {notas && vinc.map((v, idx) => (
              <LinhaVinculo key={idx} idx={idx} v={v} notas={notas} atual={lanc.vinculos} podeEditar={podeEditar}
                onChange={(nv) => setVinc(vinc.map((x, i) => (i === idx ? nv : x)))} onRemove={() => setVinc(vinc.filter((_, i) => i !== idx))} />
            ))}
            <div className="flex items-center justify-between pt-2">
              <Label className="text-sm">Notas do Fiscal (NF-e / NFS-e recebidas)</Label>
              {podeEditar && <Button variant="outline" size="sm" onClick={() => setFisc([...fisc, { doc_id: "", valor: String(Math.max(restante, 0).toFixed(2)) }])} disabled={!fiscais} data-testid="fiscal-ligar-btn"><Plus className="h-4 w-4 mr-1" />Ligar nota do Fiscal</Button>}
            </div>
            {fisc.map((v, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-start" data-testid={`fiscal-linha-${idx}`}>
                <div className="col-span-7">
                  {podeEditar ? (
                    <SelectBusca value={v.doc_id} placeholder="Selecione a nota" busca="Pesquisar fornecedor, nº ou valor..."
                      onChange={(id) => setFisc(fisc.map((x, i) => (i === idx ? { ...x, doc_id: id } : x)))}
                      opcoes={(fiscais || []).filter((d) => d.id === v.doc_id || !fisc.some((x) => x.doc_id === d.id)).map((d) => [d.id, `${d.tipo === "nfse" ? "NFS-e" : "NF-e"} ${d.numero} · ${d.emitente_nome} · ${dataBR(d.data_emissao)} · ${brl(d.valor)}`])} />
                  ) : (() => {
                    // só consulta: mostra a nota ligada como texto
                    const d = infoFiscal(v.doc_id);
                    return <div className="rounded-md border bg-neutro-50 px-3 py-2 text-sm truncate">{d.tipo === "nfse" ? "NFS-e" : "NF-e"} {d.numero} · {d.emitente_nome}</div>;
                  })()}
                </div>
                <Input className="col-span-4" type="number" step="0.01" min="0" value={v.valor} onChange={(e) => setFisc(fisc.map((x, i) => (i === idx ? { ...x, valor: e.target.value } : x)))} disabled={!podeEditar} />
                {podeEditar && <Button variant="ghost" size="icon" className="col-span-1" onClick={() => setFisc(fisc.filter((_, i) => i !== idx))}><Trash2 className="h-4 w-4" /></Button>}
                {v.doc_id && (() => {
                  const d = infoFiscal(v.doc_id);
                  if (d.tipo === "nfse") return <p className="col-span-12 -mt-1 text-xs text-neutro-500">Nota de serviço: não entra no estoque.</p>;
                  if (d.importada) return <p className="col-span-12 -mt-1 text-xs text-green-700 flex items-center gap-1"><PackageCheck className="h-3.5 w-3.5" />Já deu entrada no estoque.</p>;
                  if (!podeEditar) return <p className="col-span-12 -mt-1 text-xs text-neutro-500">Esta NF-e ainda não entrou no estoque.</p>;
                  return (
                    <div className="col-span-12 -mt-1 flex flex-wrap items-center gap-2">
                      {d.resumo ? (
                        <>
                          <span className="text-xs text-amber-800">Para dar entrada no estoque, falta o XML completo desta NF-e.</span>
                          <Button size="sm" variant="outline" className="h-7" disabled={pedindo === v.doc_id} onClick={() => pedirXml(v.doc_id)} data-testid={`fiscal-pedir-xml-${idx}`}>
                            {pedindo === v.doc_id ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <FileDown className="h-3.5 w-3.5 mr-1" />}Pedir XML completo
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-neutro-500">Esta NF-e ainda não entrou no estoque.</span>
                          <Button size="sm" className="h-7" disabled={saving} onClick={() => darEntrada(v.doc_id)} data-testid={`fiscal-dar-entrada-${idx}`}>
                            <PackagePlus className="h-3.5 w-3.5 mr-1" />Dar entrada no estoque
                          </Button>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            ))}
            {(vinc.length > 0 || fisc.length > 0) && (
              <p className={`text-xs tnum ${restante < -0.005 ? "text-red-700" : "text-neutro-500"}`} data-testid="vinculo-restante">
                Ligado: {brl(total)} · {restante < -0.005 ? `excede o pagamento em ${brl(-restante)}` : `sem nota: ${brl(restante)}`}
              </p>
            )}
          </div>
        )}
        {pagamento && lanc.categoria_sistema === "frete_compra" && <FreteSecao lanc={lanc} obs={obs} onSaved={onSaved} />}
        {lanc.valor > 0 && !lanc.transferencia && <DevolucaoSecao lanc={lanc} onSaved={onSaved} />}
        <div className="space-y-2">
          <Label className="text-sm">Recibos, boletos e comprovantes (PDF)</Label>
          <AnexosPainel caminho={`/fin/lancamentos/${lanc.id}`} origem="lancamento" compacto onChange={onAnexos} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-sm">Observação</Label>
          <Textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} disabled={!podeEditar} data-testid="lancamento-obs-input" />
        </div>
        <DialogFooter className="sm:justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {podeEditar && <Button variant="ghost" className="text-red-700" onClick={() => excluir(false)} data-testid="lancamento-excluir-btn">Excluir</Button>}
            {podeEditar && lanc.importacao_qtd > 1 && (
              <Button variant="ghost" className="text-red-700" onClick={() => excluir(true)} data-testid="lancamento-excluir-importacao-btn">Excluir importação ({lanc.importacao_qtd})</Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} data-testid="lancamento-cancelar-btn">{rotuloFechar || (podeEditar ? "Cancelar" : "Fechar")}</Button>
            {podeEditar && <Button onClick={() => salvar()} disabled={saving || restante < -0.005} data-testid="lancamento-salvar-btn">Salvar</Button>}
          </div>
        </DialogFooter>
    </div>
  );
}

/** Janela só com os PDFs do lançamento (aberta pelo clipe da lista). */
export function AnexosLancamentoDialog({ lanc, onClose, onChange }) {
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="anexos-lanc-dialog">
        <DialogHeader>
          <DialogTitle>Anexos do lançamento</DialogTitle>
          <DialogDescription>
            {dataBR(lanc.data)} · {lanc.descricao} · {brl(lanc.valor)}. Guarde aqui recibos, boletos pagos, guias e comprovantes (PDF). Eles vão junto no relatório para a contabilidade.
          </DialogDescription>
        </DialogHeader>
        <AnexosPainel caminho={`/fin/lancamentos/${lanc.id}`} origem="lancamento" onChange={onChange} />
      </DialogContent>
    </Dialog>
  );
}
