import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectBusca } from "@/components/ui/select-busca";

export const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
export const novaLinha = () => ({ k: Math.random().toString(36).slice(2), modelo_id: "", cor_id: "", quantidade: "" });

export const Campo = ({ label, children, className = "" }) => (
  <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

export const Bolinha = ({ hex, className = "h-3 w-3" }) => (
  <span className={`inline-block rounded-full border border-neutro-300 shrink-0 ${className}`} style={{ background: hex || "transparent" }} />
);

/** Linhas de modelo + cor + quantidade (várias de uma vez). saldo: Map "modelo|cor" -> qtd (opcional, para a baixa). */
export function ItensEditor({ linhas, setLinhas, cad, saldo }) {
  const modelos = (cad?.modelos || []).filter((m) => m.ativo).map((m) => [m.id, m.nome]);
  const cores = (cad?.cores || []).filter((c) => c.ativo).map((c) => [c.id, c.nome]);
  const muda = (k, campo, v) => setLinhas((ls) => ls.map((l) => (l.k === k ? { ...l, [campo]: v } : l)));
  return (
    <div className="space-y-2">
      <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_40px] gap-2 text-xs text-neutro-500 px-0.5">
        <span>Modelo</span><span>Cor</span><span>Quantidade</span><span />
      </div>
      {linhas.map((l, i) => {
        const s = saldo && l.modelo_id && l.cor_id ? saldo.get(`${l.modelo_id}|${l.cor_id}`) || 0 : null;
        const passou = s != null && Number(l.quantidade) > s;
        return (
          <div key={l.k}>
            <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_40px] gap-2 items-center">
              <SelectBusca value={l.modelo_id} onChange={(v) => muda(l.k, "modelo_id", v)} opcoes={modelos} placeholder="Modelo" testid={`linha-${i}-modelo`} />
              <SelectBusca value={l.cor_id} onChange={(v) => muda(l.k, "cor_id", v)} opcoes={cores} placeholder="Cor" testid={`linha-${i}-cor`} />
              <Input value={l.quantidade} onChange={(e) => muda(l.k, "quantidade", e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0"
                className={`tnum ${passou ? "border-red-400" : ""}`} data-testid={`linha-${i}-qtd`} />
              <Button variant="ghost" size="icon" className="text-neutro-400 hover:text-red-600" disabled={linhas.length === 1}
                onClick={() => setLinhas((ls) => ls.filter((x) => x.k !== l.k))} title="Remover linha"><Trash2 className="h-4 w-4" /></Button>
            </div>
            {s != null && <p className={`text-xs mt-1 ${passou ? "text-red-600" : "text-neutro-500"}`}>Em estoque: {num(s)}{passou ? " — quantidade maior que o saldo" : ""}</p>}
          </div>
        );
      })}
      <Button variant="outline" size="sm" onClick={() => setLinhas((ls) => [...ls, novaLinha()])} data-testid="add-linha"><Plus className="h-4 w-4" />Adicionar linha</Button>
    </div>
  );
}

export const linhasValidas = (linhas) => linhas.filter((l) => l.modelo_id && l.cor_id && Number(l.quantidade) > 0);
