import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateField } from "@/components/DateField";
import { SelectBusca } from "@/components/ui/select-busca";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";

const lerNum = (t) => { const s = String(t ?? "").trim(); return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0; };
const Campo = ({ label, children, className = "" }) => <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>;
const CONTAS_SALDO = [
  ["3.1.01", "Capital social subscrito e integralizado"], ["1.1.3.01", "Estoque de matérias-primas e insumos"], ["1.1.4.01", "Adiantamentos a fornecedores"],
  ["1.2.4.01", "Marcas e patentes"], ["2.1.1.01", "Fornecedores a pagar"], ["2.1.2.01", "Simples Nacional a recolher"], ["2.1.2.02", "INSS a recolher"],
  ["2.1.3.01", "Cartões de crédito a pagar"], ["2.1.3.02", "Obrigações com sócios"], ["3.3.01", "Lucros ou prejuízos acumulados"],
];
const CONTAS_IMOB = [["1.2.3.01", "Máquinas e equipamentos (10 anos)"], ["1.2.3.02", "Móveis e utensílios (10 anos)"], ["1.2.3.03", "Computadores e periféricos (5 anos)"]];

export default function Abertura() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, reload } = useResource("/contabil/config");
  const [cfg, setCfg] = useState(null);
  const [nova, setNova] = useState({ tipo: "imobilizado", conta: "1.2.3.01", descricao: "", valor: "", data_aquisicao: "", vida_util_anos: "" });
  useEffect(() => { if (data && !cfg) setCfg({ inicio: data.inicio, abertura_atividade: data.abertura_atividade || "", receitas: Object.entries(data.receitas_anteriores || {}).map(([m, v]) => ({ m, v: String(v).replace(".", ",") })) }); }, [data, cfg]);
  if (!data || !cfg) return <p className="text-sm text-neutro-500">Carregando...</p>;

  const salvarCfg = async () => {
    try {
      await api("put", "/contabil/config", {
        inicio: cfg.inicio, abertura_atividade: cfg.abertura_atividade || null,
        receitas_anteriores: Object.fromEntries(cfg.receitas.filter((r) => /^\d{4}-\d{2}$/.test(r.m)).map((r) => [r.m, lerNum(r.v)])),
      });
      toast.success("Configuração salva"); reload();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const adicionar = async () => {
    try {
      await api("post", "/contabil/abertura", { ...nova, valor: lerNum(nova.valor), data_aquisicao: nova.tipo === "imobilizado" ? nova.data_aquisicao || null : null, vida_util_anos: nova.vida_util_anos ? lerNum(nova.vida_util_anos) : null });
      toast.success("Saldo de abertura incluído");
      setNova({ ...nova, descricao: "", valor: "", data_aquisicao: "", vida_util_anos: "" });
      reload();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const apagar = async (id) => { try { await api("delete", `/contabil/abertura/${id}`); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const opcoes = nova.tipo === "imobilizado" ? CONTAS_IMOB : CONTAS_SALDO;

  return (
    <div className="grid gap-4 xl:grid-cols-5">
      <div className="xl:col-span-3 space-y-4">
        <Card className="shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Saldos de abertura</CardTitle>
            <p className="text-xs text-neutro-500">Valores que a empresa já tinha em {dataBR(cfg.inicio)}. Os saldos dos bancos já entram sozinhos (saldo inicial de cada conta). O que não for informado aqui fica em "Ajustes de saldos de abertura" no Patrimônio Líquido.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            {podeEditar && <>
            <div className="flex gap-1 rounded-md border bg-card p-1 w-fit">
              {[["imobilizado", "Imobilizado (impressoras, móveis…)"], ["saldo", "Outros saldos"]].map(([v, t]) => (
                <button key={v} onClick={() => setNova({ ...nova, tipo: v, conta: v === "imobilizado" ? "1.2.3.01" : "3.1.01" })} className={`px-3 py-1.5 text-sm rounded ${nova.tipo === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>{t}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo label="Conta"><SelectBusca value={nova.conta} onChange={(v) => setNova({ ...nova, conta: v })} opcoes={opcoes} /></Campo>
              <Campo label="Descrição"><Input value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} placeholder={nova.tipo === "imobilizado" ? "Ex.: 18 impressoras Bambu Lab A1 Mini" : "Ex.: Capital social conforme contrato"} /></Campo>
              <Campo label="Valor (R$)"><Input value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value })} inputMode="decimal" className="tnum" /></Campo>
              {nova.tipo === "imobilizado" && (
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Data de compra"><DateField value={nova.data_aquisicao} onChange={(v) => setNova({ ...nova, data_aquisicao: v })} /></Campo>
                  <Campo label="Vida útil (anos)"><Input value={nova.vida_util_anos} onChange={(e) => setNova({ ...nova, vida_util_anos: e.target.value })} placeholder="padrão" inputMode="decimal" /></Campo>
                </div>
              )}
            </div>
            <div className="flex justify-end"><Button onClick={adicionar} disabled={!nova.descricao.trim() || !lerNum(nova.valor)}><Plus className="h-4 w-4" />Incluir</Button></div>
            </>}
            <div className="rounded-md border divide-y">
              {!data.abertura.length && <p className="px-3 py-4 text-sm text-neutro-500">Nenhum saldo de abertura informado.</p>}
              {data.abertura.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="font-mono text-xs text-neutro-400 w-16">{a.conta}</span>
                  <span className="flex-1 min-w-0 truncate">{a.descricao}{a.tipo === "imobilizado" && a.data_aquisicao ? <span className="text-xs text-neutro-500"> · comprado em {dataBR(a.data_aquisicao)}{a.vida_util_anos ? ` · ${a.vida_util_anos} anos` : ""}</span> : null}</span>
                  <span className="tnum font-medium">{brl(a.valor)}</span>
                  {podeEditar && <Button variant="ghost" size="icon" className="h-8 w-8 text-neutro-400 hover:text-red-600" onClick={() => apagar(a.id)}><Trash2 className="h-4 w-4" /></Button>}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="xl:col-span-2 space-y-4">
        <Card className="shadow-none">
          <CardHeader className="pb-3"><CardTitle className="text-base">Configuração</CardTitle></CardHeader>
          {!podeEditar ? (
          // só visualização: mostra a configuração como texto
          <CardContent className="space-y-3 text-sm">
            <Campo label="Início da contabilidade no sistema"><div>{dataBR(cfg.inicio)}</div></Campo>
            <Campo label="Início das atividades da empresa (para o Simples)"><div>{cfg.abertura_atividade ? dataBR(cfg.abertura_atividade) : "Não informado (primeiro mês com vendas)"}</div></Campo>
            <Campo label="Receita bruta de meses anteriores ao sistema (para o RBT12)">
              {!cfg.receitas.length ? <div className="text-neutro-500">Nenhuma informada.</div> : cfg.receitas.map((r, i) => (
                <div key={i} className="flex gap-3"><span className="w-28 font-mono text-xs text-neutro-500">{r.m}</span><span className="tnum">{brl(lerNum(r.v))}</span></div>
              ))}
            </Campo>
          </CardContent>
          ) : (
          <CardContent className="space-y-3">
            <Campo label="Início da contabilidade no sistema"><DateField value={cfg.inicio} onChange={(v) => v && setCfg({ ...cfg, inicio: v })} clearable={false} /></Campo>
            <Campo label="Início das atividades da empresa (para o Simples)">
              <DateField value={cfg.abertura_atividade} onChange={(v) => setCfg({ ...cfg, abertura_atividade: v || "" })} />
              <p className="text-[11px] text-neutro-500">Se a empresa tem menos de 12 meses, o RBT12 do Simples usa a média dos meses anteriores × 12 (LC 123, art. 18 §2º). Em branco: primeiro mês com vendas.</p>
            </Campo>
            <div className="space-y-1.5">
              <Label className="text-xs text-neutro-600">Receita bruta de meses anteriores ao sistema (para o RBT12)</Label>
              {cfg.receitas.map((r, i) => (
                <div key={i} className="flex gap-2">
                  <Input value={r.m} onChange={(e) => setCfg({ ...cfg, receitas: cfg.receitas.map((x, j) => (j === i ? { ...x, m: e.target.value } : x)) })} placeholder="2026-07" className="w-28 font-mono text-xs" />
                  <Input value={r.v} onChange={(e) => setCfg({ ...cfg, receitas: cfg.receitas.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)) })} placeholder="0,00" className="tnum" />
                  <Button variant="ghost" size="icon" onClick={() => setCfg({ ...cfg, receitas: cfg.receitas.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={() => setCfg({ ...cfg, receitas: [...cfg.receitas, { m: "", v: "" }] })}><Plus className="h-4 w-4" />Adicionar mês</Button>
            </div>
            <div className="flex justify-end pt-2"><Button onClick={salvarCfg}>Salvar configuração</Button></div>
          </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
