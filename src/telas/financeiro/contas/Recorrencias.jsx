import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";

const PERIODO = { mensal: "Mensal", trimestral: "Trimestral", anual: "Anual" };

export function EscopoDialog({ acao, onEscolher, onClose }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm" data-testid="escopo-dialog">
        <DialogHeader><DialogTitle>{acao === "excluir" ? "Excluir conta recorrente" : "Editar conta recorrente"}</DialogTitle></DialogHeader>
        <p className="text-sm text-neutro-600">
          {acao === "excluir" ? "Excluir somente esta conta ou esta e as próximas (encerra a recorrência; as pagas ficam no histórico)?" : "Aplicar a alteração somente a esta conta ou a esta e às próximas?"}
        </p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onEscolher("esta")} data-testid="escopo-esta-btn">Somente esta</Button>
          <Button onClick={() => onEscolher("proximas")} className={acao === "excluir" ? "bg-red-600 hover:bg-red-700" : ""} data-testid="escopo-proximas-btn">Esta e as próximas</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RecorrenciasDialog({ onClose, onChange }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/fin/contas-pagar/recorrencias/lista");
  const [busy, setBusy] = useState(null);
  const agir = async (r, acao) => {
    if (acao === "encerrar" && !window.confirm(`Encerrar "${r.descricao}"? As contas futuras em aberto serão removidas; as pagas ficam no histórico.`)) return;
    setBusy(r.id);
    try {
      await api("post", `/fin/contas-pagar/recorrencias/${r.id}/${acao}`);
      toast.success({ pausar: "Recorrência pausada", retomar: "Recorrência retomada", encerrar: "Recorrência encerrada" }[acao]);
      reload();
      onChange();
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(null);
  };
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl" data-testid="recorrencias-dialog">
        <DialogHeader><DialogTitle>Recorrências ativas</DialogTitle></DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto border rounded-md">
          {data && data.length === 0 ? <p className="text-sm text-neutro-500 p-4">Nenhuma recorrência cadastrada.</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Descrição</TableHead><TableHead>Periodicidade</TableHead><TableHead className="text-right">Valor</TableHead><TableHead>Próximo vencimento</TableHead><TableHead /></TableRow></TableHeader>
              <TableBody>
                {(data || []).map((r) => (
                  <TableRow key={r.id} data-testid={`recorrencia-row-${r.id}`}>
                    <TableCell className="text-sm">{r.descricao}{r.fornecedor && <div className="text-xs text-neutro-500">{r.fornecedor}</div>}</TableCell>
                    <TableCell className="text-sm">{PERIODO[r.periodicidade]} · dia {r.dia}{r.status === "pausada" && <Badge variant="outline" className="ml-2 bg-amber-50 text-amber-800 border-amber-200">Pausada</Badge>}</TableCell>
                    <TableCell className="text-right tnum whitespace-nowrap">{brl(r.valor_previsto)}{r.tipo_valor === "variavel" && <div className="text-xs text-neutro-500">estimado</div>}</TableCell>
                    <TableCell className="tnum">{r.proximo_vencimento ? dataBR(r.proximo_vencimento) : "—"}</TableCell>
                    <TableCell className="text-right whitespace-nowrap space-x-1">
                      {podeEditar && (r.status === "ativa"
                        ? <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => agir(r, "pausar")} data-testid={`recorrencia-pausar-${r.id}`}>Pausar</Button>
                        : <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => agir(r, "retomar")} data-testid={`recorrencia-retomar-${r.id}`}>Retomar</Button>)}
                      {podeEditar && <Button size="sm" variant="ghost" className="text-red-700" disabled={busy === r.id} onClick={() => agir(r, "encerrar")} data-testid={`recorrencia-encerrar-${r.id}`}>Encerrar</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose} data-testid="recorrencias-fechar-btn">Fechar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
