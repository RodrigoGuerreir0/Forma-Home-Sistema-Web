import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Barcode, ClipboardPaste, FileUp, Loader2, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { lerDataUrl, resumoImportacao } from "@/telas/financeiro/boletos/DialogosBoleto";

const ACEITA = /\.(xlsx|csv|txt)$/i;

/** O que foi colado: uma linha digitável só, um texto/planilha com vários boletos, ou nada. */
function entender(texto) {
  const t = texto.trim();
  if (!t) return { tipo: "vazio" };
  const d = t.replace(/\D/g, "");
  const linhas = t.split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length === 1 && (d.length === 47 || d.length === 44) && !/[a-z]{3,}/i.test(t)) return { tipo: "linha", digitos: d };
  const achadas = (t.match(/\d{5}[.\s]?\d{5}[.\s]?\d{5}[.\s]?\d{6}[.\s]?\d{5}[.\s]?\d{6}[.\s]?\d[.\s]?\d{14}/g) || []).length;
  return { tipo: "texto", linhas: linhas.length, achadas };
}

/**
 * Uma área só para colar ou soltar: linha digitável (vira um boleto, com prévia), texto copiado do banco ou planilha
 * (importa a lista) e arquivo .xlsx/.csv/.txt solto em cima.
 */
export function EntradaBoletos({ onSalvo }) {
  const api = useApi();
  const [texto, setTexto] = useState("");
  const [lido, setLido] = useState(null); // resultado de /boletos/ler-linha
  const [benef, setBenef] = useState("");
  const [sobre, setSobre] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const input = useRef(null);
  const quem = entender(texto);

  // linha digitável: lê valor, vencimento e banco na hora
  useEffect(() => {
    if (quem.tipo !== "linha") { setLido(null); return; }
    let vivo = true;
    api("post", "/boletos/ler-linha", { linha: quem.digitos })
      .then((r) => vivo && setLido(r))
      .catch((e) => vivo && setLido({ erro: errMsg(e) }));
    return () => { vivo = false; };
  }, [quem.tipo, quem.digitos, api]);

  const limpar = () => { setTexto(""); setLido(null); setBenef(""); };

  const importar = async (body) => {
    setEnviando(true);
    try {
      const r = await api("post", "/boletos/importar", body);
      toast.success(resumoImportacao(r));
      limpar();
      onSalvo();
    } catch (e) { toast.error(errMsg(e)); }
    setEnviando(false);
  };
  const enviarArquivos = async (lista) => {
    const fs = [...(lista || [])];
    const bons = fs.filter((f) => ACEITA.test(f.name));
    if (!bons.length) { toast.error("Solte uma planilha .xlsx, .csv ou .txt exportada do DDA do banco."); return; }
    for (const f of bons) await importar({ nome: f.name, conteudo: await lerDataUrl(f), texto: "" });
  };
  const incluir = async () => {
    setEnviando(true);
    try {
      await api("post", "/boletos", { linha: quem.digitos, beneficiario: benef, beneficiario_cnpj: "", vencimento: lido?.vencimento || null, valor: lido?.valor || undefined });
      toast.success("Boleto incluído");
      limpar();
      onSalvo();
    } catch (e) { toast.error(errMsg(e)); }
    setEnviando(false);
  };

  return (
    <div onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSobre(false); }}
      onDrop={(e) => { e.preventDefault(); setSobre(false); enviarArquivos(e.dataTransfer.files); }}
      className={`rounded-2xl border-2 border-dashed p-3 sm:p-4 transition-all duration-300 ${sobre ? "border-brand-500 bg-brand-50 scale-[1.01]" : "border-neutro-200 bg-neutro-50/50"}`}
      data-testid="boletos-entrada">
      <div className="flex items-start gap-3">
        <span className={`hidden sm:grid place-items-center h-10 w-10 shrink-0 rounded-xl transition-colors ${sobre ? "bg-brand-600 text-white" : "bg-white text-neutro-400 ring-1 ring-neutro-200"}`}>
          {sobre ? <FileUp className="h-5 w-5 animate-in zoom-in-50" /> : <ClipboardPaste className="h-5 w-5" />}
        </span>
        <div className="flex-1 min-w-0 space-y-2">
          <Textarea rows={texto.includes("\n") ? 4 : 1} value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder={sobre ? "Solte o arquivo aqui" : "Cole a linha digitável, o texto do DDA ou a planilha... ou solte o arquivo aqui"}
            className="min-h-10 resize-y bg-white font-mono text-xs" data-testid="boletos-entrada-texto" />

          {quem.tipo === "linha" && (
            <div className="flex flex-wrap items-end gap-2 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="boletos-entrada-previa">
              {!lido && <span className="inline-flex items-center gap-1.5 text-xs text-neutro-500"><Loader2 className="h-3.5 w-3.5 animate-spin" />Lendo a linha...</span>}
              {lido?.erro && <span className="text-xs text-red-600">{lido.erro}</span>}
              {lido && !lido.erro && (
                <>
                  <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${lido.valido ? "bg-green-50 text-green-800 ring-1 ring-green-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"}`}>
                    <Barcode className="h-3.5 w-3.5" />{lido.banco} · <b className="tnum">{lido.valor ? brl(lido.valor) : "sem valor"}</b> · vence <b className="tnum">{lido.vencimento ? dataBR(lido.vencimento) : "?"}</b>
                    {!lido.valido && " · dígito não confere"}
                  </span>
                  <Input value={benef} onChange={(e) => setBenef(e.target.value)} placeholder="Beneficiário (opcional)" className="h-8 w-full sm:w-56 bg-white text-sm" data-testid="boletos-entrada-beneficiario" />
                  <Button size="sm" className="h-8" onClick={incluir} disabled={enviando || !lido.valor || !lido.vencimento} data-testid="boletos-entrada-incluir">
                    {enviando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}Incluir boleto
                  </Button>
                </>
              )}
            </div>
          )}
          {quem.tipo === "texto" && (
            <div className="flex flex-wrap items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-300">
              <span className="text-xs text-neutro-600">{quem.linhas} linha(s) de texto{quem.achadas ? <> · <b className="tnum">{quem.achadas}</b> linha(s) digitável(is) encontrada(s)</> : ""}</span>
              <Button size="sm" className="h-8" onClick={() => importar({ texto })} disabled={enviando} data-testid="boletos-entrada-importar">
                {enviando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}Importar
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={limpar}>Limpar</Button>
            </div>
          )}
          {quem.tipo === "vazio" && (
            <p className="text-xs text-neutro-500">
              Linha digitável, texto copiado do DDA (Itaú ou BB) ou planilha .xlsx/.csv. {" "}
              <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => input.current?.click()} data-testid="boletos-entrada-arquivo">Escolher arquivo</button>
            </p>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept=".xlsx,.csv,.txt" multiple className="hidden" onChange={(e) => { enviarArquivos(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
