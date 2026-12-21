import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileDown, Download, Search, Pencil, Check } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";
import { Periodo, periodoSalvo, lembrar } from "./Periodo";

const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
const fmtDoc = (d) => (d?.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d?.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : d || "");
const COR_TIPO = { venda: "border border-green-200 bg-green-50 text-green-700", devolucao: "border border-red-200 bg-red-50 text-red-700", outra: "border border-neutro-200 bg-neutro-100 text-neutro-700" };

function Canais() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/vendas/canais");
  const [edit, setEdit] = useState({});
  if (!data?.length) return null;
  const salvar = async (cnpj) => {
    try { await api("put", `/vendas/canais/${cnpj}`, { nome: edit[cnpj] ?? "" }); toast.success("Canal salvo"); setEdit((e) => { const x = { ...e }; delete x[cnpj]; return x; }); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Card className="shadow-none" id="canais">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Canais de venda (intermediadores)</CardTitle>
        <p className="text-xs text-neutro-500">O canal é identificado pelo CNPJ do intermediador na nota. Shopee e Mercado Livre já são reconhecidos{podeEditar ? "; dê nome aos outros (ex.: TikTok Shop)" : ""}.</p>
      </CardHeader>
      <CardContent>
        <ul className="divide-y text-sm">
          {data.map((c) => (
            <li key={c.cnpj} className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 py-2">
              <span className="tnum text-xs text-neutro-500 w-full sm:w-40 shrink-0">{fmtDoc(c.cnpj)}</span>
              {c.cnpj in edit ? (
                <>
                  <Input value={edit[c.cnpj]} onChange={(e) => setEdit({ ...edit, [c.cnpj]: e.target.value })} className="h-8 max-w-xs" autoFocus onKeyDown={(e) => e.key === "Enter" && salvar(c.cnpj)} />
                  <Button size="icon" className="h-8 w-8" onClick={() => salvar(c.cnpj)}><Check className="h-4 w-4" /></Button>
                </>
              ) : (
                <>
                  <span className={`flex-1 ${c.nome ? "font-medium" : "text-amber-700"}`}>{c.nome || "Sem nome"}</span>
                  {podeEditar && <Button size="sm" variant="ghost" className="h-8" onClick={() => setEdit({ ...edit, [c.cnpj]: c.nome })}><Pencil className="h-3.5 w-3.5" />Nomear</Button>}
                </>
              )}
              <span className="text-xs text-neutro-500 w-20 text-right">{num(c.notas)} notas</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function DefinirCanal({ params, canais, total, onFeito }) {
  const api = useApi();
  const [canal, setCanal] = useState("");
  const [salvando, setSalvando] = useState(false);
  const opcoes = (canais || []).filter((c) => c.nome);
  const aplicar = async () => {
    setSalvando(true);
    try {
      const r = await api("put", "/vendas/canal-lote", { filtro: { ...params, canal: "direta" }, canal_cnpj: canal });
      toast.success(`${num(r.alteradas)} nota(s) atualizada(s)`);
      onFeito();
    } catch (e) { toast.error(errMsg(e)); }
    setSalvando(false);
  };
  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-center gap-3" data-testid="definir-canal">
      <span className="flex-1 min-w-[260px]">
        Estas {num(total)} nota(s) não informam o intermediador (marketplace). Se você sabe de onde vieram, defina o canal de todas as notas deste filtro:
      </span>
      <Select value={canal} onValueChange={setCanal}>
        <SelectTrigger className="w-48 bg-card"><SelectValue placeholder="Escolha o canal" /></SelectTrigger>
        <SelectContent>{opcoes.map((c) => <SelectItem key={c.cnpj} value={c.cnpj}>{c.nome}</SelectItem>)}</SelectContent>
      </Select>
      <Button size="sm" onClick={aplicar} disabled={!canal || salvando} data-testid="definir-canal-aplicar">{salvando ? "Salvando..." : "Aplicar"}</Button>
    </div>
  );
}

export default function Notas() {
  const podeEditar = useEdicao();
  const [p, setP] = useState(periodoSalvo());
  const [f, setF] = useState({ tipo: "todos", situacao: "todos", canal: "todos", busca: "" });
  const [busca, setBusca] = useState("");
  useEffect(() => { const t = setTimeout(() => setF((x) => ({ ...x, busca })), 400); return () => clearTimeout(t); }, [busca]);
  const mudar = (v) => { lembrar(v); setP(v); };
  const { data: canais, reload: reloadCanais } = useResource("/vendas/canais");
  const params = { ...p, ...(f.tipo !== "todos" && { tipo: f.tipo }), ...(f.situacao !== "todos" && { situacao: f.situacao }), ...(f.canal !== "todos" && { canal: f.canal }), ...(f.busca.trim() && { busca: f.busca.trim() }) };
  const { data, reload } = useResource("/vendas/notas", params);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  return (
    <div className="space-y-4">
      <Periodo valor={p} onChange={mudar} />
      <div className="flex flex-wrap items-end gap-2">
        <Select value={f.tipo} onValueChange={set("tipo")}>
          <SelectTrigger className="w-40" data-testid="filtro-tipo"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os tipos</SelectItem><SelectItem value="venda">Vendas</SelectItem>
            <SelectItem value="devolucao">Devoluções</SelectItem><SelectItem value="outra">Outras</SelectItem>
          </SelectContent>
        </Select>
        <Select value={f.canal} onValueChange={set("canal")}>
          <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os canais</SelectItem>
            {(canais || []).map((c) => <SelectItem key={c.cnpj} value={c.cnpj}>{c.nome || fmtDoc(c.cnpj)}</SelectItem>)}
            <SelectItem value="direta">Sem marketplace</SelectItem>
          </SelectContent>
        </Select>
        <Select value={f.situacao} onValueChange={set("situacao")}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as situações</SelectItem><SelectItem value="autorizada">Autorizadas</SelectItem><SelectItem value="cancelada">Canceladas / estornadas</SelectItem>
          </SelectContent>
        </Select>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Cliente, nº da nota, pedido, CPF" className="pl-8" data-testid="busca-vendas" />
        </div>
        <Button asChild variant="outline" className="sm:ml-auto" title="Baixa um .zip com a planilha Excel e os XMLs do filtro atual" data-testid="vendas-exportar">
          <a href={`/api/vendas/exportar.zip?${new URLSearchParams(params).toString()}`}><FileDown className="h-4 w-4" />Exportar notas</a>
        </Button>
      </div>

      {podeEditar && f.canal === "direta" && data?.total > 0 && (
        <DefinirCanal params={params} canais={canais} total={data.total} onFeito={() => { reload(); reloadCanais(); }} />
      )}

      <Card className="shadow-none min-w-0">
        <CardContent className="p-0 overflow-x-auto">
          {!data ? <p className="text-sm text-neutro-500 p-6">Carregando...</p> : !data.notas.length ? (
            <p className="text-sm text-neutro-500 p-8 text-center">Nenhuma nota no filtro.</p>
          ) : (
            <>
              <div className="flex justify-between px-4 py-2.5 border-b text-sm text-neutro-600">
                <span>{num(data.total)} nota(s){data.total > data.notas.length ? ` · mostrando as ${num(data.notas.length)} mais recentes` : ""}</span>
                <span>Total autorizado: <b className="tnum text-neutro-900">{brl(data.valor)}</b></span>
              </div>
              <table className="w-full min-w-[620px] table-fixed text-sm" data-testid="tabela-vendas">
                <thead>
                  <tr className="border-b text-xs text-neutro-500 text-left">
                    <th className="font-medium px-4 py-2.5 w-[96px]">Emissão</th>
                    <th className="font-medium px-3 py-2.5 w-[90px]">Nº</th>
                    <th className="font-medium px-3 py-2.5 w-[100px]">Tipo</th>
                    <th className="font-medium px-3 py-2.5">Cliente</th>
                    <th className="font-medium px-3 py-2.5 hidden lg:table-cell w-[170px]">Canal</th>
                    <th className="font-medium px-3 py-2.5 w-[120px] text-right">Valor</th>
                    <th className="w-[48px]" />
                  </tr>
                </thead>
                <tbody>
                  {data.notas.map((x) => (
                    <tr key={x.id} className={`border-b last:border-0 hover:bg-neutro-50/60 ${x.situacao !== "autorizada" ? "opacity-60" : ""}`}>
                      <td className="px-4 py-2.5 tnum">{dataBR(x.data_emissao)}</td>
                      <td className="px-3 py-2.5 tnum">{x.numero}</td>
                      <td className="px-3 py-2.5">
                        <span className={`text-xs font-medium rounded px-2 py-0.5 ${COR_TIPO[x.tipo]}`}>{x.tipo_nome}</span>
                        {x.situacao !== "autorizada" && <div className="text-xs text-red-600 mt-0.5">{x.situacao}</div>}
                      </td>
                      <td className="px-3 py-2.5 min-w-0">
                        <div className="truncate" title={x.cliente_nome}>{x.cliente_nome || "—"}</div>
                        <div className="text-xs text-neutro-500 truncate">{[x.uf, x.pedido && `pedido ${x.pedido}`, x.tipo === "outra" && x.natureza].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className="px-3 py-2.5 hidden lg:table-cell text-xs text-neutro-600 truncate"
                        title={x.canal_deduzido ? `${x.canal} — a nota não informa o intermediador; canal deduzido pelo pagamento ou escolhido à mão` : x.canal}>
                        {x.canal}{x.canal_deduzido && <span className="text-neutro-400"> *</span>}
                      </td>
                      <td className={`px-3 py-2.5 text-right font-semibold tnum ${x.tipo === "devolucao" ? "text-red-700" : ""}`}>{x.tipo === "devolucao" ? "−" : ""}{brl(x.valor_total)}</td>
                      <td className="px-2 py-2.5 text-right">
                        <Button asChild variant="ghost" size="icon" className="h-8 w-8 text-neutro-400" title="Baixar XML"><a href={`/api/vendas/notas/${x.id}/xml`}><Download className="h-4 w-4" /></a></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </CardContent>
      </Card>

      <Canais />
    </div>
  );
}
