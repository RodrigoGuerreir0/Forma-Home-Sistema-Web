import { useRef, useState } from "react";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";

export function IguaisDialog({ pedido, onClose, onDone }) {
  const api = useApi();
  // começa com todos marcados: o normal é aplicar a todos e desmarcar a exceção
  const [sel, setSel] = useState(() => pedido.iguais.map((l) => l.id));
  const [lembrar, setLembrar] = useState(false);
  const [saving, setSaving] = useState(false);
  // a lista mostra uma página; "Selecionar todos" continua valendo para todos os encontrados
  const base = usePaginacao(pedido.iguais, { chave: "fin.iguais", padrao: 25 });
  const ref = useRef(null);
  const pag = { ...base, setPagina: (n) => { base.setPagina(n); if (ref.current) ref.current.scrollTop = 0; } };
  const todos = sel.length === pedido.iguais.length;
  const alternar = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const aplicar = async () => {
    setSaving(true);
    try {
      if (sel.length) {
        const r = await api("post", "/fin/lancamentos/categoria-lote", { ids: sel, categoria_id: pedido.categoria_id });
        toast.success(`Categoria aplicada a mais ${r.aplicados} lançamento(s)`);
      }
      if (lembrar) {
        await api("post", `/fin/lancamentos/${pedido.id}/lembrar-categoria`);
        toast.success("Próximos extratos com a descrição idêntica receberão esta categoria");
      }
      onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl" data-testid="iguais-dialog">
        <DialogHeader>
          <DialogTitle>Aplicar "{pedido.categoria_nome}" a outros lançamentos?</DialogTitle>
          <DialogDescription>
            Encontramos {pedido.iguais.length} lançamento(s) sem categoria, da mesma conta, com a descrição exatamente igual a
            "{pedido.descricao}". Marque só os que devem receber esta categoria.
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Checkbox checked={todos} onCheckedChange={() => setSel(todos ? [] : pedido.iguais.map((l) => l.id))} data-testid="iguais-todos" />
          Selecionar todos{pag.paginas > 1 ? ` (os ${pedido.iguais.length}, de todas as páginas)` : ""}
        </label>
        <div ref={ref} className="max-h-72 overflow-y-auto divide-y rounded-md border">
          {pag.visiveis.map((l) => (
            <label key={l.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-neutro-50">
              <Checkbox checked={sel.includes(l.id)} onCheckedChange={() => alternar(l.id)} data-testid={`iguais-item-${l.id}`} />
              <span className="tnum w-24 shrink-0">{dataBR(l.data)}</span>
              <span className="flex-1">{l.descricao}{l.documento && <span className="block text-xs text-neutro-500">Doc. {l.documento}</span>}</span>
              <span className={`tnum ${l.valor < 0 ? "text-red-700" : "text-green-700"}`}>{brl(l.valor)}</span>
            </label>
          ))}
        </div>
        <Paginacao pag={pag} rotulo="lançamentos" testid="iguais-paginacao" />
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={lembrar} onCheckedChange={(v) => setLembrar(!!v)} data-testid="iguais-lembrar" />
          Lembrar esta categoria para a mesma descrição nos próximos extratos desta conta
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} data-testid="iguais-so-este">Não, só este</Button>
          <Button disabled={(!sel.length && !lembrar) || saving} onClick={aplicar} data-testid="iguais-aplicar">
            {saving ? "Aplicando…" : sel.length ? `Aplicar aos selecionados (${sel.length})` : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
