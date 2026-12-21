"use client";
import { useEffect, useRef, useState } from "react";
import { Copy, Check, FileCode2, Printer, PackagePlus, FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EstadoErro } from "@/components/Estado";
import { brl, brl4, dataBR, num } from "@/lib/format";
import { parseNFe, custosRateados } from "@/lib/nfe";
import { entrada } from "@/lib/movimento";
import { fmtCnpj } from "@/telas/fiscal/Certificado";
import { TrilhaGrande } from "@/telas/fiscal/Trilha";
import { Situacao, SeloTipo } from "@/telas/fiscal/ListaNotas";
import { ComposicaoCusto } from "@/telas/fiscal/ComposicaoCusto";

/** Lê o XML da nota (só leitura: GET) e devolve os itens. */
function useItens(d) {
  const [estado, setEstado] = useState({ nota: null, erro: null });
  const [tentativa, setTentativa] = useState(0);
  const id = d?.id;
  const temXml = d && !d.resumo && d.tipo === "nfe";
  useEffect(() => {
    if (!temXml) { setEstado({ nota: null, erro: null }); return; }
    let vivo = true;
    setEstado({ nota: null, erro: null });
    fetch(`/api/fiscal/documentos/${id}/xml`)
      .then(async (r) => {
        if (!r.ok) {
          let msg = "O XML desta nota não está disponível.";
          try { msg = (await r.json()).detail || msg; } catch {}
          throw new Error(msg);
        }
        return r.text();
      })
      .then((xml) => vivo && setEstado({ nota: parseNFe(xml), erro: null }))
      .catch((e) => vivo && setEstado({ nota: null, erro: { response: { data: { detail: e.message || "Não foi possível ler o XML." } } } }));
    return () => { vivo = false; };
  }, [id, temXml, tentativa]);
  return { ...estado, temXml, recarregar: () => setTentativa((t) => t + 1) };
}

function Chave({ chave }) {
  const [copiou, setCopiou] = useState(false);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(chave);
      setCopiou(true);
      toast.success("Chave copiada");
      setTimeout(() => setCopiou(false), 1500);
    } catch {
      toast.error("Não foi possível copiar. Selecione e copie a chave.");
    }
  };
  return (
    <button type="button" onClick={copiar} title="Copiar a chave de acesso" data-testid="previa-chave"
      className="group w-full flex items-center gap-2 rounded-xl border bg-neutro-50 px-3 py-2 text-left hover:border-brand-300 hover:bg-brand-50/50 transition-colors">
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-wide text-neutro-500">Chave de acesso</span>
        <span className="block font-mono text-xs text-neutro-800 break-all tnum">{(chave || "").replace(/(\d{4})(?=\d)/g, "$1 ")}</span>
      </span>
      <span className={`grid place-items-center h-8 w-8 shrink-0 rounded-lg transition-colors ${copiou ? "bg-green-500 text-white" : "bg-white border text-neutro-500 group-hover:text-brand-700"}`}>
        {copiou ? <Check className="h-4 w-4 animate-in zoom-in-50 spin-in-12 duration-300" /> : <Copy className="h-4 w-4" />}
      </span>
    </button>
  );
}

/**
 * Painel lateral com a prévia da nota: trilha, chave para copiar, itens e XML/PDF, sem sair da lista.
 * As ações que gravam (pedir XML, dar entrada) vêm prontas da tela, que já confere a permissão.
 */
export function PreviaNota({ d: atual, onFechar, podeEditar, podeImportar, pedindo, onPedirXml, onImportar }) {
  // guarda a última nota para o painel não ficar vazio enquanto fecha
  const ultima = useRef(atual);
  if (atual) ultima.current = atual;
  const d = atual || ultima.current;
  const { nota, erro, temXml, recarregar } = useItens(d);
  const custos = nota ? custosRateados(nota) : null;
  return (
    <Sheet open={!!atual} onOpenChange={(o) => { if (!o) onFechar(); }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0" data-testid="fiscal-previa">
        {d && <div className="flex flex-col min-h-full">
          <SheetHeader className="p-5 pb-4 border-b bg-gradient-to-b from-neutro-50 to-white">
            <div className="flex items-center gap-2 pr-6">
              <SeloTipo d={d} />
              <span className="text-xs text-neutro-500 tnum">nº {d.numero || "—"} · {dataBR(d.data_emissao)}</span>
              <span className="ml-auto"><Situacao d={d} /></span>
            </div>
            <SheetTitle className="text-left leading-snug">{d.emitente_nome || "Emitente sem nome"}</SheetTitle>
            <SheetDescription className="text-left">CNPJ {fmtCnpj(d.emitente_cnpj)}</SheetDescription>
            <div className="text-3xl font-bold tnum text-neutro-900 animate-in fade-in slide-in-from-bottom-2 duration-500">{brl(d.valor)}</div>
          </SheetHeader>

          <div className="p-5 space-y-5 flex-1">
            <TrilhaGrande d={d} />
            <Chave chave={d.chave} />

            <div className="flex flex-wrap gap-2">
              {podeEditar && d.tipo === "nfe" && d.resumo && d.situacao === "autorizada" && (
                <Button onClick={() => onPedirXml(d)} disabled={pedindo === d.id} data-testid="previa-pedir">
                  {pedindo === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Pedir XML completo
                </Button>
              )}
              {podeImportar && d.tipo === "nfe" && !d.resumo && !d.importada && d.situacao === "autorizada" && (
                <Button onClick={() => onImportar(d)} data-testid="previa-importar"><PackagePlus className="h-4 w-4" />Dar entrada no estoque</Button>
              )}
              {!d.resumo && <>
                <Button asChild variant="outline" data-testid="previa-xml">
                  <a href={`/api/fiscal/documentos/${d.id}/xml?baixar=1`}><FileCode2 className="h-4 w-4" />XML</a>
                </Button>
                <Button asChild variant="outline" data-testid="previa-pdf">
                  <a href={d.tipo === "nfse" ? `/api/fiscal/documentos/${d.id}/pdf` : `/api/fiscal/documentos/${d.id}/espelho`} target="_blank" rel="noreferrer">
                    <Printer className="h-4 w-4" />PDF
                  </a>
                </Button>
              </>}
            </div>

            {d.resumo && d.tipo === "nfe" && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                A SEFAZ só liberou o resumo desta nota. Os itens aparecem depois que o XML completo for baixado.
              </p>
            )}

            {d.tipo === "nfse" && d.descricao && (
              <section>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-neutro-500 mb-1.5">Serviço</h4>
                <p className="text-sm text-neutro-800 whitespace-pre-line rounded-xl border bg-card p-3">{d.descricao}</p>
              </section>
            )}

            {temXml && (
              <section data-testid="previa-itens">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-neutro-500 mb-1.5">
                  Itens {nota && <span className="tnum">({nota.itens.length})</span>}
                </h4>
                {erro ? <EstadoErro erro={erro} onTentar={recarregar} compacto />
                  : !nota ? (
                    <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" style={{ opacity: 1 - i * 0.25 }} />)}</div>
                  ) : (
                    <div className="space-y-3">
                      <ComposicaoCusto nota={nota} total={custos.reduce((s, c) => s + c, 0)} testid="previa-composicao" compacto />
                      <ul className="rounded-xl border divide-y">
                        {nota.itens.map((it, i) => {
                          const ent = entrada(i, { passo: 35, limite: 15, de: "bottom-2" });
                          return (
                            <li key={i} className={`flex items-start gap-3 px-3 py-2 ${ent.className}`} style={ent.style}>
                              <span className="grid place-items-center h-6 w-6 shrink-0 rounded-md bg-neutro-100 text-[10px] font-bold text-neutro-500 tnum">{i + 1}</span>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium leading-snug">{it.xProd}</div>
                                <div className="text-xs text-neutro-500 tnum">{num(it.qCom)} {it.uCom} × {brl4(it.vUnCom)}{it.cProd ? ` · cód. ${it.cProd}` : ""}</div>
                              </div>
                              <span className="text-sm font-semibold tnum shrink-0">{brl(it.vProd)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
              </section>
            )}
          </div>
        </div>}
      </SheetContent>
    </Sheet>
  );
}
