import { useState } from "react";
import { toast } from "sonner";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Estado } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { entrada } from "@/lib/movimento";

export const PERIODO = { mensal: "Mensal", trimestral: "Trimestral", anual: "Anual" };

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

/** Pausar, retomar ou encerrar uma recorrência (encerrar pede confirmação). Devolve { agir, ocupado, confirmacao }. */
export function useAcaoRecorrencia(onFeito) {
  const api = useApi();
  const [ocupado, setOcupado] = useState(null);
  const [encerrar, setEncerrar] = useState(null);
  const executar = async (r, acao) => {
    setOcupado(r.id);
    try {
      await api("post", `/fin/contas-pagar/recorrencias/${r.id}/${acao}`);
      toast.success({ pausar: `"${r.descricao}" pausada`, retomar: `"${r.descricao}" retomada`, encerrar: `"${r.descricao}" encerrada` }[acao]);
      await onFeito?.();
    } catch (e) {
      toast.error(errMsg(e));
    }
    setOcupado(null);
  };
  const agir = (r, acao) => (acao === "encerrar" ? setEncerrar(r) : executar(r, acao));
  const confirmacao = encerrar && (
    <AlertDialog open onOpenChange={(o) => { if (!o) setEncerrar(null); }}>
      <AlertDialogContent data-testid="recorrencia-encerrar-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar "{encerrar.descricao}"?</AlertDialogTitle>
          <AlertDialogDescription>As contas futuras em aberto serão removidas; as pagas ficam no histórico. Para só parar por um tempo, use Pausar.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="recorrencia-encerrar-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { const r = encerrar; setEncerrar(null); executar(r, "encerrar"); }} className="bg-red-600 hover:bg-red-700" data-testid="recorrencia-encerrar-confirmar">Encerrar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { agir, ocupado, confirmacao };
}

export function RecorrenciasDialog({ onClose, onChange }) {
  const podeEditar = useEdicao();
  const { data, error, reload } = useResource("/fin/contas-pagar/recorrencias/lista");
  const { agir, ocupado, confirmacao } = useAcaoRecorrencia(async () => { await reload(); onChange(); });
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-3xl" data-testid="recorrencias-dialog">
        <DialogHeader><DialogTitle>Recorrências ativas</DialogTitle></DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto">
          <Estado data={data} error={error} reload={reload} vazio={data?.length === 0 && { icone: Repeat, titulo: "Nenhuma recorrência cadastrada", texto: "Crie uma conta com repetição Recorrente (aluguel, energia...)." }}>
            {(lista) => <ListaRecorrencias lista={lista} podeEditar={podeEditar} agir={agir} ocupado={ocupado} />}
          </Estado>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose} data-testid="recorrencias-fechar-btn">Fechar</Button></DialogFooter>
        {confirmacao}
      </DialogContent>
    </Dialog>
  );
}

function ListaRecorrencias({ lista, podeEditar, agir, ocupado }) {
  const pag = usePaginacao(lista, { chave: "fin.contas.recorrencias", padrao: 25 });
  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-xl border">
        {pag.visiveis.map((r, i) => {
          const a = entrada(i, { passo: 30 });
          return (
            <li key={r.id} data-testid={`recorrencia-row-${r.id}`} className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 ${a.className}`} style={a.style}>
              <div className="min-w-0 flex-1 basis-48">
                <div className="text-sm font-medium">{r.descricao}</div>
                <div className="text-xs text-neutro-500">{r.fornecedor ? `${r.fornecedor} · ` : ""}{PERIODO[r.periodicidade]} · dia {r.dia}
                  {r.status === "pausada" && <Badge variant="outline" className="ml-2 bg-amber-50 text-amber-800 border-amber-200">Pausada</Badge>}</div>
              </div>
              <div className="text-right">
                <div className="tnum text-sm font-semibold whitespace-nowrap">{brl(r.valor_previsto)}</div>
                <div className="text-xs text-neutro-500 whitespace-nowrap">{r.tipo_valor === "variavel" ? "estimado · " : ""}próx. {r.proximo_vencimento ? dataBR(r.proximo_vencimento) : "—"}</div>
              </div>
              {podeEditar && (
                <div className="flex gap-1 ml-auto">
                  {r.status === "ativa"
                    ? <Button size="sm" variant="outline" disabled={ocupado === r.id} onClick={() => agir(r, "pausar")} data-testid={`recorrencia-pausar-${r.id}`}>Pausar</Button>
                    : <Button size="sm" variant="outline" disabled={ocupado === r.id} onClick={() => agir(r, "retomar")} data-testid={`recorrencia-retomar-${r.id}`}>Retomar</Button>}
                  <Button size="sm" variant="ghost" className="text-red-700" disabled={ocupado === r.id} onClick={() => agir(r, "encerrar")} data-testid={`recorrencia-encerrar-${r.id}`}>Encerrar</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Paginacao pag={pag} rotulo="recorrências" testid="recorrencias-paginacao" />
    </div>
  );
}
