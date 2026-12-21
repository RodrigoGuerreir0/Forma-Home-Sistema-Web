import { useEffect, useMemo, useRef, useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import Link from "next/link";
import { FileUp, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { lerArquivo, analisarCSV, analisarOFX, ehOFX, montarLancamentos, CAMPOS } from "@/lib/extrato";
import { useEdicao } from "@/lib/edicao";

const NENHUMA = "-1";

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

const Previa = ({ linhas, status, categorias, semMescla, onToggle, atrib }) => (
  <div className="overflow-x-auto max-h-[480px]">
    <Table data-testid="extrato-previa">
      <TableHeader><TableRow className="bg-neutro-50">
        <TableHead>Data</TableHead><TableHead>Descrição</TableHead><TableHead>Documento</TableHead>
        <TableHead className="text-right">Valor</TableHead><TableHead>Situação</TableHead>
      </TableRow></TableHeader>
      <TableBody>
        {linhas.map((l, i) => {
          const st = status?.[i];
          const cat = categorias.find((c) => c.id === st?.categoria_id);
          return (
            <TableRow key={i} className={st?.duplicada ? "opacity-50" : ""}>
              <TableCell className="tnum whitespace-nowrap">{dataBR(l.data)}</TableCell>
              <TableCell className="text-sm">{l.descricao}</TableCell>
              <TableCell className="text-xs text-neutro-500">{l.documento}</TableCell>
              <TableCell className={`text-right tnum ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</TableCell>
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
);

export default function ImportarExtrato() {
  const api = useApi();
  const podeEditar = useEdicao();
  const inputRef = useRef(null);
  const { data: contas } = useResource("/fin/contas");
  const { data: categorias } = useCategorias();
  const [arquivo, setArquivo] = useState(null);
  const [mapa, setMapa] = useState({});
  const [conta, setConta] = useState("");
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [semMescla, setSemMescla] = useState(new Set());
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
      setArquivo({ ...a, nome: file.name, tipo: ofx ? "OFX" : "CSV" });
      setMapa(a.mapa);
    } catch {
      toast.error("Não foi possível ler este arquivo. Use o extrato em OFX ou CSV.");
    }
  };

  const novos = status ? linhas.filter((_, i) => !status[i]?.duplicada) : [];
  const entradas = novos.filter((l) => l.valor > 0).reduce((s, l) => s + l.valor, 0);
  const saidas = novos.filter((l) => l.valor < 0).reduce((s, l) => s + l.valor, 0);

  const importar = async () => {
    setSaving(true);
    try {
      const mesclar = Object.fromEntries(Object.entries(atrib).filter(([i]) => !semMescla.has(Number(i))).map(([i, m]) => [i, m.id]));
      const r = await api("post", "/fin/extrato/importar", { conta_id: conta, linhas, mesclar });
      toast.success(`${r.importados} lançamento(s) importado(s)${r.mesclados ? ` · ${r.mesclados} vinculado(s) a manuais` : ""}${r.duplicados ? ` · ${r.duplicados} já existiam` : ""}`);
      setArquivo(null);
      setStatus(null);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  if (!podeEditar) {
    return <p className="text-sm text-neutro-600" data-testid="extrato-somente-ver">Seu acesso a esta aba é só para visualizar. Para importar extratos, peça a um administrador para liberar a edição.</p>;
  }

  if (contas && contas.length === 0) {
    return <p className="text-sm text-neutro-600" data-testid="sem-conta-aviso">Cadastre primeiro uma conta bancária em <Link href="/financeiro/cadastros" className="text-brand-700 underline">Contas e categorias</Link>.</p>;
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-none border-dashed border-2 cursor-pointer hover:bg-brand-50/40 transition-colors" onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); carregar(e.dataTransfer.files[0]); }} data-testid="extrato-dropzone">
        <CardContent className="py-8 flex flex-col items-center text-center">
          <FileUp className="h-8 w-8 text-brand-700" />
          <p className="mt-3 font-medium">{arquivo ? arquivo.nome : "Clique ou arraste o extrato em OFX ou CSV"}</p>
          <p className="text-sm text-neutro-500">Itaú, Bradesco, Banco do Brasil, Nubank, Santander, Caixa, Inter e outros · <b>OFX recomendado</b> (as colunas são reconhecidas sozinhas)</p>
          {arquivo?.ofx && (
            <p className="mt-2 text-xs text-brand-800 bg-brand-50 rounded px-2 py-1" data-testid="extrato-ofx-info">
              OFX{arquivo.ofx.banco ? ` · banco ${arquivo.ofx.banco}` : ""}{arquivo.ofx.agencia ? ` · ag. ${arquivo.ofx.agencia}` : ""}{arquivo.ofx.conta ? ` · conta ${arquivo.ofx.conta}` : ""}
              {arquivo.ofx.inicio ? ` · ${arquivo.ofx.inicio} a ${arquivo.ofx.fim}` : ""} · {arquivo.linhas.length} lançamento(s)
              {arquivo.ofx.saldo != null ? ` · saldo final no banco ${arquivo.ofx.saldo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}
            </p>
          )}
          <input ref={inputRef} type="file" accept=".ofx,.OFX,.csv,text/csv,.txt,application/x-ofx" className="hidden" data-testid="extrato-file-input"
            onChange={(e) => { carregar(e.target.files[0]); e.target.value = ""; }} />
        </CardContent>
      </Card>

      {arquivo && (
        <>
          <Card className="shadow-none">
            <CardHeader className="pb-2"><CardTitle className="text-base">Conta e colunas</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-sm space-y-1.5">
                <Label className="text-xs text-neutro-600">Conta bancária do extrato</Label>
                <Select value={conta} onValueChange={setConta}>
                  <SelectTrigger data-testid="extrato-conta-select"><SelectValue placeholder="Selecione a conta" /></SelectTrigger>
                  <SelectContent>{(contas || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.nome} · {c.banco}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <p className="text-xs text-neutro-500">As colunas foram reconhecidas automaticamente. Ajuste se algo estiver errado.</p>
              <Mapeamento colunas={arquivo.colunas} mapa={mapa} onChange={setMapa} />
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader className="pb-2 flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">Prévia · {linhas.length} lançamento(s)</CardTitle>
              {status && (
                <div className="flex flex-wrap gap-4 text-sm tnum" data-testid="extrato-resumo">
                  <span>Novos: <b>{novos.length}</b></span>
                  <span>Já importados: <b>{linhas.length - novos.length}</b></span>
                  <span className="text-green-700">Entradas {brl(entradas)}</span>
                  <span className="text-red-700">Saídas {brl(saidas)}</span>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {linhas.length === 0
                ? <p className="text-sm text-amber-700" data-testid="extrato-sem-linhas">Nenhum lançamento reconhecido. Confira as colunas de data e valor acima.</p>
                : <Previa linhas={linhas} status={status} categorias={categorias || []} semMescla={semMescla} onToggle={alternar} atrib={atrib} />}
              {!conta && linhas.length > 0 && <p className="text-sm text-neutro-500 mt-3">Selecione a conta para verificar duplicados e importar.</p>}
              <div className="flex justify-end mt-4">
                <Button onClick={importar} disabled={saving || !status || novos.length === 0} data-testid="extrato-importar-btn">
                  <CheckCircle2 className="h-4 w-4 mr-1" />{saving ? "Importando..." : `Importar ${novos.length} lançamento(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
