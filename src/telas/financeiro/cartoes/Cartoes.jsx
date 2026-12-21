import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { CartaoDialog } from "@/telas/financeiro/cartoes/CartaoDialog";
import { ExtratoCartao } from "@/telas/financeiro/cartoes/ExtratoCartao";

function ExcluirCartao({ cartao, onClose, onDone }) {
  const api = useApi();
  const excluir = async () => {
    try {
      await api("delete", `/fin/cartoes/${cartao.id}`);
      toast.success("Cartão excluído");
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
      onClose();
    }
  };
  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent data-testid="excluir-cartao-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Deseja realmente excluir o cartão "{cartao.nome}"?</AlertDialogTitle>
          <AlertDialogDescription>As compras e parcelas deste cartão também serão excluídas. Cartões com fatura paga não podem ser excluídos.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="excluir-cartao-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={excluir} className="bg-red-600 hover:bg-red-700" data-testid="excluir-cartao-confirmar">Sim, excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const CORES_BANCO = [
  [/nubank|nu pag/i, "from-[#820ad1] to-[#4b0a7a]"],
  [/ita[uú]/i, "from-[#ec7000] to-[#b34f00]"],
  [/inter/i, "from-[#ff7a00] to-[#d65f00]"],
  [/mercado ?pago/i, "from-[#009ee3] to-[#00649a]"],
  [/brasil|bb\b/i, "from-[#2f5fb3] to-[#183a73]"],
  [/bradesco/i, "from-[#cc092f] to-[#7d0019]"],
  [/santander/i, "from-[#ec0000] to-[#9a0000]"],
  [/c6/i, "from-[#3a3a3a] to-[#111111]"],
];
const corCartao = (c) => (CORES_BANCO.find(([re]) => re.test(`${c.banco} ${c.nome}`)) || [null, "from-neutro-700 to-neutro-900"])[1];

function ListaCartoes({ cartoes, selId, onSel, onEdit, onDel, onNovo, podeNovo }) {
  const podeEditar = useEdicao();
  return (
    <div className="flex gap-3 overflow-x-auto pb-1" data-testid="cartoes-lista">
      {(cartoes || []).map((c) => {
        const sel = selId === c.id;
        return (
          <div key={c.id} role="button" tabIndex={0} onClick={() => onSel(c.id)} onKeyDown={(e) => e.key === "Enter" && onSel(c.id)} data-testid={`cartao-row-${c.id}`}
            className={`group relative shrink-0 w-[260px] h-[136px] rounded-2xl bg-gradient-to-br ${corCartao(c)} p-4 text-white cursor-pointer transition-all
              ${sel ? "ring-4 ring-brand-500/40 shadow-md scale-[1.01]" : "opacity-75 hover:opacity-100 shadow-sm"}`}>
            <div className="flex items-start justify-between">
              <div className="min-w-0">
                <div className="text-[15px] font-semibold truncate">{c.nome}</div>
                <div className="text-xs text-white/75">{c.banco} · {c.tipo}</div>
              </div>
              <CreditCard className="h-5 w-5 text-white/70 shrink-0" />
            </div>
            <div className="absolute left-4 bottom-10 h-6 w-8 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 opacity-90" aria-hidden="true" />
            <div className="absolute left-4 right-3 bottom-3 flex items-end justify-between text-[11px] text-white/85">
              <span>fecha dia <b>{c.dia_fechamento}</b> · vence dia <b>{c.dia_vencimento}</b></span>
              {podeEditar && <span className="flex opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="rounded p-1 hover:bg-white/20" title="Editar cartão" onClick={() => onEdit(c)} data-testid={`editar-cartao-${c.id}`}><Pencil className="h-3.5 w-3.5" /></button>
                <button type="button" className="rounded p-1 hover:bg-white/20" title="Excluir cartão" onClick={() => onDel(c)} data-testid={`excluir-cartao-${c.id}`}><Trash2 className="h-3.5 w-3.5" /></button>
              </span>}
            </div>
          </div>
        );
      })}
      {podeEditar && <button type="button" onClick={onNovo} disabled={!podeNovo} data-testid="novo-cartao-btn"
        className="shrink-0 w-[180px] h-[136px] rounded-2xl border-2 border-dashed border-neutro-300 text-neutro-500 hover:border-brand-600 hover:text-brand-700 flex flex-col items-center justify-center gap-1 text-sm">
        <Plus className="h-5 w-5" />Novo cartão
      </button>}
    </div>
  );
}

function DetalheCartao({ cartao }) {
  return <div className="min-w-0"><ExtratoCartao cartao={cartao} /></div>;
}

export default function Cartoes() {
  const podeEditar = useEdicao();
  const { data: cartoes, reload } = useResource("/fin/cartoes");
  const { data: bancos } = useResource("/fin/bancos");
  const [selId, setSelId] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  useEffect(() => {
    if (cartoes && !cartoes.some((c) => c.id === selId)) setSelId(cartoes[0]?.id || null);
  }, [cartoes, selId]);
  const sel = cartoes?.find((c) => c.id === selId);
  return (
    <div className="space-y-6">
      <ListaCartoes cartoes={cartoes} selId={selId} onSel={setSelId} onEdit={setEdit} onDel={setDel} onNovo={() => setEdit({})} podeNovo={!!bancos} />
      {cartoes && cartoes.length === 0 && <p className="text-sm text-neutro-500">{podeEditar ? "Cadastre um cartão para importar o extrato e lançar compras." : "Nenhum cartão cadastrado."}</p>}
      {sel && <DetalheCartao key={sel.id} cartao={sel} />}
      {edit && bancos && <CartaoDialog cartao={edit} bancos={bancos} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
      {del && <ExcluirCartao cartao={del} onClose={() => setDel(null)} onDone={() => { setDel(null); reload(); }} />}
    </div>
  );
}
