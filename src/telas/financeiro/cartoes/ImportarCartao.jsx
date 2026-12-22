import { useEffect, useMemo, useRef, useState } from "react";
import { Upload, Loader2, FileUp, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { lerArquivo, analisarCSV, analisarOFX, ehOFX, montarLancamentos } from "@/lib/extrato";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { mesBR } from "@/telas/financeiro/cartoes/util";

const RE_PAG = /pagamento|pagto|pgto/i;
const NENHUMA = "__nenhuma";

/** Mês da fatura (vencimento) de uma compra feita nessa data, pelo fechamento do cartão. */
export function faturaDaData(cartao, iso) {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  let [fa, fm] = d <= Math.min(cartao.dia_fechamento, ultimo) ? [a, m] : m === 12 ? [a + 1, 1] : [a, m + 1];
  if (!(cartao.dia_vencimento > cartao.dia_fechamento)) [fa, fm] = fm === 12 ? [fa + 1, 1] : [fa, fm + 1];
  return `${fa}-${String(fm).padStart(2, "0")}`;
}

const mesesAoRedor = (base) => {
  const [a, m] = base.split("-").map(Number);
  return [-3, -2, -1, 0, 1, 2, 3].map((n) => { const d = new Date(Date.UTC(a, m - 1 + n, 1)); return d.toISOString().slice(0, 7); });
};

export function ImportarCartaoDialog({ cartao, onClose, onDone }) {
  const api = useApi();
  const input = useRef(null);
  const [arquivo, setArquivo] = useState(null); // { nome, formato, colunas, linhas, mapa }
  const [mapa, setMapa] = useState({});
  const [inverter, setInverter] = useState(false);
  const [fatura, setFatura] = useState("auto");
  const [dups, setDups] = useState(new Set());
  const [juntar, setJuntar] = useState({});
  const [enviando, setEnviando] = useState(false);

  const abrir = async (file) => {
    if (!file) return;
    try {
      const texto = await lerArquivo(file);
      const ofx = ehOFX(texto, file.name);
      const a = ofx ? analisarOFX(texto) : analisarCSV(texto);
      if (!a.linhas.length) throw new Error("Nenhuma linha encontrada no arquivo.");
      const brutas = montarLancamentos(a.linhas, a.mapa);
      // Cartão: compras devem ficar negativas. Se a maioria das linhas que não são pagamento vier positiva, inverte.
      const naoPag = brutas.filter((l) => !RE_PAG.test(l.descricao));
      const positivas = naoPag.filter((l) => l.valor > 0).length;
      setInverter(naoPag.length > 0 && positivas > naoPag.length / 2);
      setArquivo({ nome: file.name, formato: ofx ? "ofx" : "csv", ...a });
      setMapa(a.mapa);
      // sugestão de fatura: se o arquivo cobre até ~40 dias, provavelmente é uma fatura só
      const datas = brutas.map((l) => l.data).sort();
      if (datas.length) {
        const dias = (new Date(datas[datas.length - 1]) - new Date(datas[0])) / 864e5;
        setFatura(dias <= 40 ? faturaDaData(cartao, datas[datas.length - 1]) : "auto");
      }
    } catch (e) {
      toast.error(e.message || "Não consegui ler o arquivo");
    }
  };

  const linhas = useMemo(() => {
    if (!arquivo) return [];
    return montarLancamentos(arquivo.linhas, mapa).map((l) => ({ ...l, valor: inverter ? -l.valor : l.valor }));
  }, [arquivo, mapa, inverter]);
  // prévia paginada; guarda o índice original (as marcações de duplicada/junta vêm por índice)
  const linhasIdx = useMemo(() => linhas.map((l, i) => ({ l, i })), [linhas]);
  const pag = usePaginacao(linhasIdx, { chave: "fin.cartao.importar-previa", padrao: 25 });

  useEffect(() => {
    if (!linhas.length) { setDups(new Set()); setJuntar({}); return; }
    let vivo = true;
    api("post", `/fin/cartoes/${cartao.id}/extrato/verificar`, { linhas, fatura: fatura === "auto" ? null : fatura })
      .then((r) => { if (vivo) { setDups(new Set(r.duplicados)); setJuntar(r.manuais || {}); } }).catch(() => {});
    return () => { vivo = false; };
  }, [api, cartao.id, linhas, fatura]);
  const nJuntar = Object.keys(juntar).length;

  const novas = linhas.length - dups.size;
  const compras = linhas.filter((l) => l.valor < 0);
  const pags = linhas.filter((l) => l.valor > 0 && RE_PAG.test(l.descricao));
  const opcoesFatura = useMemo(() => {
    const base = linhas.length ? faturaDaData(cartao, [...linhas].sort((a, b) => (a.data < b.data ? 1 : -1))[0].data) : new Date().toISOString().slice(0, 7);
    return [...new Set([...mesesAoRedor(base), ...(fatura !== "auto" ? [fatura] : [])])].sort();
  }, [linhas, cartao, fatura]);

  const importar = async () => {
    setEnviando(true);
    try {
      const r = await api("post", `/fin/cartoes/${cartao.id}/extrato/importar`, { arquivo: arquivo.nome, formato: arquivo.formato, fatura: fatura === "auto" ? null : fatura, linhas });
      toast.success(`${r.inseridos} linha(s) nova(s)${r.juntados ? ` · ${r.juntados} juntada(s) com lançamentos manuais` : ""}${r.duplicados ? ` · ${r.duplicados} já existiam` : ""}${r.categorizados ? ` · ${r.categorizados} categorizada(s) automaticamente` : ""}`);
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setEnviando(false);
    }
  };

  const campo = (k, rot, opcional) => (
    <div className="space-y-1">
      <Label className="text-xs text-neutro-600">{rot}</Label>
      <Select value={mapa[k] >= 0 ? String(mapa[k]) : NENHUMA} onValueChange={(v) => setMapa({ ...mapa, [k]: v === NENHUMA ? undefined : Number(v) })}>
        <SelectTrigger className="h-8 text-xs bg-white" data-testid={`imp-cartao-col-${k}`}><SelectValue /></SelectTrigger>
        <SelectContent>
          {opcional && <SelectItem value={NENHUMA}>(nenhuma)</SelectItem>}
          {arquivo.colunas.map((c, i) => <SelectItem key={i} value={String(i)}>{c}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto" data-testid="importar-cartao-dialog">
        <DialogHeader>
          <DialogTitle>Importar extrato do cartão · {cartao.nome}</DialogTitle>
          <DialogDescription>Arquivo OFX ou CSV baixado do banco. Linhas já importadas são ignoradas, e as que batem com um lançamento manual (mesmo valor e fatura) se juntam a ele em vez de duplicar.</DialogDescription>
        </DialogHeader>

        {!arquivo ? (
          <button type="button" onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); abrir(e.dataTransfer.files?.[0]); }}
            className="w-full rounded-md border-2 border-dashed border-neutro-300 bg-neutro-50 hover:border-neutro-400 px-4 py-10 text-center" data-testid="importar-cartao-escolher">
            <FileUp className="h-7 w-7 mx-auto text-brand-700" />
            <span className="block mt-2 text-sm font-medium">Clique ou arraste o arquivo OFX ou CSV aqui</span>
            <span className="block text-xs text-neutro-500">Funciona com o extrato/fatura de qualquer banco (Nubank, Itaú, Inter, Mercado Pago...)</span>
          </button>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline" className="uppercase">{arquivo.formato}</Badge>
              <span className="font-medium truncate max-w-[50%]" title={arquivo.nome}>{arquivo.nome}</span>
              <span className="text-neutro-500">· {linhas.length} linha(s)</span>
              <Button variant="link" size="sm" className="h-auto p-0" onClick={() => { setArquivo(null); if (input.current) input.current.value = ""; }}>trocar arquivo</Button>
            </div>

            {arquivo.formato === "csv" && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 rounded-md border bg-neutro-50/60 p-3">
                {campo("data", "Coluna da data")}
                {campo("descricao", "Coluna da descrição")}
                {campo("valor", "Coluna do valor")}
                {campo("complemento", "Complemento", true)}
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-md border p-3 space-y-1.5">
                <Label className="text-xs text-neutro-600">Fatura (mês do vencimento)</Label>
                <Select value={fatura} onValueChange={setFatura}>
                  <SelectTrigger className="bg-white" data-testid="importar-cartao-fatura"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Automática pela data (fecha dia {cartao.dia_fechamento}, vence dia {cartao.dia_vencimento})</SelectItem>
                    {opcoesFatura.map((m) => <SelectItem key={m} value={m}>Fatura {mesBR(m)}</SelectItem>)}
                  </SelectContent>
                </Select>
                <p className="text-xs text-neutro-500">Se o arquivo é uma fatura fechada, escolha o mês dela: as parcelas antigas que vêm nela também ficam nessa fatura.</p>
              </div>
              <div className="rounded-md border p-3 flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium">Inverter sinais</div>
                  <p className="text-xs text-neutro-500">Compras devem aparecer em vermelho (negativas). Alguns bancos mandam as compras positivas no CSV; se a prévia abaixo estiver ao contrário, ligue ou desligue aqui.</p>
                </div>
                <Switch checked={inverter} onCheckedChange={setInverter} data-testid="importar-cartao-inverter" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-md border p-2"><div className="text-lg font-semibold tnum text-red-700">{brl(-compras.reduce((s, l) => s + l.valor, 0))}</div><div className="text-xs text-neutro-500">{compras.length} compra(s)</div></div>
              <div className="rounded-md border p-2"><div className="text-lg font-semibold tnum text-neutro-700">{brl(pags.reduce((s, l) => s + l.valor, 0))}</div><div className="text-xs text-neutro-500">{pags.length} pagamento(s) de fatura</div></div>
              <div className="rounded-md border p-2"><div className="text-lg font-semibold tnum text-brand-700">{novas}</div><div className="text-xs text-neutro-500">a importar · {dups.size} já importada(s){nJuntar ? ` · ${nJuntar} junta(m) com manual` : ""}</div></div>
            </div>

            {linhas.length === 0 ? (
              <p className="text-sm text-amber-700 flex items-center gap-2"><AlertTriangle className="h-4 w-4" />Nenhuma linha válida. Confira as colunas de data, descrição e valor.</p>
            ) : (
              <div className="space-y-2">
              <div className="rounded-md border max-h-96 overflow-y-auto">
                <Table className="text-[12.5px]">
                  <TableHeader><TableRow className="bg-neutro-50"><TableHead className="w-24">Data</TableHead><TableHead>Descrição</TableHead><TableHead className="w-28">Fatura</TableHead><TableHead className="w-28 text-right">Valor</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {pag.visiveis.map(({ l, i }) => (
                      <TableRow key={i} className={dups.has(i) ? "opacity-45" : ""}>
                        <TableCell className="tnum">{dataBR(l.data)}</TableCell>
                        <TableCell>{l.descricao}{dups.has(i) && <Badge variant="outline" className="ml-2 text-[10px] py-0">já importada</Badge>}{juntar[i] && <Badge variant="outline" className="ml-2 text-[10px] py-0 bg-violet-50 text-violet-800 border-violet-200" title={`Lançamento manual: ${juntar[i]}`}>junta com lançamento manual</Badge>}{l.valor > 0 && RE_PAG.test(l.descricao) && <Badge variant="outline" className="ml-2 text-[10px] py-0 bg-neutro-100">pagamento da fatura</Badge>}</TableCell>
                        <TableCell className="tnum text-neutro-500">{mesBR(fatura === "auto" ? faturaDaData(cartao, l.data) : fatura)}</TableCell>
                        <TableCell className={`text-right tnum ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Paginacao pag={pag} rotulo="linhas" testid="importar-cartao-paginacao" />
              </div>
            )}
          </div>
        )}
        <input ref={input} type="file" accept=".ofx,.csv,.txt,text/csv,application/x-ofx" className="hidden" onChange={(e) => abrir(e.target.files?.[0])} data-testid="importar-cartao-input" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={importar} disabled={!arquivo || !novas || enviando} data-testid="importar-cartao-confirmar">
            {enviando ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}Importar {novas > 0 ? `${novas} linha(s)` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
