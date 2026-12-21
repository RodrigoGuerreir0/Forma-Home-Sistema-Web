import { useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, FileText, Plus, Upload, Trash2, ExternalLink, Download, Loader2, FolderDown, Landmark, FileStack, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Anel } from "@/components/Anel";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonLinhas, Skeleton } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { hojeISO } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { DistribuirPdfs, soPdfs } from "@/telas/financeiro/extratos-pdf/DistribuirPdfs";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const tamanho = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const lerBase64 = (f) => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => falha(r.error); r.readAsDataURL(f); });
const nomeComp = (c) => `${MESES_LONGOS[Number(c.slice(5, 7)) - 1]} de ${c.slice(0, 4)}`;

function MesDialog({ conta, competencia, arquivos, onClose, onMudou, enviar, enviando }) {
  const api = useApi();
  const input = useRef(null);
  const podeEditar = useEdicao();
  const [apagando, setApagando] = useState(null);
  const apagar = async (a) => {
    setApagando(a.id);
    try { await api("delete", `/fin/extratos-pdf/${a.id}`); toast.success("Extrato removido"); onMudou(); } catch (e) { toast.error(errMsg(e)); }
    setApagando(null);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg" data-testid="extrato-mes-dialog">
        <DialogHeader>
          <DialogTitle>{conta.nome}</DialogTitle>
          <p className="text-sm text-neutro-500">Extrato de {nomeComp(competencia)}</p>
        </DialogHeader>
        {arquivos.length ? (
          <ul className="divide-y rounded-md border">
            {arquivos.map((a, i) => {
              const an = entrada(i, { passo: 40 });
              return (
                <li key={a.id} className={`flex items-center gap-3 px-3 py-2.5 ${an.className}`} style={an.style}>
                  <FileText className="h-5 w-5 text-red-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm truncate" title={a.nome}>{a.nome}</div>
                    <div className="text-xs text-neutro-500">{tamanho(a.tamanho)} · enviado em {new Date(a.criado_em).toLocaleDateString("pt-BR")}</div>
                  </div>
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8" title="Abrir"><a href={`/api/fin/extratos-pdf/${a.id}/arquivo`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8" title="Baixar"><a href={`/api/fin/extratos-pdf/${a.id}/arquivo?baixar=1`}><Download className="h-4 w-4" /></a></Button>
                  {podeEditar && (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" title="Remover" disabled={apagando === a.id} onClick={() => apagar(a)}>
                      {apagando === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : <EstadoVazio icone={FileText} titulo="Nenhum PDF neste mês" compacto />}
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(e) => { enviar(conta.id, competencia, e.target.files); e.target.value = ""; }} />
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          {podeEditar && <Button onClick={() => input.current?.click()} disabled={enviando}>{enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Adicionar PDF</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Um mês de uma conta: com PDF, atrasado (passou e não tem), atual, futuro ou vazio. */
function Celula({ arqs, futuro, atual, atrasado, carregando, sobre, podeEditar, onAbrir, onEscolher, handlers, rotulo, testid }) {
  const base = "mx-auto flex h-11 w-full max-w-12 flex-col items-center justify-center rounded-md border transition-all duration-200";
  return (
    <div className="p-0.5" {...handlers} data-testid={testid}>
      {carregando ? (
        <div className={`${base} border-transparent`}><Loader2 className="h-4 w-4 animate-spin text-neutro-400" /></div>
      ) : arqs.length ? (
        <button type="button" onClick={onAbrir} title={arqs.map((a) => a.nome).join("\n")}
          className={`${base} ${sobre ? "border-brand-500 bg-brand-100 scale-105" : "border-brand-200 bg-brand-50 hover:bg-brand-100"} animate-in zoom-in-95 duration-300`}>
          <FileText className="h-4 w-4 text-brand-700" />
          <span className="text-[10px] font-medium text-brand-800">{rotulo || (arqs.length > 1 ? `${arqs.length} PDFs` : "PDF")}</span>
        </button>
      ) : futuro || !podeEditar ? (
        <div className={`${base} ${atrasado ? "border-dashed border-red-200 bg-red-50/40 text-red-400" : "border-transparent text-neutro-300"}`} title={atrasado ? "Falta o extrato deste mês" : undefined}>
          {rotulo && <span className="text-[10px]">{rotulo}</span>}{atrasado && <AlertCircle className="h-3.5 w-3.5" />}
        </div>
      ) : (
        <button type="button" onClick={onEscolher} title={atrasado ? "Falta o extrato deste mês: clique ou solte o PDF" : "Anexar extrato"}
          className={`${base} border-dashed ${sobre ? "border-brand-500 bg-brand-50 scale-105" : atrasado ? "border-red-300 bg-red-50/60 text-red-500 hover:bg-red-50" : atual ? "border-brand-300 text-brand-400 hover:border-brand-500" : "border-neutro-300 text-neutro-300 hover:border-neutro-400 hover:text-neutro-500"}`}>
          {rotulo && <span className="text-[10px] font-medium">{rotulo}</span>}
          {atrasado ? <AlertCircle className="h-3.5 w-3.5" /> : <Plus className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}

export default function ExtratosPdf() {
  const api = useApi();
  const podeEditar = useEdicao();
  const hoje = hojeISO();
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)));
  const { data, error, reload } = useResource("/fin/extratos-pdf", { ano });
  const [aberto, setAberto] = useState(null);
  const [enviando, setEnviando] = useState(null);
  const [arrastando, setArrastando] = useState(null);
  const [sobreLote, setSobreLote] = useState(false);
  const [lote, setLote] = useState(null); // arquivos para distribuir
  const input = useRef(null);
  const inputLote = useRef(null);
  const alvo = useRef(null);

  /** Grava vários PDFs: [{ arquivo, contaId, competencia }]. Devolve true se gravou algum. */
  const enviarLote = async (itens) => {
    if (!itens.length) return false;
    let ok = 0;
    for (const it of itens) {
      setEnviando(`${it.contaId}|${it.competencia}`);
      try { await api("post", "/fin/extratos-pdf", { conta_id: it.contaId, competencia: it.competencia, nome: it.arquivo.name, base64: await lerBase64(it.arquivo) }); ok++; }
      catch (e) { toast.error(`${it.arquivo.name}: ${errMsg(e)}`); }
    }
    setEnviando(null);
    if (ok) toast.success(itens.length === 1 || new Set(itens.map((x) => x.competencia)).size === 1 ? `${ok} PDF(s) salvo(s) em ${nomeComp(itens[0].competencia)}` : `${ok} PDF(s) salvo(s)`);
    reload();
    return ok > 0;
  };
  const enviar = (contaId, competencia, lista) => {
    const fs = soPdfs(lista);
    if (fs.length) enviarLote(fs.map((arquivo) => ({ arquivo, contaId, competencia })));
  };
  const escolher = (contaId, competencia) => { alvo.current = { contaId, competencia }; input.current?.click(); };
  const distribuir = (lista) => { const fs = soPdfs(lista); if (fs.length) setLote(fs); };

  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <div className="space-y-4"><Skeleton className="h-12 w-72 rounded-xl" /><SkeletonLinhas n={4} colunas={6} /></div>;
  const mesAtual = hoje.slice(0, 7);
  const comps = MESES.map((_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const doMes = (cid, comp) => data.arquivos.filter((a) => a.conta_id === cid && a.competencia === comp);
  const passados = comps.filter((c) => c <= mesAtual);
  const esperados = data.contas.length * passados.length;
  const feitos = data.contas.reduce((a, c) => a + passados.filter((m) => doMes(c.id, m).length).length, 0);
  const atrasados = data.contas.reduce((a, c) => a + passados.filter((m) => m < mesAtual && !doMes(c.id, m).length).length, 0);
  const contaAberta = aberto && data.contas.find((c) => c.id === aberto.contaId);

  const celula = (conta, c, rotulo) => {
    const arqs = doMes(conta.id, c);
    const futuro = c > mesAtual;
    const chave = `${conta.id}|${c}`;
    const handlers = futuro || !podeEditar ? {} : {
      onDragOver: (e) => { e.preventDefault(); e.stopPropagation(); setArrastando(chave); },
      onDragLeave: () => setArrastando(null),
      onDrop: (e) => { e.preventDefault(); e.stopPropagation(); setArrastando(null); enviar(conta.id, c, e.dataTransfer.files); },
    };
    return (
      <Celula key={c} arqs={arqs} futuro={futuro} atual={c === mesAtual} atrasado={c < mesAtual && !arqs.length} carregando={enviando === chave} sobre={arrastando === chave}
        podeEditar={podeEditar} rotulo={rotulo} handlers={handlers} testid={`extrato-celula-${conta.id}-${c}`}
        onAbrir={() => setAberto({ contaId: conta.id, competencia: c })} onEscolher={() => escolher(conta.id, c)} />
    );
  };
  const progressoConta = (conta) => {
    const f = passados.filter((m) => doMes(conta.id, m).length).length;
    return { f, t: passados.length };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1 rounded-xl border bg-card p-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAno(ano - 1)} aria-label="Ano anterior" data-testid="extratos-ano-anterior"><ChevronLeft className="h-4 w-4" /></Button>
            <span key={ano} className="w-16 text-center text-sm font-semibold tnum animate-in fade-in zoom-in-95">{ano}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAno(ano + 1)} disabled={ano >= Number(hoje.slice(0, 4))} aria-label="Próximo ano" data-testid="extratos-ano-proximo"><ChevronRight className="h-4 w-4" /></Button>
          </div>
          {esperados > 0 && (
            <div className="flex items-center gap-3" data-testid="extratos-progresso">
              <Anel partes={[{ valor: feitos, cor: feitos === esperados ? "stroke-green-500" : "stroke-brand-500" }]} total={esperados} tamanho="h-12 w-12" espessura={4} rotulo={`${feitos} de ${esperados} extratos`}>
                <span className="text-[11px] font-bold tnum text-neutro-700">{Math.round((feitos / esperados) * 100)}%</span>
              </Anel>
              <div className="text-sm text-neutro-600">
                <b className="text-neutro-900"><Contador valor={feitos} /></b> de <span className="tnum">{esperados}</span> extratos anexados
                <div className={`text-xs ${atrasados ? "text-red-600" : "text-green-700"}`} data-testid="extratos-atrasados">{atrasados ? `${atrasados} mês(es) atrasado(s)` : "Nada atrasado"}</div>
              </div>
            </div>
          )}
        </div>
        {data.arquivos.length > 0 && (
          <Button asChild variant="outline" title="Baixa todos os PDFs do ano num .zip, em pastas por mês e por conta">
            <a href={`/api/fin/extratos-pdf/zip?competencia=${ano}`}><FolderDown className="h-4 w-4" />Baixar o ano inteiro (.zip)</a>
          </Button>
        )}
      </div>

      {podeEditar && data.contas.length > 0 && (
        <div onDragOver={(e) => { e.preventDefault(); setSobreLote(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSobreLote(false); }}
          onDrop={(e) => { e.preventDefault(); setSobreLote(false); distribuir(e.dataTransfer.files); }}
          className={`flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-3 transition-all duration-300 ${sobreLote ? "border-brand-500 bg-brand-50 scale-[1.01]" : "border-neutro-200 bg-neutro-50/50"}`}
          data-testid="extratos-soltar-varios">
          <span className={`grid place-items-center h-10 w-10 shrink-0 rounded-xl transition-colors ${sobreLote ? "bg-brand-600 text-white" : "bg-white text-neutro-400 ring-1 ring-neutro-200"}`}><FileStack className="h-5 w-5" /></span>
          <p className="flex-1 text-sm text-neutro-600"><b className="text-neutro-800">Solte vários PDFs aqui.</b> O mês e a conta saem do nome de cada arquivo, e você confere antes de gravar.</p>
          <Button variant="outline" size="sm" onClick={() => inputLote.current?.click()} data-testid="extratos-escolher-varios"><Upload className="h-4 w-4" />Escolher PDFs</Button>
        </div>
      )}

      <p className="text-xs text-neutro-500">{podeEditar
        ? "Clique num mês vazio para anexar o PDF do extrato (ou arraste o arquivo em cima dele). Meses em vermelho já passaram e estão sem extrato."
        : "Clique num mês com PDF para abrir ou baixar o extrato."}</p>

      {!data.contas.length ? (
        <Card className="shadow-none"><EstadoVazio icone={Landmark} titulo="Nenhuma conta bancária" texto="Cadastre as contas bancárias em Contas e categorias para anexar os extratos." /></Card>
      ) : (
        <>
          {/* telas largas: tabela */}
          <Card className="hidden md:block shadow-none overflow-x-auto">
            <table className="w-full text-sm min-w-[860px] table-fixed" data-testid="extratos-pdf">
              <thead>
                <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
                  <th className="text-left font-medium px-4 py-2.5 w-[230px]">Conta</th>
                  {comps.map((c, i) => {
                    const tem = data.arquivos.some((a) => a.competencia === c);
                    const atual = c === mesAtual;
                    return (
                      <th key={c} className={`font-medium py-2 text-center ${atual ? "bg-brand-50 text-brand-800" : ""}`}>
                        <div className={atual ? "font-bold" : ""}>{MESES[i]}</div>
                        {atual && <div className="text-[9px] uppercase tracking-wide text-brand-600">atual</div>}
                        {tem ? <a href={`/api/fin/extratos-pdf/zip?competencia=${c}`} title={`Baixar todos os extratos de ${nomeComp(c)}`} className="inline-flex text-neutro-400 hover:text-brand-700"><FolderDown className="h-3.5 w-3.5" /></a> : !atual && <div className="h-3.5" />}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {data.contas.map((conta, k) => {
                  const p = progressoConta(conta);
                  const a = entrada(k, { passo: 40 });
                  return (
                    <tr key={conta.id} className={`border-b last:border-0 ${a.className}`} style={a.style}>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Anel partes={[{ valor: p.f, cor: p.f === p.t ? "stroke-green-500" : "stroke-brand-500" }]} total={p.t} tamanho="h-8 w-8" espessura={4} rotulo={`${p.f} de ${p.t}`}>
                            <span className="text-[9px] font-bold tnum text-neutro-600">{p.f}</span>
                          </Anel>
                          <div className="min-w-0">
                            <div className="font-medium text-neutro-800 truncate" title={conta.nome}>{conta.nome}</div>
                            <div className="text-xs text-neutro-500 truncate">{conta.banco}{conta.tipo === "aplicacao" ? " · aplicação" : ""}</div>
                          </div>
                        </div>
                      </td>
                      {comps.map((c) => <td key={c} className={c === mesAtual ? "bg-brand-50/60" : ""}>{celula(conta, c)}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* celular: um cartão por conta, meses em grade */}
          <div className="md:hidden space-y-3" data-testid="extratos-pdf-celular">
            {data.contas.map((conta, k) => {
              const p = progressoConta(conta);
              const a = entrada(k, { passo: 40 });
              return (
                <Card key={conta.id} className={`shadow-none p-3 ${a.className}`} style={a.style}>
                  <div className="flex items-center gap-2.5 mb-2">
                    <Anel partes={[{ valor: p.f, cor: p.f === p.t ? "stroke-green-500" : "stroke-brand-500" }]} total={p.t} tamanho="h-9 w-9" espessura={4} rotulo={`${p.f} de ${p.t}`}>
                      <span className="text-[10px] font-bold tnum text-neutro-600">{p.f}</span>
                    </Anel>
                    <div className="min-w-0">
                      <div className="font-medium text-neutro-800 truncate">{conta.nome}</div>
                      <div className="text-xs text-neutro-500">{conta.banco}{conta.tipo === "aplicacao" ? " · aplicação" : ""}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {comps.map((c, i) => (
                      <div key={c} className={`rounded-lg ${c === mesAtual ? "bg-brand-50 ring-1 ring-brand-200" : ""}`}>
                        <div className={`text-center text-[10px] ${c === mesAtual ? "font-bold text-brand-800" : "text-neutro-500"}`}>{MESES[i]}</div>
                        {celula(conta, c)}
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <input ref={input} type="file" accept="application/pdf,.pdf" multiple className="hidden"
        onChange={(e) => { if (alvo.current) enviar(alvo.current.contaId, alvo.current.competencia, e.target.files); e.target.value = ""; }} />
      <input ref={inputLote} type="file" accept="application/pdf,.pdf" multiple className="hidden" data-testid="extratos-varios-input"
        onChange={(e) => { distribuir(e.target.files); e.target.value = ""; }} />

      {aberto && contaAberta && (
        <MesDialog conta={contaAberta} competencia={aberto.competencia} arquivos={doMes(aberto.contaId, aberto.competencia)}
          onClose={() => setAberto(null)} onMudou={reload} enviar={enviar} enviando={enviando === `${aberto.contaId}|${aberto.competencia}`} />
      )}
      {lote && <DistribuirPdfs arquivos={lote} contas={data.contas} enviar={enviarLote} onClose={() => setLote(null)} />}
    </div>
  );
}
