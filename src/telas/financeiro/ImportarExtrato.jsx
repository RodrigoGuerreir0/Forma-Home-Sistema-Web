import { useEffect, useMemo, useRef, useState } from "react";
import { useCategorias } from "@/lib/categorias";
import Link from "next/link";
import { FileUp, CheckCircle2, Wand2, ChevronDown, RotateCcw, CheckCheck, Landmark, Lock, FileText, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { Contador } from "@/components/Contador";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";
import { lerArquivo, analisarCSV, analisarOFX, ehOFX, montarLancamentos, CAMPOS, contaDoOfx, lembrarContaOfx } from "@/lib/extrato";
import { useEdicao } from "@/lib/edicao";
import { RaioX, ConferenciaSaldo, tipoLinha } from "@/telas/financeiro/lancamentos/RaioX";
import { Paginacao } from "@/components/Paginacao";
import { usePaginacaoRolando } from "@/telas/financeiro/lancamentos/paginacao";

const NENHUMA = "-1";
const PASSOS = ["Arquivo", "Conferir", "Pronto"];

const Mapeamento = ({ colunas, mapa, onChange }) => (
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {CAMPOS.map(([campo, label]) => (
      <div key={campo} className="space-y-1.5">
        <Label className="text-xs text-neutro-600">{label}</Label>
        <Select value={String(mapa[campo] ?? NENHUMA)} onValueChange={(v) => onChange({ ...mapa, [campo]: Number(v) })}>
          <SelectTrigger data-testid={`map-${campo}`}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NENHUMA}>— não usar —</SelectItem>
            {colunas.map((c, i) => <SelectItem key={i} value={String(i)}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    ))}
  </div>
);

const SugestaoManual = ({ m, ativo, onToggle, i }) => (
  <label className="mt-1 flex items-start gap-1.5 text-xs text-brand-800 cursor-pointer" data-testid={`extrato-sugestao-manual-${i}`}>
    <input type="checkbox" className="mt-0.5" checked={ativo} onChange={onToggle} data-testid={`extrato-vincular-manual-${i}`} />
    <span>Vincular ao lançamento manual ({dataBR(m.data)} · {m.descricao})</span>
  </label>
);

// prévia paginada: o índice original de cada linha (status, sugestão de vínculo) é mantido
function Previa({ linhas, status, categorias, semMescla, onToggle, atrib }) {
  const indexadas = useMemo(() => linhas.map((l, i) => ({ l, i })), [linhas]);
  const { pag, ref } = usePaginacaoRolando(indexadas, { chave: "fin.extrato-previa", padrao: 25 });
  return (
  <div ref={ref} className="scroll-mt-20">
  <div className="overflow-x-auto rounded-xl border">
    <Table data-testid="extrato-previa">
      <TableHeader><TableRow className="bg-neutro-50">
        <TableHead>Data</TableHead><TableHead>Descrição</TableHead><TableHead className="hidden sm:table-cell">Documento</TableHead>
        <TableHead className="text-right">Valor</TableHead><TableHead>Situação</TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {pag.visiveis.map(({ l, i }) => {
          const st = status?.[i];
          const cat = categorias.find((c) => c.id === st?.categoria_id);
          return (
            <TableRow key={i} className={st?.duplicada ? "opacity-50" : ""}>
              <TableCell className="tnum whitespace-nowrap">{dataBR(l.data)}</TableCell>
              <TableCell className="text-sm min-w-[160px]">{l.descricao}</TableCell>
              <TableCell className="hidden sm:table-cell text-xs text-neutro-500">{l.documento}</TableCell>
              <TableCell className={`text-right tnum whitespace-nowrap ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</TableCell>
              <TableCell>
                {st?.duplicada ? <Badge variant="outline">Já importado</Badge> : cat ? <Badge variant="outline" className="bg-brand-50 text-brand-800 border-brand-200">{cat.nome}</Badge> : <span className="text-xs text-neutro-400">Novo</span>}
                {atrib[i] && <SugestaoManual m={atrib[i]} i={i} ativo={!semMescla.has(i)} onToggle={() => onToggle(i)} />}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  </div>
  <Paginacao pag={pag} rotulo="linhas" testid="extrato-previa-paginacao" className="mt-3" />
  </div>
  );
}

/** Passos do assistente com a pílula andando até o passo atual. */
function Passos({ atual }) {
  return (
    <ol className="relative grid grid-cols-3 rounded-2xl bg-neutro-100 p-1" data-testid="extrato-passos" aria-label="Passos">
      <span aria-hidden className="absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-xl bg-white shadow-sm transition-transform duration-500"
        style={{ transform: `translateX(${atual * 100}%)`, transitionTimingFunction: MOLA }} />
      {PASSOS.map((p, i) => (
        <li key={p} className={`relative z-10 flex items-center justify-center gap-2 py-2 text-sm font-semibold transition-colors duration-300 ${i === atual ? "text-neutro-900" : i < atual ? "text-green-700" : "text-neutro-400"}`}
          aria-current={i === atual ? "step" : undefined} data-testid={`extrato-passo-${i + 1}`}>
          <span className={`grid h-5 w-5 place-items-center rounded-full text-[11px] transition-colors duration-300 ${i < atual ? "bg-green-500 text-white" : i === atual ? "bg-brand-600 text-white" : "bg-neutro-200 text-neutro-500"}`}>
            {i < atual ? <CheckCheck className="h-3 w-3" /> : i + 1}
          </span>
          <span className="hidden sm:inline">{p}</span>
        </li>
      ))}
    </ol>
  );
}

export default function ImportarExtrato() {
  const api = useApi();
  const podeEditar = useEdicao();
  const inputRef = useRef(null);
  const { data: contas, error: erroContas, reload: reloadContas } = useResource("/fin/contas");
  const { data: categorias } = useCategorias();
  const [arquivo, setArquivo] = useState(null);
  const [mapa, setMapa] = useState({});
  const [conta, setConta] = useState("");
  const [contaAuto, setContaAuto] = useState(null);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [semMescla, setSemMescla] = useState(new Set());
  const [verColunas, setVerColunas] = useState(false);
  const [verLinhas, setVerLinhas] = useState(true);
  const [resultado, setResultado] = useState(null);
  const [arrastando, setArrastando] = useState(false);
  const alternar = (i) => setSemMescla((s) => {
    const n = new Set(s);
    if (n.has(i)) n.delete(i); else n.add(i);
    return n;
  });

  const linhas = useMemo(() => (arquivo ? montarLancamentos(arquivo.linhas, mapa) : []), [arquivo, mapa]);

  useEffect(() => {
    setStatus(null);
    setSemMescla(new Set());
    if (!conta || !linhas.length) return;
    let ativo = true;
    api("post", "/fin/extrato/verificar", { conta_id: conta, linhas })
      .then((r) => { if (ativo) setStatus(r); })
      .catch((e) => toast.error(errMsg(e)));
    return () => { ativo = false; };
  }, [api, conta, linhas]);

  // a conta sai do próprio OFX (quando dá para saber)
  useEffect(() => {
    if (!arquivo?.ofx || !contas || conta) return;
    const c = contaDoOfx(arquivo.ofx, contas);
    if (c) { setConta(c.id); setContaAuto(c); }
  }, [arquivo, contas]); // eslint-disable-line react-hooks/exhaustive-deps

  const atrib = useMemo(() => {
    const out = {};
    const usados = new Set();
    (status || []).forEach((s, i) => {
      const m = !s?.duplicada && (s?.manuais || []).find((x) => !usados.has(x.id));
      if (!m) return;
      out[i] = m;
      if (!semMescla.has(i)) usados.add(m.id);
    });
    return out;
  }, [status, semMescla]);

  const carregar = async (file) => {
    if (!file) return;
    try {
      const texto = await lerArquivo(file);
      const ofx = ehOFX(texto, file.name);
      const a = ofx ? analisarOFX(texto) : analisarCSV(texto);
      if (ofx && !a.linhas.length) { toast.error("O arquivo OFX não tem lançamentos no período"); return; }
      setConta("");
      setContaAuto(null);
      setResultado(null);
      setArquivo({ ...a, nome: file.name, tipo: ofx ? "OFX" : "CSV" });
      setMapa(a.mapa);
      // colunas só aparecem quando precisa: CSV sem nenhuma linha reconhecida
      setVerColunas(!ofx && !montarLancamentos(a.linhas, a.mapa).length);
    } catch {
      toast.error("Não foi possível ler este arquivo. Use o extrato em OFX ou CSV.");
    }
  };

  const tipos = linhas.map((_, i) => tipoLinha(status?.[i], atrib, semMescla, i));
  const novos = status ? linhas.filter((_, i) => !status[i]?.duplicada) : [];
  const entradas = novos.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0);
  const saidas = novos.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0);
  const contaSel = (contas || []).find((c) => c.id === conta);
  const somaQueEntra = linhas.reduce((s, l, i) => s + (tipos[i] === "novo" || tipos[i] === "categorizado" ? l.valor : 0), 0);
  const semCategoria = tipos.filter((t) => t === "novo").length;

  const importar = async () => {
    setSaving(true);
    try {
      const mesclar = Object.fromEntries(Object.entries(atrib).filter(([i]) => !semMescla.has(Number(i))).map(([i, m]) => [i, m.id]));
      const r = await api("post", "/fin/extrato/importar", { conta_id: conta, linhas, mesclar });
      toast.success(`${r.importados} lançamento(s) importado(s)${r.mesclados ? ` · ${r.mesclados} vinculado(s) a manuais` : ""}${r.duplicados ? ` · ${r.duplicados} já existiam` : ""}`);
      if (arquivo.ofx) lembrarContaOfx(arquivo.ofx, conta);
      const datas = linhas.map((l) => l.data).sort();
      setResultado({ ...r, conta_id: conta, conta_nome: contaSel?.nome, semCategoria: Math.min(semCategoria, r.importados), inicio: datas[0], fim: datas[datas.length - 1] });
      setArquivo(null);
      setStatus(null);
      reloadContas();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  const recomecar = () => { setResultado(null); setArquivo(null); setConta(""); setContaAuto(null); };

  if (!podeEditar) {
    return (
      <div data-testid="extrato-somente-ver">
        <EstadoVazio icone={Lock} titulo="Só visualização" texto="Seu acesso a esta aba é só para visualizar. Para importar extratos, peça a um administrador para liberar a edição." />
      </div>
    );
  }
  if (erroContas && !contas) return <EstadoErro erro={erroContas} onTentar={reloadContas} />;
  if (contas && contas.length === 0) {
    return (
      <div data-testid="sem-conta-aviso">
        <EstadoVazio icone={Landmark} titulo="Nenhuma conta bancária" texto="Cadastre primeiro a conta do banco para importar o extrato."
          acao={<Button asChild size="sm"><Link href="/financeiro/cadastros">Cadastrar em Contas e categorias</Link></Button>} />
      </div>
    );
  }

  const passo = resultado ? 2 : arquivo ? 1 : 0;
  const entrada = (
    <input ref={inputRef} type="file" accept=".ofx,.OFX,.csv,text/csv,.txt,application/x-ofx" className="hidden" data-testid="extrato-file-input"
      onChange={(e) => { carregar(e.target.files[0]); e.target.value = ""; }} />
  );
  const soltar = {
    onDragOver: (e) => { e.preventDefault(); setArrastando(true); },
    onDragLeave: () => setArrastando(false),
    onDrop: (e) => { e.preventDefault(); setArrastando(false); carregar(e.dataTransfer.files[0]); },
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <Passos atual={passo} />
      {entrada}

      {/* passo 1: arquivo */}
      {passo === 0 && (
        <Card className={`shadow-none border-dashed border-2 cursor-pointer transition-all duration-300 animate-in fade-in slide-in-from-bottom-2 ${arrastando ? "border-brand-500 bg-brand-50 scale-[1.01]" : "hover:bg-brand-50/40"}`}
          onClick={() => inputRef.current?.click()} {...soltar} data-testid="extrato-dropzone">
          <CardContent className="py-12 flex flex-col items-center text-center">
            <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700 transition-transform duration-300 ${arrastando ? "-translate-y-1 scale-110" : ""}`}><FileUp className="h-7 w-7" /></span>
            <p className="mt-3 font-medium">Clique ou arraste o extrato em OFX ou CSV</p>
            <p className="text-sm text-neutro-500 max-w-lg">Itaú, Bradesco, Banco do Brasil, Nubank, Santander, Caixa, Inter e outros · <b>OFX recomendado</b>: a conta e as colunas são reconhecidas sozinhas.</p>
          </CardContent>
        </Card>
      )}

      {/* passo 2: conferir */}
      {passo === 1 && (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
          <Card className="shadow-none" {...soltar}>
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><FileText className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate" data-testid="extrato-arquivo-nome">{arquivo.nome}</div>
                  {arquivo.ofx ? (
                    <p className="text-xs text-neutro-500" data-testid="extrato-ofx-info">
                      OFX{arquivo.ofx.banco ? ` · banco ${arquivo.ofx.banco}` : ""}{arquivo.ofx.agencia ? ` · ag. ${arquivo.ofx.agencia}` : ""}{arquivo.ofx.conta ? ` · conta ${arquivo.ofx.conta}` : ""}
                      {arquivo.ofx.inicio ? ` · ${arquivo.ofx.inicio} a ${arquivo.ofx.fim}` : ""} · {arquivo.linhas.length} lançamento(s)
                      {arquivo.ofx.saldo != null ? ` · saldo final no banco ${brl(arquivo.ofx.saldo)}` : ""}
                    </p>
                  ) : <p className="text-xs text-neutro-500">CSV · {linhas.length} lançamento(s) reconhecido(s)</p>}
                </div>
                <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()} data-testid="extrato-trocar-arquivo"><RotateCcw className="h-4 w-4 mr-1" />Trocar arquivo</Button>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="w-full max-w-sm space-y-1.5">
                  <Label className="text-xs text-neutro-600">Conta bancária do extrato</Label>
                  <Select value={conta} onValueChange={(v) => { setConta(v); setContaAuto(null); }}>
                    <SelectTrigger data-testid="extrato-conta-select" className={contaAuto ? "border-green-300 bg-green-50/50" : ""}><SelectValue placeholder="Selecione a conta" /></SelectTrigger>
                    <SelectContent>{(contas || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.nome} · {c.banco}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                {contaAuto && (
                  <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-800 animate-in fade-in zoom-in-95 duration-300" data-testid="extrato-conta-auto">
                    <Wand2 className="h-3.5 w-3.5" />Escolhida pelo arquivo: {contaAuto.motivo}
                  </span>
                )}
              </div>
              {!arquivo.ofx && (
                <div>
                  <button type="button" className="inline-flex items-center gap-1 text-xs text-brand-700 underline" onClick={() => setVerColunas(!verColunas)} aria-expanded={verColunas} data-testid="extrato-ajustar-colunas">
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${verColunas ? "rotate-180" : ""}`} />Ajustar colunas do CSV
                  </button>
                  <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${verColunas ? "grid-rows-[1fr] opacity-100 mt-3" : "grid-rows-[0fr] opacity-0"}`}>
                    <div className={verColunas ? "" : "overflow-hidden"}>
                      <p className="text-xs text-neutro-500 mb-2">As colunas foram reconhecidas automaticamente. Ajuste se algo estiver errado.</p>
                      <Mapeamento colunas={arquivo.colunas} mapa={mapa} onChange={setMapa} />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader className="pb-2 flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">Raio-x · {linhas.length} lançamento(s)</CardTitle>
              {status && (
                <div className="flex flex-wrap gap-4 text-sm tnum" data-testid="extrato-resumo">
                  <span>Novos: <b><Contador valor={novos.length} /></b></span>
                  <span>Já importados: <b><Contador valor={linhas.length - novos.length} /></b></span>
                  <span className="text-green-700">Entradas {brl(entradas)}</span>
                  <span className="text-red-700">Saídas {brl(saidas)}</span>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {linhas.length === 0 ? (
                <p className="text-sm text-amber-700" data-testid="extrato-sem-linhas">Nenhum lançamento reconhecido. Confira as colunas de data e valor acima.</p>
              ) : (
                <>
                  <RaioX linhas={linhas} tipos={tipos} />
                  {status && contaSel && arquivo.ofx?.saldo != null && (
                    <ConferenciaSaldo saldoBanco={arquivo.ofx.saldo} saldoEm={arquivo.ofx.saldo_em} saldoDepois={(contaSel.saldo || 0) + somaQueEntra} />
                  )}
                  <div>
                    <button type="button" className="inline-flex items-center gap-1 text-xs text-brand-700 underline" onClick={() => setVerLinhas(!verLinhas)} aria-expanded={verLinhas} data-testid="extrato-ver-linhas">
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${verLinhas ? "rotate-180" : ""}`} />{verLinhas ? "Esconder" : "Ver"} as linhas
                    </button>
                    {verLinhas && <div className="mt-2 animate-in fade-in duration-300"><Previa linhas={linhas} status={status} categorias={categorias || []} semMescla={semMescla} onToggle={alternar} atrib={atrib} /></div>}
                  </div>
                </>
              )}
              {!conta && linhas.length > 0 && <p className="text-sm text-neutro-500">Selecione a conta para verificar duplicados e importar.</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={recomecar} data-testid="extrato-cancelar">Cancelar</Button>
                <Button onClick={importar} disabled={saving || !status || novos.length === 0} data-testid="extrato-importar-btn">
                  <CheckCircle2 className="h-4 w-4 mr-1" />{saving ? "Importando..." : `Importar ${novos.length} lançamento(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* passo 3: pronto, direto para conciliar */}
      {passo === 2 && (
        <Card className="shadow-none animate-in fade-in zoom-in-95 duration-500" data-testid="extrato-pronto">
          <CardContent className="py-10 flex flex-col items-center text-center gap-3">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-green-500 text-white shadow-lg shadow-green-500/30 animate-in zoom-in-50 spin-in-12 duration-700"><PartyPopper className="h-8 w-8" /></span>
            <div>
              <p className="text-lg font-bold text-neutro-900"><Contador valor={resultado.importados} /> lançamento(s) importado(s){resultado.conta_nome ? ` em ${resultado.conta_nome}` : ""}</p>
              <p className="text-sm text-neutro-500">
                {resultado.mesclados ? `${resultado.mesclados} juntado(s) a lançamentos manuais · ` : ""}{resultado.duplicados ? `${resultado.duplicados} já existiam` : "nenhum repetido"}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {resultado.semCategoria > 0 ? (
                <Button asChild data-testid="extrato-conciliar-novos">
                  <Link href={`/financeiro/lancamentos?${new URLSearchParams({ conta_id: resultado.conta_id, situacao: "sem_categoria", ...(resultado.inicio && { inicio: resultado.inicio }), ...(resultado.fim && { fim: resultado.fim }), conciliar: "1" })}`}>
                    <CheckCheck className="h-4 w-4 mr-1" />Conciliar os {resultado.semCategoria} novos sem categoria
                  </Link>
                </Button>
              ) : (
                <Button asChild variant="outline" data-testid="extrato-ver-lancamentos">
                  <Link href={`/financeiro/lancamentos?conta_id=${resultado.conta_id}`}>Ver lançamentos</Link>
                </Button>
              )}
              <Button variant="outline" onClick={recomecar} data-testid="extrato-importar-outro"><FileUp className="h-4 w-4 mr-1" />Importar outro extrato</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
