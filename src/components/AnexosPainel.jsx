import { useRef, useState } from "react";
import { FileText, Upload, Trash2, ExternalLink, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

export const TIPOS_ANEXO = {
  comprovante: "Comprovante de pagamento",
  recibo: "Recibo",
  boleto: "Boleto",
  guia: "Guia / imposto",
  fatura: "Fatura",
  nota: "Nota fiscal",
  outro: "Outro",
};

const tamanhoTxt = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

const lerBase64 = (arquivo) =>
  new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] || "");
    r.onerror = () => falha(r.error);
    r.readAsDataURL(arquivo);
  });

// onde abrir cada PDF, conforme a origem dele
const BASE_ARQUIVO = { lancamento: "/api/fin/lancamentos/anexos", conta_pagar: "/api/fin/contas-pagar/anexos", cartao: "/api/fin/cartoes/anexos", imobilizado: "/api/contabil/imobilizado/anexos" };
const ACEITOS = /\.(pdf|xml|jpe?g|png)$/i;

/**
 * Lista de PDFs anexados + área para anexar novos.
 * caminho: "/fin/lancamentos/<id>" ou "/fin/contas-pagar/<id>"
 * origem: "lancamento" | "conta_pagar" (de quem são os anexos novos)
 */
export function AnexosPainel({ caminho, origem, tipoInicial = "comprovante", onChange, compacto = false, aceitaXmlImagem = false }) {
  const rotulo = aceitaXmlImagem ? "arquivo" : "PDF";
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: anexos, reload } = useResource(`${caminho}/anexos`);
  const [tipo, setTipo] = useState(tipoInicial);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [excluir, setExcluir] = useState(null);
  const input = useRef(null);

  const enviar = async (arquivos) => {
    const lista = Array.from(arquivos || []);
    if (!lista.length) return;
    setEnviando(true);
    let ok = 0;
    for (const a of lista) {
      if (aceitaXmlImagem ? !ACEITOS.test(a.name) : (a.type !== "application/pdf" && !a.name.toLowerCase().endsWith(".pdf"))) {
        toast.error(`${a.name}: ${aceitaXmlImagem ? "envie PDF, XML da nota ou imagem (JPG/PNG)" : "só é possível anexar arquivos PDF"}`);
        continue;
      }
      if (a.size > 20 * 1024 * 1024) {
        toast.error(`${a.name}: arquivo maior que 20 MB`);
        continue;
      }
      try {
        await api("post", `${caminho}/anexos`, { tipo, nome: a.name, base64: await lerBase64(a) });
        ok++;
      } catch (e) {
        toast.error(`${a.name}: ${errMsg(e)}`);
      }
    }
    setEnviando(false);
    if (input.current) input.current.value = "";
    if (ok) {
      toast.success(ok === 1 ? `${aceitaXmlImagem ? "Arquivo" : "PDF"} anexado` : `${ok} ${aceitaXmlImagem ? "arquivos" : "PDFs"} anexados`);
      reload();
      onChange?.();
    }
  };

  const apagar = async (a) => {
    try {
      await api("delete", `${caminho.split("/").slice(0, 3).join("/")}/anexos/${a.id}`);
      toast.success("Anexo excluído");
      setExcluir(null);
      reload();
      onChange?.();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  return (
    <div className="space-y-3" data-testid="anexos-painel">
      <div className="space-y-2" data-testid="anexos-lista">
        {anexos && anexos.length === 0 && <p className="text-sm text-neutro-500">Nenhum {rotulo} anexado ainda.</p>}
        {(anexos || []).map((a) => {
          const daqui = (a.origem || origem) === origem;
          const base = BASE_ARQUIVO[a.origem || origem];
          return (
            <div key={a.id} className="flex items-center gap-3 rounded-md border bg-card px-3 py-2" data-testid={`anexo-${a.id}`}>
              <FileText className={`h-5 w-5 shrink-0 ${/xml/.test(a.mime || "") ? "text-brand-600" : /image/.test(a.mime || "") ? "text-argila-600" : "text-red-600"}`} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate" title={a.nome}>{a.nome}</div>
                <div className="text-xs text-neutro-500 flex flex-wrap items-center gap-x-1.5">
                  <Badge variant="outline" className="py-0 text-[11px]">{TIPOS_ANEXO[a.tipo] || "Outro"}</Badge>
                  <span>{tamanhoTxt(a.tamanho)} · {dataBR(a.criado_em)}</span>
                  {!daqui && <span className="text-argila-700">· vem de {a.origem_desc}</span>}
                </div>
              </div>
              {excluir === a.id ? (
                <div className="flex items-center gap-1">
                  <span className="text-xs text-red-700 mr-1">Excluir?</span>
                  <Button size="sm" variant="destructive" onClick={() => apagar(a)} data-testid={`anexo-excluir-ok-${a.id}`}>Sim</Button>
                  <Button size="sm" variant="ghost" onClick={() => setExcluir(null)}>Não</Button>
                </div>
              ) : (
                <div className="flex items-center gap-1 shrink-0">
                  <Button asChild size="sm" variant="outline" data-testid={`anexo-abrir-${a.id}`}>
                    <a href={`${base}/${a.id}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Abrir</span></a>
                  </Button>
                  <Button asChild size="icon" variant="ghost" className="h-8 w-8" title="Baixar">
                    <a href={`${base}/${a.id}?baixar=1`}><Download className="h-4 w-4" /></a>
                  </Button>
                  {daqui && podeEditar && (
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir" onClick={() => setExcluir(a.id)} data-testid={`anexo-excluir-${a.id}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {podeEditar && <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">Anexar novo {rotulo} como</span>
          <Select value={tipo} onValueChange={setTipo}>
            <SelectTrigger className="w-56 bg-white h-8" data-testid="anexo-tipo"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(TIPOS_ANEXO).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <button
          type="button"
          disabled={enviando}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); enviar(e.dataTransfer.files); }}
          className={`w-full rounded-md border-2 border-dashed px-4 ${compacto ? "py-3" : "py-6"} text-center transition-colors ${arrastando ? "border-brand-600 bg-brand-50" : "border-neutro-300 bg-neutro-50 hover:border-neutro-400"}`}
          data-testid="anexo-enviar"
        >
          {enviando ? (
            <span className="inline-flex items-center gap-2 text-sm text-neutro-600"><Loader2 className="h-4 w-4 animate-spin" />Enviando...</span>
          ) : (
            <span className={compacto ? "inline-flex items-center gap-2 text-sm" : ""}>
              <Upload className={`h-5 w-5 text-brand-700 ${compacto ? "" : "mx-auto"}`} />
              <span className={compacto ? "font-medium" : "block mt-1 text-sm font-medium"}>Clique ou arraste {aceitaXmlImagem ? "o PDF, XML ou imagem" : "o PDF"} aqui</span>
              {!compacto && <span className="block text-xs text-neutro-500">Pode escolher vários de uma vez · até 20 MB cada</span>}
            </span>
          )}
        </button>
        <input ref={input} type="file" accept={aceitaXmlImagem ? "application/pdf,.pdf,.xml,text/xml,application/xml,image/jpeg,image/png,.jpg,.jpeg,.png" : "application/pdf,.pdf"} multiple className="hidden" onChange={(e) => enviar(e.target.files)} data-testid="anexo-input" />
      </div>}
    </div>
  );
}
