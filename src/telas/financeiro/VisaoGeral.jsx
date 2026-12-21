import { useState } from "react";
import Link from "next/link";
import { Landmark, ArrowDownCircle, ArrowUpCircle, HelpCircle, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, useResource, errMsg } from "@/lib/api";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckCheck, Undo2 } from "lucide-react";
import { brl, dataBR, hojeISO } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

const TODAS = "todas";

const Kpi = ({ label, value, icon: Icon, tone, testid, extra }) => (
  <Card className="shadow-none">
    <CardContent className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide">{label}</span>
        <Icon className={`h-4 w-4 ${tone}`} />
      </div>
      <div className="mt-3 text-2xl font-semibold tnum" data-testid={testid}>{value}</div>
      {extra && <div className="text-xs text-neutro-500 mt-1">{extra}</div>}
    </CardContent>
  </Card>
);

const SaldosPorBanco = ({ contas, conta, onSelect }) => (
  <Card className="shadow-none min-w-0">
    <CardHeader className="pb-2"><CardTitle className="text-base">Saldo por banco</CardTitle></CardHeader>
    <CardContent data-testid="saldos-por-banco">
      {contas.length === 0 && <p className="text-sm text-neutro-500 py-4">Nenhuma conta cadastrada. <Link className="text-brand-700 underline" href="/financeiro/cadastros">Cadastre uma conta</Link>.</p>}
      <ul className="divide-y">
        {contas.map((c) => (
          <li key={c.id}>
            <button onClick={() => onSelect(conta === c.id ? TODAS : c.id)} data-testid={`saldo-conta-${c.id}`}
              className={`w-full flex justify-between py-2.5 px-2 rounded-md text-sm text-left transition-colors ${conta === c.id ? "bg-brand-50" : "hover:bg-neutro-50"}`}>
              <span><span className="font-medium">{c.nome}</span> <span className="text-neutro-500">· {c.banco}</span></span>
              <span className={`tnum font-medium ${c.saldo < 0 ? "text-red-700" : ""}`}>{brl(c.saldo)}</span>
            </button>
          </li>
        ))}
      </ul>
    </CardContent>
  </Card>
);

const MOTIVOS_QUITAR = ["Desconto / abatimento do fornecedor", "Diferença de centavos / arredondamento", "Pago de outra forma (dinheiro, cartão pessoal...)", "Nota com valor errado"];

function QuitarDialog({ nota, onClose, onDone }) {
  const api = useApi();
  const [motivo, setMotivo] = useState(MOTIVOS_QUITAR[0]);
  const [outro, setOutro] = useState("");
  const salvar = async () => {
    try {
      await api("post", `/fin/notas/${nota.id}/quitar`, { motivo: motivo === "outro" ? outro : motivo });
      toast.success(`NF ${nota.numero} dada como quitada`);
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md" data-testid="quitar-nota-dialog">
        <DialogHeader>
          <DialogTitle>Dar a NF {nota.numero} como quitada?</DialogTitle>
          <DialogDescription>{nota.fornecedor} · total {brl(nota.valor_total)} · pago {brl(nota.valor_pago)}. A diferença de <b>{brl(nota.em_aberto)}</b> deixa de aparecer como em aberto. Dá para desfazer depois.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label className="text-xs text-neutro-600">Motivo</Label>
          <Select value={motivo} onValueChange={setMotivo}>
            <SelectTrigger data-testid="quitar-motivo"><SelectValue /></SelectTrigger>
            <SelectContent>{MOTIVOS_QUITAR.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}<SelectItem value="outro">Outro motivo...</SelectItem></SelectContent>
          </Select>
          {motivo === "outro" && <Input value={outro} onChange={(e) => setOutro(e.target.value)} placeholder="Escreva o motivo" />}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} data-testid="quitar-confirmar"><CheckCheck className="h-4 w-4 mr-1" />Dar como quitada</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NotasQuitadas({ notas, onChange }) {
  const api = useApi();
  const [aberto, setAberto] = useState(false);
  const podeEditar = useEdicao();
  if (!notas?.length) return null;
  const reabrir = async (n) => {
    try { await api("delete", `/fin/notas/${n.id}/quitar`); toast.success(`NF ${n.numero} voltou para em aberto`); onChange(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="mt-3 text-sm">
      <button type="button" className="text-xs text-neutro-500 underline" onClick={() => setAberto(!aberto)} data-testid="notas-quitadas-toggle">
        {aberto ? "Esconder" : "Ver"} notas dadas como quitadas à mão ({notas.length})
      </button>
      {aberto && (
        <ul className="mt-2 divide-y rounded-md border">
          {notas.map((n) => (
            <li key={n.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
              <span className="font-medium">NF {n.numero}</span><span className="text-neutro-600">{n.fornecedor}</span>
              <span className="text-xs text-neutro-500">quitada em {dataBR(n.quitada_em)}{n.quitada_motivo ? ` · ${n.quitada_motivo}` : ""}{n.diferenca_quitada > 0 ? ` · diferença ${brl(n.diferenca_quitada)}` : ""}</span>
              {podeEditar && <Button variant="ghost" size="sm" className="ml-auto h-7" onClick={() => reabrir(n)}><Undo2 className="h-3.5 w-3.5 mr-1" />Desfazer</Button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const NotasEmAberto = ({ notas, qtd, quitadas, onChange }) => {
  const [quitar, setQuitar] = useState(null);
  const podeEditar = useEdicao();
  return (
  <Card className="shadow-none min-w-0 lg:col-span-2">
    <CardHeader className="pb-2"><CardTitle className="text-base">Notas de compra em aberto {qtd > 10 && <span className="text-sm text-neutro-500 font-normal">(10 de {qtd})</span>}</CardTitle></CardHeader>
    <CardContent className="overflow-x-auto">
      <Table data-testid="notas-em-aberto">
        <TableHeader><TableRow className="bg-neutro-50">
          <TableHead>NF</TableHead><TableHead>Fornecedor</TableHead><TableHead>Emissão</TableHead>
          <TableHead className="text-right">Total</TableHead><TableHead className="text-right">Pago</TableHead><TableHead className="text-right">Em aberto</TableHead><TableHead />
        </TableRow></TableHeader>
        <TableBody>
          {notas.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-6 text-neutro-500">Nenhuma nota em aberto.</TableCell></TableRow>}
          {notas.map((n) => (
            <TableRow key={n.id}>
              <TableCell>{n.numero}</TableCell><TableCell>{n.fornecedor}</TableCell><TableCell className="tnum">{dataBR(n.data_emissao)}</TableCell>
              <TableCell className="text-right tnum">{brl(n.valor_total)}</TableCell><TableCell className="text-right tnum">{brl(n.valor_pago)}</TableCell>
              <TableCell className="text-right tnum font-medium text-amber-800">{brl(n.em_aberto)}</TableCell>
              <TableCell className="text-right">
                {podeEditar && <Button variant="outline" size="sm" className="h-7 whitespace-nowrap" title="A nota já foi paga (com desconto, diferença etc.): tirar de em aberto" onClick={() => setQuitar(n)} data-testid={`quitar-nota-${n.id}`}><CheckCheck className="h-3.5 w-3.5 mr-1" />Dar como quitada</Button>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <NotasQuitadas notas={quitadas} onChange={onChange} />
    </CardContent>
    {quitar && <QuitarDialog nota={quitar} onClose={() => setQuitar(null)} onDone={() => { setQuitar(null); onChange(); }} />}
  </Card>
  );
};

export default function VisaoGeral() {
  const hoje = hojeISO();
  const [conta, setConta] = useState(TODAS);
  const [inicio, setInicio] = useState(`${hoje.slice(0, 7)}-01`);
  const [fim, setFim] = useState(hoje);
  const params = { ...(conta !== TODAS && { conta_id: conta }), ...(inicio && { inicio }), ...(fim && { fim }) };
  const { data, reload } = useResource("/fin/dashboard", params);
  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const nomeConta = data.contas.find((c) => c.id === conta)?.nome;
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-3 mb-6 max-w-3xl">
        <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Banco / conta</Label>
          <Select value={conta} onValueChange={setConta}>
            <SelectTrigger className="bg-white" data-testid="fin-filtro-conta"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todas as contas (consolidado)</SelectItem>
              {data.contas.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome} · {c.banco}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label className="text-xs text-neutro-600">De</Label><DateField value={inicio} onChange={setInicio} testid="fin-filtro-inicio" /></div>
        <div className="space-y-1.5"><Label className="text-xs text-neutro-600">Até</Label><DateField value={fim} onChange={setFim} testid="fin-filtro-fim" /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 mb-6">
        <Kpi label={nomeConta ? `Saldo · ${nomeConta}` : "Saldo consolidado"} value={brl(data.saldo)} icon={Landmark} tone="text-brand-700" testid="fin-kpi-saldo" extra="Saldo atual" />
        <Kpi label="Entradas" value={brl(data.entradas)} icon={ArrowDownCircle} tone="text-green-700" testid="fin-kpi-entradas" extra="No período" />
        <Kpi label="Saídas" value={brl(data.saidas)} icon={ArrowUpCircle} tone="text-red-700" testid="fin-kpi-saidas" extra="No período" />
        <Kpi label="Pagamentos sem identificação" value={data.pagamentos_sem_identificacao} icon={HelpCircle} tone="text-amber-700" testid="fin-kpi-sem-id"
          extra={<Link href="/financeiro/lancamentos" className="text-brand-700 hover:underline">Identificar</Link>} />
        <Kpi label="Notas em aberto" value={brl(data.notas_em_aberto_total)} icon={FileText} tone="text-brand-700" testid="fin-kpi-notas-aberto" extra={`${data.notas_em_aberto_qtd} nota(s)`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <SaldosPorBanco contas={data.contas} conta={conta} onSelect={setConta} />
        <NotasEmAberto notas={data.notas_em_aberto} qtd={data.notas_em_aberto_qtd} quitadas={data.notas_quitadas} onChange={reload} />
      </div>
    </div>
  );
}
