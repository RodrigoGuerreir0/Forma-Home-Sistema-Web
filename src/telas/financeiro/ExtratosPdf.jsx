import { useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, FileText, Plus, Upload, Trash2, ExternalLink, Download, Loader2, FolderDown, Landmark } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, useResource, errMsg } from "@/lib/api";
import { hojeISO } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{conta.nome}</DialogTitle>
          <p className="text-sm text-neutro-500">Extrato de {nomeComp(competencia)}</p>
        </DialogHeader>
        {arquivos.length ? (
          <ul className="divide-y rounded-md border">
            {arquivos.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-3 py-2.5">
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
            ))}
          </ul>
        ) : <p className="text-sm text-neutro-500">Nenhum PDF neste mês.</p>}
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(e) => { enviar(conta.id, competencia, e.target.files); e.target.value = ""; }} />
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Fechar</Button>
          {podeEditar && <Button onClick={() => input.current?.click()} disabled={enviando}>{enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Adicionar PDF</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ExtratosPdf() {
  const api = useApi();
  const podeEditar = useEdicao();
  const hoje = hojeISO();
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)));
  const { data, reload } = useResource("/fin/extratos-pdf", { ano });
  const [aberto, setAberto] = useState(null);
  const [enviando, setEnviando] = useState(null);
  const [arrastando, setArrastando] = useState(null);
  const input = useRef(null);
  const alvo = useRef(null);

  const enviar = async (contaId, competencia, lista) => {
    const fs = [...(lista || [])].filter((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
    if (!fs.length) { toast.error("Escolha arquivos PDF"); return; }
    setEnviando(`${contaId}|${competencia}`);
    let ok = 0;
    for (const f of fs) {
      try { await api("post", "/fin/extratos-pdf", { conta_id: contaId, competencia, nome: f.name, base64: await lerBase64(f) }); ok++; }
      catch (e) { toast.error(`${f.name}: ${errMsg(e)}`); }
    }
    if (ok) toast.success(`${ok} PDF(s) salvo(s) em ${nomeComp(competencia)}`);
    setEnviando(null);
    reload();
  };
  const escolher = (contaId, competencia) => { alvo.current = { contaId, competencia }; input.current?.click(); };

  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const mesAtual = hoje.slice(0, 7);
  const comps = MESES.map((_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
  const doMes = (cid, comp) => data.arquivos.filter((a) => a.conta_id === cid && a.competencia === comp);
  const passados = comps.filter((c) => c <= mesAtual);
  const esperados = data.contas.length * passados.length;
  const feitos = data.contas.reduce((a, c) => a + passados.filter((m) => doMes(c.id, m).length).length, 0);
  const contaAberta = aberto && data.contas.find((c) => c.id === aberto.contaId);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 rounded-md border bg-card p-1">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAno(ano - 1)} aria-label="Ano anterior"><ChevronLeft className="h-4 w-4" /></Button>
            <span className="w-16 text-center text-sm font-semibold tnum">{ano}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setAno(ano + 1)} disabled={ano >= Number(hoje.slice(0, 4))} aria-label="Próximo ano"><ChevronRight className="h-4 w-4" /></Button>
          </div>
          {esperados > 0 && (
            <div className="text-sm text-neutro-600">
              <b className="tnum text-neutro-900">{feitos}</b> de <span className="tnum">{esperados}</span> extratos anexados
              <div className="mt-1 h-1.5 w-48 rounded-full bg-neutro-100"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${(feitos / esperados) * 100}%` }} /></div>
            </div>
          )}
        </div>
        {data.arquivos.length > 0 && (
          <Button asChild variant="outline" title="Baixa todos os PDFs do ano num .zip, em pastas por mês e por conta">
            <a href={`/api/fin/extratos-pdf/zip?competencia=${ano}`}><FolderDown className="h-4 w-4" />Baixar o ano inteiro (.zip)</a>
          </Button>
        )}
      </div>

      <p className="text-xs text-neutro-500">{podeEditar
        ? "Clique num mês vazio para anexar o PDF do extrato (ou arraste o arquivo em cima dele). Clique num mês com PDF para abrir, baixar ou adicionar outro."
        : "Clique num mês com PDF para abrir ou baixar o extrato."}</p>

      {!data.contas.length ? (
        <Card className="shadow-none p-8 text-center text-sm text-neutro-500">Cadastre as contas bancárias em <b>Contas e categorias</b> para anexar os extratos.</Card>
      ) : (
        <Card className="shadow-none overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]" data-testid="extratos-pdf">
            <thead>
              <tr className="border-b bg-neutro-50 text-xs text-neutro-500">
                <th className="text-left font-medium px-4 py-2.5 w-[210px]">Conta</th>
                {comps.map((c, i) => {
                  const tem = data.arquivos.some((a) => a.competencia === c);
                  return (
                    <th key={c} className={`font-medium py-2.5 text-center ${c === mesAtual ? "text-neutro-900" : ""}`}>
                      <div>{MESES[i]}</div>
                      {tem ? <a href={`/api/fin/extratos-pdf/zip?competencia=${c}`} title={`Baixar todos os extratos de ${nomeComp(c)}`} className="inline-flex text-neutro-400 hover:text-brand-700"><FolderDown className="h-3.5 w-3.5" /></a> : <div className="h-3.5" />}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {data.contas.map((conta) => (
                <tr key={conta.id} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Landmark className="h-4 w-4 text-neutro-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-neutro-800 truncate" title={conta.nome}>{conta.nome}</div>
                        <div className="text-xs text-neutro-500">{conta.banco}{conta.tipo === "aplicacao" ? " · aplicação" : ""}</div>
                      </div>
                    </div>
                  </td>
                  {comps.map((c) => {
                    const arqs = doMes(conta.id, c);
                    const futuro = c > mesAtual;
                    const chave = `${conta.id}|${c}`;
                    const carregando = enviando === chave;
                    const sobre = arrastando === chave;
                    const handlers = futuro || !podeEditar ? {} : {
                      onDragOver: (e) => { e.preventDefault(); setArrastando(chave); },
                      onDragLeave: () => setArrastando(null),
                      onDrop: (e) => { e.preventDefault(); setArrastando(null); enviar(conta.id, c, e.dataTransfer.files); },
                    };
                    return (
                      <td key={c} className="p-1 text-center" {...handlers}>
                        {carregando ? (
                          <div className="mx-auto flex h-11 w-12 items-center justify-center"><Loader2 className="h-4 w-4 animate-spin text-neutro-400" /></div>
                        ) : arqs.length ? (
                          <button onClick={() => setAberto({ contaId: conta.id, competencia: c })} title={arqs.map((a) => a.nome).join("\n")}
                            className={`mx-auto flex h-11 w-12 flex-col items-center justify-center rounded-md border transition-colors ${sobre ? "border-brand-500 bg-brand-100" : "border-brand-200 bg-brand-50 hover:bg-brand-100"}`}>
                            <FileText className="h-4 w-4 text-brand-700" />
                            <span className="text-[10px] font-medium text-brand-800">{arqs.length > 1 ? `${arqs.length} PDFs` : "PDF"}</span>
                          </button>
                        ) : futuro || !podeEditar ? (
                          <div className="mx-auto h-11 w-12" />
                        ) : (
                          <button onClick={() => escolher(conta.id, c)} title={`Anexar extrato de ${nomeComp(c)}`}
                            className={`mx-auto flex h-11 w-12 items-center justify-center rounded-md border border-dashed transition-colors ${sobre ? "border-brand-500 bg-brand-50" : "border-neutro-300 text-neutro-300 hover:border-neutro-400 hover:text-neutro-500"}`}>
                            <Plus className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <input ref={input} type="file" accept="application/pdf,.pdf" multiple className="hidden"
        onChange={(e) => { if (alvo.current) enviar(alvo.current.contaId, alvo.current.competencia, e.target.files); e.target.value = ""; }} />

      {aberto && contaAberta && (
        <MesDialog conta={contaAberta} competencia={aberto.competencia} arquivos={doMes(aberto.contaId, aberto.competencia)}
          onClose={() => setAberto(null)} onMudou={reload} enviar={enviar} enviando={enviando === `${aberto.contaId}|${aberto.competencia}`} />
      )}
    </div>
  );
}
