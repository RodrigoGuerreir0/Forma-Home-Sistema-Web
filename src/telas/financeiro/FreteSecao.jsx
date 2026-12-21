import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, brl4, num, dataBR } from "@/lib/format";
import { useEdicao } from "@/lib/edicao";
import { Skeleton } from "@/components/ui/skeleton";

export function ratear(total, pesos) {
  if (!pesos.length) return [];
  const soma = pesos.reduce((s, p) => s + p, 0);
  const partes = pesos.map((p) => Math.round(total * (soma > 0 ? p / soma : 1 / pesos.length) * 100) / 100);
  partes[partes.length - 1] = Math.round((total - partes.slice(0, -1).reduce((s, p) => s + p, 0)) * 100) / 100;
  return partes;
}

const semZeros = (s) => String(s || "").replace(/^0+/, "");
const numerosNaObs = (obs) => [...String(obs || "").matchAll(/NF[\s.:ºo°-]*(\d{2,})/gi)].map((m) => semZeros(m[1]));
const lerValor = (t) => {
  const s = String(t).trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};
const fmt = (v) => v.toFixed(2).replace(".", ",");

function ItensNota({ itens, frete }) {
  const fretes = ratear(frete, itens.map((x) => x.valor_item ?? x.valor));
  return (
    <table className="w-full text-xs mt-1">
      <thead className="text-neutro-500"><tr><th className="text-left font-normal">Insumo</th><th className="text-right font-normal">Qtd</th><th className="text-right font-normal">Valor do item</th><th className="text-right font-normal">Frete rateado</th><th className="text-right font-normal">Custo final/un</th></tr></thead>
      <tbody>
        {itens.map((x, i) => {
          const valor = x.valor_item ?? x.valor;
          const f = x.frete ?? fretes[i];
          return (
            <tr key={x.mov_id} className="tnum" data-testid={`frete-item-${x.mov_id}`}>
              <td>{x.insumo_nome}</td>
              <td className="text-right">{num(x.quantidade)} {x.unidade}</td>
              <td className="text-right">{brl(valor)}</td>
              <td className="text-right">{brl(f)}</td>
              <td className="text-right">{x.quantidade > 0 ? `${brl4(valor / x.quantidade)} → ${brl4((valor + f) / x.quantidade)}` : "—"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function FreteVinculado({ frete, onEditar, onRemover, podeEditar }) {
  const parcial = frete.itens.filter((x) => x.aplicado < x.frete - 0.005);
  return (
    <div className="space-y-2" data-testid="frete-vinculado">
      {frete.notas.map((n) => (
        <div key={n.nota_id} className="rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2">
          <div className="flex justify-between text-sm"><span>NF {n.numero} · {n.fornecedor}</span><span className="tnum font-medium">{brl(n.valor)}</span></div>
          <ItensNota itens={frete.itens.filter((x) => x.nota_id === n.nota_id)} />
        </div>
      ))}
      {parcial.length > 0 && (
        <p className="text-xs text-amber-700" data-testid="frete-aviso-consumido">
          Parte desses insumos já tinha sido consumida: o frete foi aplicado só ao saldo em estoque ({parcial.map((x) => `${x.insumo_nome}: ${brl(x.aplicado)} de ${brl(x.frete)}`).join("; ")}). Vendas passadas não mudam.
        </p>
      )}
      {podeEditar && (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onEditar} data-testid="frete-editar-btn">Editar</Button>
          <Button size="sm" variant="ghost" className="text-red-700" onClick={onRemover} data-testid="frete-desvincular-btn">Desvincular</Button>
        </div>
      )}
    </div>
  );
}

function SeletorNotas({ notas, escolhidas, onAdd }) {
  const [busca, setBusca] = useState("");
  const t = busca.trim().toLowerCase();
  const lista = notas.filter((n) => !escolhidas.includes(n.id) && (!t || semZeros(n.numero).includes(semZeros(t)) || n.fornecedor.toLowerCase().includes(t))).slice(0, 8);
  return (
    <div className="rounded-md border p-2 space-y-1" data-testid="frete-seletor">
      <Input placeholder="Buscar por número da NF ou fornecedor" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="frete-busca-input" />
      {lista.map((n) => (
        <button key={n.id} className="w-full text-left text-sm px-2 py-1 rounded hover:bg-neutro-50 flex justify-between" onClick={() => onAdd(n.id)} data-testid={`frete-opcao-${n.id}`}>
          <span>NF {n.numero} · {n.fornecedor} · {dataBR(n.data_emissao)}</span><span className="tnum text-neutro-500">{brl(n.valor_itens)}</span>
        </button>
      ))}
      {lista.length === 0 && <p className="text-xs text-neutro-500 px-2">Nenhuma nota encontrada.</p>}
    </div>
  );
}

function EditorFrete({ lanc, obs, notas, onCancel, onSaved }) {
  const api = useApi();
  const total = Math.abs(lanc.valor);
  const [criterio, setCriterio] = useState(lanc.frete?.criterio || "valor");
  const [sel, setSel] = useState(lanc.frete ? lanc.frete.notas.map((n) => ({ nota_id: n.nota_id, valor: fmt(n.valor) })) : []);
  const [abrir, setAbrir] = useState(false);
  const [saving, setSaving] = useState(false);
  const porId = Object.fromEntries(notas.map((n) => [n.id, n]));
  const redistribuir = (ids, crit) => {
    const pesos = ids.map((id) => (crit === "quantidade" ? porId[id].quantidade_itens : porId[id].valor_itens));
    const partes = ratear(total, pesos);
    setSel(ids.map((id, i) => ({ nota_id: id, valor: fmt(partes[i]) })));
  };
  const ids = sel.map((s) => s.nota_id);
  const soma = sel.reduce((s, x) => s + lerValor(x.valor), 0);
  const fecha = Math.abs(soma - total) <= 0.01;
  const sugestoes = numerosNaObs(obs).flatMap((nr) => notas.filter((n) => semZeros(n.numero) === nr && !ids.includes(n.id)));
  const salvar = async () => {
    setSaving(true);
    try {
      if (obs !== (lanc.observacao || "")) await api("patch", `/fin/lancamentos/${lanc.id}`, { observacao: obs });
      await api("put", `/fin/lancamentos/${lanc.id}/frete`, { criterio, notas: sel.map((s) => ({ nota_id: s.nota_id, valor: lerValor(s.valor) })) });
      toast.success("Frete rateado no custo dos insumos");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setAbrir(!abrir)} data-testid="frete-vincular-notas-btn"><Plus className="h-4 w-4 mr-1" />Vincular notas</Button>
        <span className="text-xs text-neutro-500">Ratear por</span>
        <Select value={criterio} onValueChange={(v) => { setCriterio(v); redistribuir(ids, v); }}>
          <SelectTrigger className="w-40 h-8" data-testid="frete-criterio-select"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="valor">Valor (padrão)</SelectItem><SelectItem value="quantidade">Quantidade</SelectItem></SelectContent>
        </Select>
      </div>
      {sugestoes.map((n) => (
        <div key={n.id} className="text-xs text-amber-800 flex items-center gap-2" data-testid={`frete-sugestao-${n.id}`}>
          Sugestão pela observação: NF {n.numero} · {n.fornecedor}
          <button className="underline font-medium" onClick={() => redistribuir([...ids, n.id], criterio)} data-testid={`frete-sugestao-add-${n.id}`}>Adicionar</button>
        </div>
      ))}
      {abrir && <SeletorNotas notas={notas} escolhidas={ids} onAdd={(id) => redistribuir([...ids, id], criterio)} />}
      {sel.map((s, i) => {
        const n = porId[s.nota_id];
        return (
          <div key={s.nota_id} className="rounded-md border px-3 py-2" data-testid={`frete-nota-${i}`}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>NF {n?.numero} · {n?.fornecedor}</span>
              <div className="flex items-center gap-1">
                <Input className="w-28 h-8 text-right" inputMode="decimal" value={s.valor} onChange={(e) => setSel(sel.map((x, j) => (j === i ? { ...x, valor: e.target.value } : x)))} data-testid={`frete-valor-${i}`} />
                <Button variant="ghost" size="icon" onClick={() => redistribuir(ids.filter((x) => x !== s.nota_id), criterio)} data-testid={`frete-remover-${i}`}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
            {n && n.itens.length > 0 ? <ItensNota itens={n.itens} frete={lerValor(s.valor)} /> : <p className="text-xs text-red-700">Esta nota não tem itens de estoque.</p>}
          </div>
        );
      })}
      {sel.length > 0 && (
        <p className={`text-xs tnum ${fecha ? "text-neutro-500" : "text-red-700"}`} data-testid="frete-soma">
          Rateado: {brl(soma)} de {brl(total)}{fecha ? "" : ` · ${soma > total ? "passa" : "faltam"} ${brl(Math.abs(total - soma))}`}
        </p>
      )}
      <div className="flex gap-2">
        {lanc.frete && <Button size="sm" variant="outline" onClick={onCancel} data-testid="frete-cancelar-btn">Cancelar</Button>}
        <Button size="sm" onClick={salvar} disabled={saving || sel.length === 0 || !fecha} data-testid="frete-salvar-btn">Salvar frete</Button>
      </div>
    </div>
  );
}

export function FreteSecao({ lanc, obs, onSaved }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: notas } = useResource(podeEditar ? "/fin/frete/notas" : null);
  const [editando, setEditando] = useState(!lanc.frete);
  const remover = async () => {
    if (!window.confirm("Desvincular o frete e reverter o custo dos insumos?")) return;
    try {
      await api("delete", `/fin/lancamentos/${lanc.id}/frete`);
      toast.success("Frete desvinculado e custo revertido");
      onSaved();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  return (
    <div className="space-y-2 rounded-md border border-amber-200 p-3" data-testid="frete-secao">
      <Label className="text-sm">Frete referente às notas</Label>
      <p className="text-xs text-neutro-500">Soma ao custo dos insumos dessas notas. Não marca nenhuma nota como paga.</p>
      {(!editando || !podeEditar) && lanc.frete
        ? <FreteVinculado frete={lanc.frete} onEditar={() => setEditando(true)} onRemover={remover} podeEditar={podeEditar} />
        : !podeEditar ? <p className="text-sm text-neutro-500">Nenhuma nota ligada a este frete.</p>
        : notas ? <EditorFrete lanc={lanc} obs={obs} notas={notas} onCancel={() => setEditando(false)} onSaved={onSaved} /> : <Skeleton className="h-24 w-full" />}
    </div>
  );
}
