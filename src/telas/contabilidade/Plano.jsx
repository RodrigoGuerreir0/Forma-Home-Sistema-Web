import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RotateCcw, Search } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectBusca } from "@/components/ui/select-busca";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl } from "@/lib/format";

export default function Plano() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/contabil/plano");
  const [busca, setBusca] = useState("");
  const [ver, setVer] = useState("categorias");
  const opcoes = useMemo(() => (data ? [["CLIENTES", "Clientes do canal (repasse do marketplace)"], ...data.contas.filter((c) => !c.sintetica).map((c) => [c.codigo, `${c.codigo} · ${c.nome}`])] : []), [data]);
  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const mudar = async (cat, conta) => {
    try { await api("put", `/contabil/mapa/${cat.id}`, { conta: conta === cat.sugerida ? null : conta }); toast.success("Conta contábil atualizada"); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const b = busca.trim().toLowerCase();
  const cats = data.categorias.filter((c) => !b || `${c.nome} ${c.conta} ${c.conta_nome}`.toLowerCase().includes(b));
  const contas = data.contas.filter((c) => !b || `${c.codigo} ${c.nome}`.toLowerCase().includes(b));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1 rounded-md border bg-card p-1 w-fit">
          {[["categorias", "Categorias → contas"], ["plano", "Plano de contas"]].map(([v, t]) => (
            <button key={v} onClick={() => setVer(v)} className={`px-3 py-1.5 text-sm rounded ${ver === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
          ))}
        </div>
        <div className="relative sm:w-72"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" /><Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" className="pl-8" /></div>
      </div>
      {ver === "categorias" ? (
        <>
          <p className="text-sm text-neutro-500">Cada categoria do Financeiro vira uma conta contábil. O sistema sugere a conta pelo nome da categoria{podeEditar ? "; troque se quiser" : ""}. Transferências e aplicações vão para "em trânsito" e se anulam quando as duas pontas existem.</p>
          <Card className="shadow-none overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead><tr className="border-b bg-neutro-50 text-xs text-neutro-500">
                <th className="text-left font-medium px-4 py-2.5">Categoria do financeiro</th><th className="text-right font-medium px-3 py-2.5 w-44">Uso</th>
                <th className="text-left font-medium px-3 py-2.5 w-[420px]">Conta contábil</th><th className="w-12" />
              </tr></thead>
              <tbody>
                {cats.map((c) => (
                  <tr key={c.id} className="border-b">
                    <td className="px-4 py-2">{c.nome}</td>
                    <td className="px-3 py-2 text-right text-xs text-neutro-500 tnum whitespace-nowrap">{c.lancamentos ? `${c.lancamentos} lanç. · ${brl(Math.abs(c.valor))}` : "sem uso"}</td>
                    <td className="px-3 py-2">{podeEditar
                      ? <SelectBusca value={c.conta} onChange={(v) => mudar(c, v)} opcoes={opcoes} busca="Buscar conta contábil..." quebrar className={c.personalizada ? "border-brand-300 bg-brand-50/50" : ""} />
                      : <span>{opcoes.find(([v]) => v === c.conta)?.[1] || c.conta}</span>}</td>
                    <td className="pr-3 text-right">{podeEditar && c.personalizada && <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400" title="Voltar para a conta sugerida" onClick={() => mudar(c, c.sugerida)}><RotateCcw className="h-4 w-4" /></Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : (
        <Card className="shadow-none overflow-hidden">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-neutro-50 text-xs text-neutro-500"><th className="text-left font-medium px-4 py-2.5 w-36">Código</th><th className="text-left font-medium px-3 py-2.5">Conta</th><th className="text-center font-medium px-3 py-2.5 w-28">Natureza</th><th className="text-center font-medium px-3 py-2.5 w-28">Tipo</th></tr></thead>
            <tbody>
              {contas.map((c) => (
                <tr key={c.codigo} className={`border-b ${c.codigo.split(".").length === 1 ? "bg-neutro-100 font-semibold" : c.sintetica ? "font-medium bg-neutro-50/50" : ""}`}>
                  <td className="px-4 py-1.5 font-mono text-xs text-neutro-500">{c.codigo}</td>
                  <td className="px-3 py-1.5" style={{ paddingLeft: `${12 + (c.codigo.split(".").length - 1) * 14}px` }}>{c.nome}</td>
                  <td className="px-3 py-1.5 text-center text-xs text-neutro-500">{c.natureza === "D" ? "Devedora" : "Credora"}</td>
                  <td className="px-3 py-1.5 text-center text-xs text-neutro-500">{c.sintetica ? "Sintética" : "Analítica"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
