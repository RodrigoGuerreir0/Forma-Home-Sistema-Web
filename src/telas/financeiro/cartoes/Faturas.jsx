import { useState } from "react";
import { ChevronDown, ChevronRight, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { mesBR } from "@/telas/financeiro/cartoes/util";
import { PagarDialog, VincularDialog } from "@/telas/financeiro/cartoes/FaturaDialogs";

function StatusConciliacao({ f }) {
  if (!f.alguma_paga) return <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`fatura-status-${f.competencia}`}>Em aberto</Badge>;
  const base = <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">Paga em {dataBR(f.data_pagamento)}</Badge>;
  let conc;
  if (f.status_conciliacao === "confere") conc = <Badge variant="outline" className="bg-green-100 text-green-900 border-green-300">Confere</Badge>;
  else if (f.status_conciliacao === "divergente") conc = <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Divergente · {f.vinculo.diferenca > 0 ? "+" : ""}{brl(f.vinculo.diferenca)}</Badge>;
  else conc = <Badge variant="outline" className="bg-neutro-100 text-neutro-700 border-neutro-300">Sem vínculo</Badge>;
  return <span className="flex flex-wrap gap-1.5" data-testid={`fatura-status-${f.competencia}`}>{base}{!f.paga && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200">Em aberto {brl(f.total_em_aberto)}</Badge>}{conc}</span>;
}

function Fatura({ f, cartaoId, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [aberta, setAberta] = useState(false);
  const [dialog, setDialog] = useState(null);
  const desvincular = async () => {
    try {
      await api("delete", `/fin/cartoes/${cartaoId}/faturas/${f.competencia}/vincular`);
      toast.success("Vínculo removido");
      onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const fechar = () => setDialog(null);
  const salvo = () => { setDialog(null); onChange(); };
  return (
    <div className="border rounded-md" data-testid={`fatura-${f.competencia}`}>
      <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
        <button className="flex items-center gap-1.5 font-medium text-sm" onClick={() => setAberta(!aberta)} data-testid={`fatura-toggle-${f.competencia}`}>
          {aberta ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}Fatura {mesBR(f.competencia)}
        </button>
        <span className="text-xs text-neutro-500">vence {dataBR(f.vencimento)} · {f.parcelas.length} parcela(s)</span>
        <StatusConciliacao f={f} />
        <span className="ml-auto font-semibold tnum" data-testid={`fatura-total-${f.competencia}`}>{brl(f.total)}</span>
        {podeEditar && !f.paga && <Button size="sm" onClick={() => setDialog("pagar")} data-testid={`fatura-pagar-${f.competencia}`}>{f.alguma_paga ? "Pagar restante" : "Pagar fatura"}</Button>}
        {podeEditar && f.alguma_paga && <Button size="sm" variant="outline" onClick={() => setDialog("vincular")} data-testid={`fatura-vincular-${f.competencia}`}><Link2 className="h-4 w-4 mr-1" />{f.vinculo ? "Trocar vínculo" : "Vincular ao extrato"}</Button>}
        {podeEditar && f.vinculo && <Button size="sm" variant="ghost" onClick={desvincular} data-testid={`fatura-desvincular-${f.competencia}`}>Desvincular</Button>}
      </div>
      {f.vinculo && <p className="px-3 pb-2 text-xs text-neutro-500" data-testid={`fatura-vinculo-${f.competencia}`}>Extrato: {dataBR(f.vinculo.lancamento.data)} · {f.vinculo.lancamento.descricao} · {brl(f.vinculo.lancamento.valor)}</p>}
      {aberta && (
        <Table>
          <TableHeader><TableRow><TableHead>Data da compra</TableHead><TableHead>Descrição</TableHead><TableHead>Parcela</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
          <TableBody>
            {f.parcelas.map((p) => (
              <TableRow key={p.id} data-testid={`parcela-row-${p.id}`}>
                <TableCell className="tnum whitespace-nowrap">{dataBR(p.data_compra)}</TableCell>
                <TableCell>{p.descricao}</TableCell>
                <TableCell className="tnum">{p.total_parcelas === 1 ? "À vista" : `${p.numero}/${p.total_parcelas}`}{f.alguma_paga && !p.paga && <span className="ml-2 text-xs text-amber-700">em aberto</span>}</TableCell>
                <TableCell className="text-right tnum">{brl(p.valor)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {dialog === "pagar" && <PagarDialog cartaoId={cartaoId} fatura={f} onClose={fechar} onSaved={salvo} />}
      {dialog === "vincular" && <VincularDialog cartaoId={cartaoId} fatura={f} onClose={fechar} onSaved={salvo} />}
    </div>
  );
}

export function Faturas({ cartaoId, faturas, onChange }) {
  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2"><CardTitle className="text-base">Faturas</CardTitle></CardHeader>
      <CardContent className="space-y-2" data-testid="faturas-lista">
        {faturas && faturas.length === 0 && <p className="text-sm text-neutro-500 py-4">As faturas aparecem aqui quando você lançar compras.</p>}
        {(faturas || []).map((f) => <Fatura key={f.competencia} f={f} cartaoId={cartaoId} onChange={onChange} />)}
      </CardContent>
    </Card>
  );
}
