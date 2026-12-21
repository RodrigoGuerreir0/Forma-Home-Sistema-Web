import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Upload, CheckCircle2, AlertTriangle, Loader2, FileArchive, ShoppingBag, Undo2, FileX2, Copy, ChevronDown, HelpCircle, RotateCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { useApi, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { entrada, MOLA } from "@/lib/movimento";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
const tam = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(b / 1024)} KB`);
const CHAVE_TUTORIAL = "fh.vendas.tutorial-fechado";

/** Caixinha de contagem do resultado (conta enquanto os arquivos vão sendo importados). */
function Caixinha({ i, icone: Ic, rotulo, valor, cor, testid }) {
  const e = entrada(i, { passo: 60 });
  return (
    <div className={`${e.className} rounded-xl border bg-card p-3`} style={e.style} data-testid={testid}>
      <div className="flex items-center gap-2 text-xs font-medium text-neutro-500">
        <span className={`grid h-6 w-6 place-items-center rounded-lg ${cor}`}><Ic className="h-3.5 w-3.5" /></span>{rotulo}
      </div>
      <div className="mt-1.5 text-xl font-semibold text-neutro-900"><Contador valor={valor} formato={num} /></div>
    </div>
  );
}

function Tutorial({ fechado, onAlternar }) {
  return (
    <Card className="shadow-none h-fit" data-testid="vendas-tutorial">
      <button type="button" onClick={onAlternar} aria-expanded={!fechado} data-testid="vendas-tutorial-alternar"
        className="flex w-full items-center justify-between gap-2 p-5 pb-3 text-left">
        <span className="inline-flex items-center gap-2 text-base font-semibold text-neutro-900"><HelpCircle className="h-4 w-4 text-neutro-400" />Como baixar os XMLs na UpSeller</span>
        <ChevronDown className={`h-4 w-4 text-neutro-400 transition-transform duration-300 ${fechado ? "" : "rotate-180"}`} />
      </button>
      {!fechado && (
        <CardContent className="text-sm text-neutro-600 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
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
      )}
    </Card>
  );
}

export default function Importar() {
  const api = useApi();
  const podeEditar = useEdicao();
  const input = useRef(null);
  const [arquivos, setArquivos] = useState([]);
  const [rodando, setRodando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  // tutorial recolhível: a escolha fica guardada neste navegador
  const [fechado, setFechado] = useState(false);
  useEffect(() => { try { setFechado(localStorage.getItem(CHAVE_TUTORIAL) === "1"); } catch { /* sem localStorage */ } }, []);
  const alternarTutorial = () => setFechado((x) => {
    try { localStorage.setItem(CHAVE_TUTORIAL, x ? "0" : "1"); } catch { /* ignora */ }
    return !x;
  });

  const escolher = (lista) => {
    const fs = [...lista].filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (!fs.length) { toast.error("Escolha arquivos .xml ou .zip"); return; }
    setArquivos(fs.map((f) => ({ f, status: "aguardando", r: null })));
  };

  /** Envia os arquivos um por vez. `so`: índices a (re)enviar; sem ele, todos. */
  const importar = async (so) => {
    setRodando(true);
    const lista = [...arquivos];
    const alvo = so || lista.map((_, i) => i);
    for (const i of alvo) lista[i] = { ...lista[i], status: "aguardando", erro: null };
    setArquivos([...lista]);
    for (const i of alvo) {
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
    const novas = alvo.reduce((a, i) => a + (lista[i].r?.novas || 0), 0);
    const erros = alvo.filter((i) => lista[i].status === "erro").length;
    if (erros) toast.error(`${num(erros)} arquivo(s) com erro. Você pode reenviar só esses.`);
    else toast.success(`${num(novas)} nota(s) nova(s) importada(s)`);
  };

  const soma = (k) => arquivos.reduce((a, x) => a + (x.r?.[k] || 0), 0);
  const prontos = arquivos.filter((x) => x.status === "ok" || x.status === "erro").length;
  const comErro = arquivos.map((x, i) => (x.status === "erro" ? i : -1)).filter((i) => i >= 0);
  const terminou = arquivos.length > 0 && prontos === arquivos.length;
  const progresso = arquivos.length ? (prontos / arquivos.length) * 100 : 0;
  const mostrarResultado = rodando || prontos > 0;

  return (
    <div className={`grid gap-4 ${fechado ? "" : "xl:grid-cols-5"}`}>
      <div className={`${fechado ? "" : "xl:col-span-3"} space-y-4`}>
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
              onDragOver={(e) => { e.preventDefault(); if (!rodando) setArrastando(true); }}
              onDragLeave={() => setArrastando(false)}
              onDrop={(e) => { e.preventDefault(); setArrastando(false); if (!rodando) escolher(e.dataTransfer.files); }}
              onClick={() => !rodando && input.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-all duration-300 ${arrastando ? "border-brand-500 bg-brand-50 scale-[1.01]" : "border-neutro-300 hover:bg-neutro-50"} ${rodando ? "pointer-events-none opacity-50" : ""}`}
              style={{ transitionTimingFunction: MOLA }}
              data-testid="vendas-drop">
              <Upload className={`h-6 w-6 mx-auto transition-transform duration-300 ${arrastando ? "-translate-y-1 text-brand-600" : "text-neutro-400"}`} />
              <p className="mt-2 text-sm text-neutro-700">Arraste os arquivos aqui ou <span className="text-brand-700 underline">clique para escolher</span></p>
              <p className="text-xs text-neutro-500 mt-1">.xml ou .zip</p>
              <input ref={input} type="file" multiple accept=".xml,.zip" className="hidden" onChange={(e) => { escolher(e.target.files); e.target.value = ""; }} data-testid="vendas-arquivos" />
            </div>

            {arquivos.length > 0 && (rodando || prontos > 0) && (
              <div className="space-y-1.5" data-testid="vendas-progresso">
                <div className="flex justify-between text-xs text-neutro-600">
                  <span><b className="tnum text-neutro-900">{num(prontos)}</b> de <b className="tnum text-neutro-900">{num(arquivos.length)}</b> arquivo(s)</span>
                  {comErro.length > 0 && <span className="text-red-600">{num(comErro.length)} com erro</span>}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-neutro-100">
                  <div className={`h-full rounded-full transition-[width] duration-500 ${comErro.length ? "bg-argila-400" : "bg-green-500"}`}
                    style={{ width: `${progresso}%`, transitionTimingFunction: MOLA }} />
                </div>
              </div>
            )}

            {arquivos.length > 0 && (
              <ul className="divide-y rounded-md border text-sm max-h-80 overflow-y-auto">
                {arquivos.map((x, i) => (
                  <li key={i} className={`flex items-center gap-3 px-3 py-2 transition-colors duration-300 ${x.status === "enviando" ? "bg-brand-50/60" : x.status === "erro" ? "bg-red-50/60" : ""}`} data-testid="vendas-arquivo">
                    {x.status === "enviando" ? <Loader2 className="h-4 w-4 animate-spin text-brand-600 shrink-0" />
                      : x.status === "ok" ? <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 animate-in zoom-in-50 duration-300" />
                      : x.status === "erro" ? <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 animate-in zoom-in-50 duration-300" />
                      : <FileArchive className="h-4 w-4 text-neutro-400 shrink-0" />}
                    <span className="flex-1 min-w-0 truncate" title={x.f.name}>{x.f.name}</span>
                    <span className="text-xs text-neutro-500 shrink-0 max-w-[50%] truncate" title={x.erro || undefined}>
                      {x.status === "ok" ? `${num(x.r.novas)} nova(s), ${num(x.r.repetidas)} repetida(s)` : x.status === "erro" ? <span className="text-red-600">{x.erro}</span> : tam(x.f.size)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              {arquivos.length > 0 && !rodando && <Button variant="outline" onClick={() => setArquivos([])}>Limpar</Button>}
              {terminou && comErro.length > 0 && !rodando && (
                <Button variant="outline" onClick={() => importar(comErro)} data-testid="vendas-reenviar-erros" className="border-red-200 text-red-700 hover:bg-red-50">
                  <RotateCw className="h-4 w-4" />Reenviar só os {num(comErro.length)} com erro
                </Button>
              )}
              <Button onClick={() => importar()} disabled={!arquivos.length || rodando || terminou} data-testid="vendas-importar">
                {rodando ? <><Loader2 className="h-4 w-4 animate-spin" />Importando...</> : `Importar ${arquivos.length || ""} arquivo(s)`}
              </Button>
            </div>

            {mostrarResultado && (
              <div className="space-y-3" data-testid="vendas-caixinhas">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <Caixinha i={0} icone={ShoppingBag} rotulo="Vendas" valor={soma("vendas")} cor="bg-green-50 text-green-700" testid="caixinha-vendas" />
                  <Caixinha i={1} icone={Undo2} rotulo="Devoluções" valor={soma("devolucoes")} cor="bg-argila-50 text-argila-700" testid="caixinha-devolucoes" />
                  <Caixinha i={2} icone={FileX2} rotulo="Canceladas" valor={soma("canceladas")} cor="bg-red-50 text-red-700" testid="caixinha-canceladas" />
                  <Caixinha i={3} icone={Copy} rotulo="Repetidas" valor={soma("repetidas")} cor="bg-neutro-100 text-neutro-600" testid="caixinha-repetidas" />
                </div>
                {terminou && (
                  <div className="rounded-xl border bg-neutro-50 p-4 text-sm space-y-1 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="vendas-resultado">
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
              </div>
            )}
          </CardContent>
        </Card>
        )}
      </div>

      <div className={fechado ? "" : "xl:col-span-2"}>
        <Tutorial fechado={fechado} onAlternar={alternarTutorial} />
      </div>
    </div>
  );
}
