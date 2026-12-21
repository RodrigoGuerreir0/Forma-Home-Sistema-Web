import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/DateField";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { hojeISO, dataBR } from "@/lib/format";
import { Campo, num, Bolinha } from "./comum";

const menos = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
const TIPOS = [["todos", "Tudo"], ["entrada", "Produção"], ["baixa", "Baixas"]];

export default function Historico() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [f, setF] = useState({ inicio: menos(hojeISO(), 30), fim: hojeISO(), tipo: "todos" });
  const [apagar, setApagar] = useState(null);
  const { data: movs, reload } = useResource("/producao/movimentos", { inicio: f.inicio || undefined, fim: f.fim || undefined, tipo: f.tipo });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const tot = useMemo(() => ({
    entrada: (movs || []).filter((m) => m.tipo === "entrada").reduce((a, m) => a + m.quantidade, 0),
    baixa: (movs || []).filter((m) => m.tipo === "baixa").reduce((a, m) => a + m.quantidade, 0),
  }), [movs]);

  const confirmar = async () => {
    try { await api("delete", `/producao/movimentos/${apagar.id}`); toast.success("Lançamento apagado"); setApagar(null); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Campo label="De" className="w-44"><DateField value={f.inicio} onChange={set("inicio")} /></Campo>
        <Campo label="Até" className="w-44"><DateField value={f.fim} onChange={set("fim")} /></Campo>
        <div className="flex gap-1 rounded-md border bg-card p-1">
          {TIPOS.map(([v, t]) => (
            <button key={v} onClick={() => set("tipo")(v)} className={`px-3 py-1.5 text-sm rounded ${f.tipo === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
          ))}
        </div>
        <div className="ml-auto text-sm text-neutro-600">
          Impressos: <b className="tnum text-neutro-900">{num(tot.entrada)}</b> · Baixas: <b className="tnum text-neutro-900">{num(tot.baixa)}</b>
        </div>
      </div>
      <Card className="shadow-none min-w-0">
        <CardContent className="p-0 overflow-x-auto">
          {!movs ? <p className="text-sm text-neutro-500 p-6">Carregando...</p> : !movs.length ? (
            <p className="text-sm text-neutro-500 p-8 text-center">Nenhum lançamento no período.</p>
          ) : (
            <table className="w-full min-w-[560px] table-fixed text-sm" data-testid="historico-producao">
              <thead>
                <tr className="border-b text-xs text-neutro-500 text-left">
                  <th className="font-medium px-4 py-2.5 w-[100px]">Data</th>
                  <th className="font-medium px-3 py-2.5 w-[110px]">Tipo</th>
                  <th className="font-medium px-3 py-2.5">Modelo · cor</th>
                  <th className="font-medium px-3 py-2.5 w-[90px] text-right">Qtd.</th>
                  <th className="font-medium px-3 py-2.5 hidden lg:table-cell">Detalhes</th>
                  {podeEditar && <th className="w-[52px]" />}
                </tr>
              </thead>
              <tbody>
                {movs.map((m) => (
                  <tr key={m.id} className="border-b last:border-0 hover:bg-neutro-50/60">
                    <td className="px-4 py-2.5 tnum">{dataBR(m.data)}</td>
                    <td className="px-3 py-2.5">
                      <span className={`text-xs font-medium rounded px-2 py-0.5 ${m.tipo === "entrada" ? "border border-green-200 bg-green-50 text-green-700" : "border border-argila-200 bg-argila-50 text-argila-800"}`}>
                        {m.tipo === "entrada" ? "Produção" : "Baixa"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 min-w-0">
                      <div className="flex items-center gap-2 min-w-0"><Bolinha hex={m.hex} /><span className="truncate">{m.modelo} · {m.cor}</span></div>
                      <div className="lg:hidden text-xs text-neutro-500 truncate">{[m.motivo_nome, m.impressora, m.responsavel].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className={`px-3 py-2.5 text-right font-semibold tnum ${m.tipo === "baixa" ? "text-argila-700" : "text-green-700"}`}>{m.tipo === "baixa" ? "−" : "+"}{num(m.quantidade)}</td>
                    <td className="px-3 py-2.5 hidden lg:table-cell text-xs text-neutro-500 truncate" title={m.observacao}>
                      {[m.motivo_nome, m.impressora, m.responsavel, m.observacao].filter(Boolean).join(" · ") || "—"}
                    </td>
                    {podeEditar && <td className="px-2 py-2.5 text-right">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" title="Apagar lançamento" onClick={() => setApagar(m)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {podeEditar && apagar && (
        <Dialog open onOpenChange={(o) => !o && setApagar(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Apagar lançamento?</DialogTitle></DialogHeader>
            <p className="text-sm text-neutro-600">
              {apagar.tipo === "entrada" ? "Produção" : "Baixa"} de <b>{num(apagar.quantidade)}</b> {apagar.modelo} {apagar.cor} em {dataBR(apagar.data)}.
              O saldo de vasos prontos será recalculado.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setApagar(null)}>Cancelar</Button>
              <Button variant="destructive" onClick={confirmar}>Apagar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
