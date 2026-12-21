import { useState } from "react";
import { Copy, X, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApi, errMsg } from "@/lib/api";

/**
 * Depois de classificar: "6 com a mesma descrição. Aplicar a todos / Lembrar sempre".
 * pedido: { id, categoria_id, categoria_nome, descricao, iguais: [...] } (o PATCH do lançamento já devolve os iguais).
 */
export function PerguntaIguais({ pedido, onFechar, onFeito, onEscolher }) {
  const api = useApi();
  const [rodando, setRodando] = useState(null);
  const n = pedido.iguais.length;
  const aplicar = async (lembrar) => {
    setRodando(lembrar ? "lembrar" : "todos");
    try {
      const r = await api("post", "/fin/lancamentos/categoria-lote", { ids: pedido.iguais.map((l) => l.id), categoria_id: pedido.categoria_id });
      if (lembrar) await api("post", `/fin/lancamentos/${pedido.id}/lembrar-categoria`);
      toast.success(`"${pedido.categoria_nome}" aplicada a mais ${r.aplicados} lançamento(s)`, lembrar ? { description: "Os próximos extratos com a mesma descrição já chegam com esta categoria." } : undefined);
      onFeito();
    } catch (e) {
      toast.error(errMsg(e));
      setRodando(null);
    }
  };
  return (
    <div className="fixed bottom-5 right-5 left-5 sm:left-auto z-40 sm:w-[400px] rounded-2xl border border-brand-200 bg-white p-4 shadow-2xl shadow-brand-900/10 animate-in fade-in slide-in-from-bottom-4 zoom-in-95 duration-500"
      role="dialog" aria-label="Aplicar aos iguais" data-testid="iguais-pergunta">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Copy className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-neutro-900"><span className="tnum">{n}</span> com a mesma descrição</p>
          <p className="mt-0.5 text-xs text-neutro-500 break-words">"{pedido.descricao}" ainda sem categoria nesta conta. Dar "{pedido.categoria_nome}" para eles também?</p>
        </div>
        <button type="button" onClick={onFechar} className="text-neutro-400 hover:text-neutro-700" aria-label="Fechar" data-testid="iguais-pergunta-fechar"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => aplicar(false)} disabled={!!rodando} data-testid="iguais-aplicar-todos">
          {rodando === "todos" ? "Aplicando..." : `Aplicar a todos (${n})`}
        </Button>
        <Button size="sm" variant="outline" onClick={() => aplicar(true)} disabled={!!rodando} title="Aplica a todos e lembra a categoria para os próximos extratos" data-testid="iguais-lembrar-sempre">
          <Repeat className="h-3.5 w-3.5 mr-1" />{rodando === "lembrar" ? "Salvando..." : "Lembrar sempre"}
        </Button>
        <button type="button" className="ml-auto text-xs text-brand-700 underline" onClick={onEscolher} data-testid="iguais-escolher">Escolher quais</button>
      </div>
    </div>
  );
}
