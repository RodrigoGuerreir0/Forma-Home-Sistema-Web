import { useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Check, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { Bolinha } from "./comum";

const CORES_SUGERIDAS = ["#ffffff", "#111827", "#9ca3af", "#16a34a", "#86efac", "#2563eb", "#93c5fd", "#ec4899", "#f9a8d4", "#f59e0b", "#d6c3a3", "#7c3aed"];

function Lista({ titulo, tabela, itens, campoAtivo, comCor, reload, ajuda }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [novo, setNovo] = useState("");
  const [novoHex, setNovoHex] = useState("");
  const [editando, setEditando] = useState(null);
  const run = async (fn, msg) => { try { const r = await fn(); if (msg) toast.success(typeof msg === "function" ? msg(r) : msg); reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; } };
  const criar = async () => {
    if (!novo.trim()) return;
    if (await run(() => api("post", `/producao/cadastros/${tabela}`, { nome: novo, hex: novoHex }), "Cadastrado")) { setNovo(""); setNovoHex(""); }
  };
  const salvar = async (i) => {
    if (await run(() => api("put", `/producao/cadastros/${tabela}/${i.id}`, { nome: editando.nome, hex: editando.hex ?? i.hex, ativo: i[campoAtivo] }), "Salvo")) setEditando(null);
  };
  const ordenados = [...itens].sort((a, b) => Number(b[campoAtivo]) - Number(a[campoAtivo]) || a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));

  const SeletorCor = ({ valor, onChange }) => (
    <div className="flex flex-wrap gap-1">
      {CORES_SUGERIDAS.map((h) => (
        <button key={h} type="button" onClick={() => onChange(h)} title={h}
          className={`h-5 w-5 rounded-full border ${valor === h ? "ring-2 ring-brand-600 ring-offset-1" : "border-neutro-300"}`} style={{ background: h }} />
      ))}
      <input type="color" value={valor || "#ffffff"} onChange={(e) => onChange(e.target.value)} className="h-5 w-6 cursor-pointer" title="Outra cor" />
    </div>
  );

  return (
    <Card className="shadow-none min-w-0">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{titulo}</CardTitle>
        {ajuda && <p className="text-xs text-neutro-500">{ajuda}</p>}
      </CardHeader>
      <CardContent className="space-y-3">
        {podeEditar && <div className="space-y-2">
          <div className="flex gap-2">
            <Input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && criar()} placeholder={`Novo(a) ${titulo.toLowerCase().replace(/s$/, "")}`} data-testid={`novo-${tabela}`} />
            <Button onClick={criar} disabled={!novo.trim()} size="icon" title="Adicionar" data-testid={`add-${tabela}`}><Plus className="h-4 w-4" /></Button>
          </div>
          {comCor && novo && <SeletorCor valor={novoHex} onChange={setNovoHex} />}
        </div>}
        <ul className="divide-y max-h-[460px] overflow-y-auto">
          {ordenados.map((i) => (
            <li key={i.id} className={`py-2 ${i[campoAtivo] ? "" : "opacity-50"}`}>
              {editando?.id === i.id ? (
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    <Input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} className="h-8" autoFocus />
                    <Button size="icon" className="h-8 w-8 shrink-0" onClick={() => salvar(i)}><Check className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setEditando(null)}><X className="h-4 w-4" /></Button>
                  </div>
                  {comCor && <SeletorCor valor={editando.hex ?? i.hex} onChange={(h) => setEditando({ ...editando, hex: h })} />}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {comCor && <Bolinha hex={i.hex} className="h-3.5 w-3.5" />}
                  <span className="flex-1 min-w-0 truncate text-sm">{i.nome}</span>
                  <Switch checked={i[campoAtivo]} title={i[campoAtivo] ? "Ativo (aparece nos lançamentos)" : "Inativo"} disabled={!podeEditar}
                    onCheckedChange={(v) => run(() => api("put", `/producao/cadastros/${tabela}/${i.id}`, { nome: i.nome, hex: i.hex || "", ativo: v }))} />
                  {podeEditar && <>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400" title="Renomear" onClick={() => setEditando({ id: i.id, nome: i.nome })}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400 hover:text-red-600" title="Excluir"
                    onClick={() => run(() => api("delete", `/producao/cadastros/${tabela}/${i.id}`), (r) => (r.desativado ? "Já tem lançamentos: foi desativado em vez de excluído" : "Excluído"))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  </>}
                </div>
              )}
            </li>
          ))}
          {!itens.length && <li className="py-4 text-sm text-neutro-500">Nada cadastrado ainda.</li>}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Regras "arquivo de impressão -> modelo", criadas ao confirmar uma impressão com "Lembrar" no painel de impressoras. */
function RegrasImpressao() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: regras, reload } = useResource("/producao/regras-impressao");
  if (!regras) return null;
  const apagar = async (r) => {
    try { await api("post", `/producao/regras-impressao/${r.id}/apagar`); toast.success("Regra apagada: as próximas impressões deste arquivo vão pedir confirmação"); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Card className="shadow-none min-w-0" data-testid="regras-impressao">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Arquivos de impressão lembrados</CardTitle>
        <p className="text-xs text-neutro-500">Impressões destes arquivos entram na produção sozinhas. Para criar, marque “Lembrar” ao confirmar uma impressão na aba Impressoras.</p>
      </CardHeader>
      <CardContent>
        {!regras.length ? <p className="text-sm text-neutro-500">Nenhum arquivo lembrado ainda.</p> : (
          <ul className="divide-y">
            {regras.map((r) => (
              <li key={r.id} className="py-2 flex items-center gap-2 text-sm">
                <span className="flex-1 min-w-0 truncate" title={r.titulo}>{r.titulo}</span>
                <span className="text-neutro-500 truncate max-w-[45%]">{r.quantidade}× {r.modelo} · {r.cor || "cor do filamento"}</span>
                {podeEditar && (
                <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400 hover:text-red-600 shrink-0" title="Apagar regra" onClick={() => apagar(r)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function Cadastros() {
  const { data, reload } = useResource("/producao/cadastros");
  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Lista titulo="Modelos" tabela="modelos" itens={data.modelos} campoAtivo="ativo" reload={reload} ajuda="Ex.: Barril, Cilindro, Cone." />
        <Lista titulo="Cores" tabela="cores" itens={data.cores} campoAtivo="ativo" comCor reload={reload} ajuda="Escolha também a cor da bolinha, para achar rápido." />
        <Lista titulo="Impressoras" tabela="impressoras" itens={data.impressoras} campoAtivo="ativa" reload={reload} ajuda="Já vêm 18 cadastradas. Renomeie como quiser." />
      </div>
      <RegrasImpressao />
    </div>
  );
}
