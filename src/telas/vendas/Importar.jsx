import { useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Upload, CheckCircle2, AlertTriangle, Loader2, FileArchive } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useApi, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
const tam = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(b / 1024)} KB`);

export default function Importar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const input = useRef(null);
  const [arquivos, setArquivos] = useState([]);
  const [rodando, setRodando] = useState(false);
  const [arrastando, setArrastando] = useState(false);

  const escolher = (lista) => {
    const fs = [...lista].filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (!fs.length) { toast.error("Escolha arquivos .xml ou .zip"); return; }
    setArquivos(fs.map((f) => ({ f, status: "aguardando", r: null })));
  };

  const importar = async () => {
    setRodando(true);
    // XMLs soltos vão em pacotes (um zip por vez é enviado inteiro)
    const lista = [...arquivos];
    for (let i = 0; i < lista.length; i++) {
      lista[i] = { ...lista[i], status: "enviando" };
      setArquivos([...lista]);
      try {
        const buf = await lista[i].f.arrayBuffer();
        const r = await api("post", "/vendas/importar", buf, { nome: lista[i].f.name }, { headers: { "Content-Type": "application/octet-stream" }, maxBodyLength: Infinity });
        lista[i] = { ...lista[i], status: "ok", r };
      } catch (e) {
        lista[i] = { ...lista[i], status: "erro", erro: errMsg(e) };
      }
      setArquivos([...lista]);
    }
    setRodando(false);
    const soma = (k) => lista.reduce((a, x) => a + (x.r?.[k] || 0), 0);
    toast.success(`${num(soma("novas"))} nota(s) nova(s) importada(s)`);
  };

  const soma = (k) => arquivos.reduce((a, x) => a + (x.r?.[k] || 0), 0);
  const terminou = arquivos.length > 0 && arquivos.every((x) => x.status === "ok" || x.status === "erro");

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <div className="xl:col-span-3 space-y-4">
        {!podeEditar ? (
          <div className="rounded-md border border-neutro-200 bg-neutro-50 px-4 py-3 text-sm text-neutro-700" data-testid="vendas-so-ver">
            Seu acesso a esta aba é só para visualizar. Para importar, peça a um administrador para liberar a edição.
          </div>
        ) : (
        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Importar XML das notas de venda</CardTitle>
            <p className="text-xs text-neutro-500">Aceita vários arquivos .xml de uma vez ou o .zip baixado da UpSeller. Notas repetidas são ignoradas, então pode importar de novo sem medo.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastando(false); escolher(e.dataTransfer.files); }}
              onClick={() => input.current?.click()}
              className={`cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors ${arrastando ? "border-brand-500 bg-brand-50" : "border-neutro-300 hover:bg-neutro-50"}`}
              data-testid="vendas-drop">
              <Upload className="h-6 w-6 mx-auto text-neutro-400" />
              <p className="mt-2 text-sm text-neutro-700">Arraste os arquivos aqui ou <span className="text-brand-700 underline">clique para escolher</span></p>
              <p className="text-xs text-neutro-500 mt-1">.xml ou .zip</p>
              <input ref={input} type="file" multiple accept=".xml,.zip" className="hidden" onChange={(e) => escolher(e.target.files)} data-testid="vendas-arquivos" />
            </div>

            {arquivos.length > 0 && (
              <ul className="divide-y rounded-md border text-sm max-h-80 overflow-y-auto">
                {arquivos.map((x, i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-2">
                    {x.status === "enviando" ? <Loader2 className="h-4 w-4 animate-spin text-neutro-500 shrink-0" />
                      : x.status === "ok" ? <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                      : x.status === "erro" ? <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                      : <FileArchive className="h-4 w-4 text-neutro-400 shrink-0" />}
                    <span className="flex-1 min-w-0 truncate" title={x.f.name}>{x.f.name}</span>
                    <span className="text-xs text-neutro-500 shrink-0">
                      {x.status === "ok" ? `${num(x.r.novas)} nova(s), ${num(x.r.repetidas)} repetida(s)` : x.status === "erro" ? <span className="text-red-600">{x.erro}</span> : tam(x.f.size)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2">
              {arquivos.length > 0 && !rodando && <Button variant="outline" onClick={() => setArquivos([])}>Limpar</Button>}
              <Button onClick={importar} disabled={!arquivos.length || rodando || terminou} data-testid="vendas-importar">
                {rodando ? <><Loader2 className="h-4 w-4 animate-spin" />Importando...</> : `Importar ${arquivos.length || ""} arquivo(s)`}
              </Button>
            </div>

            {terminou && (
              <div className="rounded-md border bg-neutro-50 p-4 text-sm space-y-1" data-testid="vendas-resultado">
                <div className="font-medium text-neutro-800">Resultado</div>
                <div>XMLs lidos: <b className="tnum">{num(soma("lidas"))}</b></div>
                <div>Notas novas: <b className="tnum">{num(soma("novas"))}</b> — vendas {num(soma("vendas"))}, devoluções {num(soma("devolucoes"))}{soma("outras") ? `, outras ${num(soma("outras"))}` : ""}</div>
                {soma("repetidas") > 0 && <div className="text-neutro-500">Já estavam no sistema: {num(soma("repetidas"))}</div>}
                {soma("canceladas") > 0 && <div className="text-neutro-500">Marcadas como canceladas: {num(soma("canceladas"))}</div>}
                {soma("outro_emitente") > 0 && <div className="text-amber-700">Ignoradas por não serem emitidas pela Forma Home: {num(soma("outro_emitente"))}</div>}
                {soma("invalidos") > 0 && <div className="text-amber-700">Arquivos que não são NF-e: {num(soma("invalidos"))}</div>}
                <div className="pt-2"><Link href="/vendas/painel" className="text-brand-700 underline">Ver o painel de vendas</Link></div>
              </div>
            )}
          </CardContent>
        </Card>
        )}
      </div>

      <Card className="shadow-none xl:col-span-2 h-fit">
        <CardHeader className="pb-2"><CardTitle className="text-base">Como baixar os XMLs na UpSeller</CardTitle></CardHeader>
        <CardContent className="text-sm text-neutro-600 space-y-2">
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>Na UpSeller, abra a lista de <b>Notas Fiscais</b> (NF-e).</li>
            <li>Filtre o período e selecione as notas (ou todas).</li>
            <li>Use a opção de <b>baixar / exportar XML</b>. A UpSeller entrega um arquivo .zip.</li>
            <li>Arraste o .zip aqui. Não precisa descompactar.</li>
          </ol>
          <p className="text-xs text-neutro-500 pt-1">
            O sistema separa sozinho: <b>vendas</b>, <b>devoluções</b> (notas de entrada de devolução ou com finalidade "devolução") e notas canceladas (quando o XML do cancelamento vem junto).
            O canal (Shopee, Mercado Livre, TikTok…) vem do campo "intermediador" da nota.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
