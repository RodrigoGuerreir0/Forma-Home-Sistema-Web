"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { casaBusca, diffFicha } from "@/telas/produtos/calculo";
import { CmvDePara, DiffFichaLista } from "@/telas/produtos/CopiarPrevia";

/** CMV que o destino passa a ter: insumos e corte da origem; mão de obra da origem ou a dele. */
const cmvDepois = (origem, destino, comMao) => origem.custo_insumos + origem.corte_isopor + (comMao ? origem.mao_de_obra : destino.mao_de_obra);

/** Replicar a ficha técnica para outros produtos, com a prévia do que entra e sai e do CMV de cada destino. */
export function ReplicarDialog({ origem, produtos, onClose, onSaved }) {
  const api = useApi();
  const [sel, setSel] = useState([]);
  const [busca, setBusca] = useState("");
  const [comMao, setComMao] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const outros = produtos.filter((p) => p.id !== origem.id);
  const encontrados = outros.filter((p) => casaBusca(busca, `${p.nome} ${p.sku}`));
  const pag = usePaginacao(encontrados, { chave: "produtos.replicar", padrao: 25 });
  const visiveis = pag.visiveis;
  const marcados = sel.map((id) => outros.find((p) => p.id === id)).filter(Boolean);
  const comFicha = marcados.filter((p) => p.ficha.length).length;
  const alterna = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const salvar = async () => {
    setSalvando(true);
    try {
      const r = await api("post", `/produtos/${origem.id}/replicar`, { destinos: sel, mao_de_obra: comMao });
      toast.success(`Ficha técnica copiada para ${r.produtos} produto(s)`);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl p-0 gap-0 flex flex-col overflow-hidden max-h-[90vh]" data-testid="replicar-dialog">
        <DialogHeader className="px-6 pt-5 pb-4 border-b shrink-0">
          <DialogTitle>Replicar ficha técnica</DialogTitle>
          <p className="text-sm text-neutro-500">Copia os {origem.ficha.length} insumos de <b className="text-neutro-700">{origem.nome}</b> (CMV {brl(origem.cmv_unitario)}) para os produtos marcados.</p>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-y-auto grid md:grid-cols-2 md:divide-x">
          <div className="px-4 sm:px-6 py-4 space-y-3 min-w-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar produto ou SKU" className="pl-8" data-testid="replicar-busca" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setSel([...new Set([...sel, ...visiveis.map((p) => p.id)])])}>Marcar os {visiveis.length} da tela</Button>
              <Button variant="outline" size="sm" onClick={() => setSel([...new Set([...sel, ...outros.filter((p) => !p.ficha.length).map((p) => p.id)])])}>Marcar os sem ficha</Button>
              {sel.length > 0 && <Button variant="ghost" size="sm" onClick={() => setSel([])}>Limpar</Button>}
            </div>
            <div className="rounded-xl border divide-y">
              {visiveis.map((p) => (
                <label key={p.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-neutro-50" data-testid={`replicar-opcao-${p.id}`}>
                  <Checkbox checked={sel.includes(p.id)} onCheckedChange={() => alterna(p.id)} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm truncate" title={p.nome}>{p.nome}</span>
                    <span className="block text-xs text-neutro-500 font-mono">{p.sku || "—"}</span>
                  </span>
                  {p.ficha.length ? <span className="text-xs text-amber-700 whitespace-nowrap">tem ficha ({brl(p.cmv_unitario)})</span> : <span className="text-xs text-neutro-400 whitespace-nowrap">sem ficha</span>}
                </label>
              ))}
              {!visiveis.length && <p className="px-3 py-4 text-sm text-neutro-500">Nenhum produto encontrado.</p>}
            </div>
            <Paginacao pag={pag} rotulo="produtos" testid="replicar-paginacao" className="md:!flex-col md:!items-start" />
          </div>

          {/* prévia por destino */}
          <div className="px-4 sm:px-6 py-4 space-y-2 min-w-0 bg-neutro-50/60" data-testid="replicar-previa">
            <div className="text-xs font-semibold uppercase tracking-wider text-neutro-500">O que muda em cada um</div>
            {!marcados.length && <p className="text-sm text-neutro-500 py-6 text-center">Marque produtos à esquerda para ver o que entra e sai da ficha e o CMV novo de cada um.</p>}
            {marcados.map((p) => (
              <div key={p.id} className="rounded-xl border bg-card p-2.5 space-y-1.5 animate-in fade-in slide-in-from-right-4 duration-300" data-testid={`replicar-previa-${p.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="text-sm font-medium text-neutro-900 truncate min-w-0 flex-1" title={p.nome}>{p.nome}</span>
                  <CmvDePara de={p.cmv_unitario} para={cmvDepois(origem, p, comMao)} className="text-xs" />
                </div>
                <DiffFichaLista diff={diffFicha(origem.ficha, p.ficha)} compacto />
              </div>
            ))}
          </div>
        </div>
        <div className="px-6 py-4 border-t shrink-0 space-y-3">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <Checkbox checked={comMao} onCheckedChange={(v) => setComMao(!!v)} />
            Copiar também a mão de obra ({brl(origem.mao_de_obra)})
          </label>
          {comFicha > 0 && <p className="text-xs text-amber-700">{comFicha} produto(s) marcado(s) já têm ficha técnica: ela será substituída.</p>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={salvar} disabled={!sel.length || salvando} data-testid="replicar-salvar">{salvando ? "Copiando..." : `Replicar para ${sel.length} produto(s)`}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
