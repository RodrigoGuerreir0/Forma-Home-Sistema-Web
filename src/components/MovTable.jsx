import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { brl, brl4, dataBR, num, MOTIVOS, TIPOS, TIPO_CLASSE } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";

export const descricaoMov = (m) => {
  if (m.tipo === "entrada_nf") return `NF ${m.nota_numero || ""}${m.fornecedor ? ` · ${m.fornecedor}` : ""}`;
  if (m.tipo === "baixa_venda" || m.tipo === "devolucao_venda") return `${m.tipo === "baixa_venda" ? "Venda" : "Devolução"} · NF ${m.nota_numero || ""}${m.fornecedor ? ` · ${m.fornecedor}` : ""}`;
  if (m.devolucao) return `${MOTIVOS[m.motivo]} · ${m.devolucao.status === "conciliado" ? "Conciliado" : "Aguardando extrato"}${m.devolucao.fornecedor ? ` · ${m.devolucao.fornecedor}` : ""}${m.devolucao.nf_origem ? ` · NF ${m.devolucao.nf_origem}` : ""}`;
  return MOTIVOS[m.motivo] || m.motivo;
};

const Devolucao = ({ m }) => (
  <span className="flex flex-wrap items-center gap-1.5">
    <Badge variant="outline" className="bg-orange-50 text-orange-800 border-orange-200">{MOTIVOS[m.motivo]}</Badge>
    {m.devolucao.status === "conciliado"
      ? <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200" data-testid={`mov-devolucao-status-${m.id}`}>Conciliado</Badge>
      : <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" data-testid={`mov-devolucao-status-${m.id}`}>Aguardando extrato</Badge>}
    {(m.devolucao.fornecedor || m.devolucao.nf_origem) && <span className="text-xs text-neutro-500">{[m.devolucao.fornecedor, m.devolucao.nf_origem && `NF ${m.devolucao.nf_origem}`].filter(Boolean).join(" · ")}</span>}
  </span>
);

const ehBaixa = (m) => (m.tipo === "baixa_manual" || m.tipo === "ajuste") && !m.nota_id && m.quantidade < 0;

const ConfirmarExclusao = ({ mov, onCancel, onConfirm }) => {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open onOpenChange={(o) => { if (!o && !busy) onCancel(); }}>
      <AlertDialogContent data-testid="excluir-baixa-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir esta baixa?</AlertDialogTitle>
          <AlertDialogDescription>
            O estoque será devolvido e o registro apagado. Esta ação não pode ser desfeita.
            {mov.produto_id && " Por ser baixa de produto, todos os insumos e custos desta baixa serão excluídos juntos."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} data-testid="excluir-baixa-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="bg-red-600 hover:bg-red-700" data-testid="excluir-baixa-confirmar"
            onClick={async (e) => { e.preventDefault(); setBusy(true); await onConfirm(); setBusy(false); }}>
            {busy ? "Excluindo…" : "Sim, excluir"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export const MovTable = ({ movs, testid = "mov-table", onExcluir: aoExcluir }) => {
  const [alvo, setAlvo] = useState(null);
  // quem só vê não tem a coluna de excluir baixa
  const onExcluir = useEdicao() ? aoExcluir : undefined;
  return (
  <div className="overflow-x-auto">
    {alvo && <ConfirmarExclusao mov={alvo} onCancel={() => setAlvo(null)} onConfirm={async () => { await onExcluir(alvo); setAlvo(null); }} />}
    <Table data-testid={testid}>
      <TableHeader>
        <TableRow className="bg-neutro-50">
          <TableHead>Data</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Insumo</TableHead>
          <TableHead>Produto</TableHead>
          <TableHead>Motivo / origem</TableHead>
          <TableHead className="text-right">Quantidade</TableHead>
          <TableHead className="text-right">Custo unit.</TableHead>
          <TableHead className="text-right">Custo total</TableHead>
          {onExcluir && <TableHead className="w-10" />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {movs.length === 0 && (
          <TableRow><TableCell colSpan={onExcluir ? 9 : 8} className="text-center text-neutro-500 py-8">Nenhuma movimentação encontrada.</TableCell></TableRow>
        )}
        {movs.map((m) => (
          <TableRow key={m.id} data-testid={`mov-row-${m.id}`}>
            <TableCell className="tnum whitespace-nowrap">{dataBR(m.data)}</TableCell>
            <TableCell><Badge variant="outline" className={TIPO_CLASSE[m.tipo]}>{TIPOS[m.tipo]}</Badge></TableCell>
            <TableCell className="font-medium">{m.insumo_nome}</TableCell>
            <TableCell className="text-neutro-600">{m.produto_nome ? `${m.produto_nome} (${num(m.quantidade_produto)})` : "—"}</TableCell>
            <TableCell className="text-neutro-600">{m.devolucao ? <Devolucao m={m} /> : descricaoMov(m)}</TableCell>
            <TableCell className={`text-right tnum whitespace-nowrap ${m.quantidade < 0 ? "text-red-700" : "text-green-700"}`}>
              {m.quantidade > 0 ? "+" : ""}{num(m.quantidade)} {m.unidade}
            </TableCell>
            <TableCell className="text-right tnum">{brl4(m.custo_unitario)}</TableCell>
            <TableCell className="text-right tnum">{brl(m.custo_total)}</TableCell>
            {onExcluir && (
              <TableCell className="text-right">
                {ehBaixa(m) && (
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-500 hover:text-red-600" title="Excluir baixa"
                    onClick={() => setAlvo(m)} data-testid={`excluir-baixa-${m.id}`}><Trash2 className="h-4 w-4" /></Button>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
  );
};
