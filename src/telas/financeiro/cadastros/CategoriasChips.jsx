import { useMemo, useState } from "react";
import { Plus, Pencil, X, Search, Tags } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PillSelect } from "@/components/PillSelect";
import { Estado } from "@/components/Estado";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, errMsg } from "@/lib/api";
import { useCategorias } from "@/lib/categorias";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";

const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// tamanho do chip pelo uso (classes por extenso para o Tailwind achar)
const TAMANHOS = [
  "text-xs px-2.5 py-1 opacity-80",
  "text-sm px-3 py-1",
  "text-sm px-3.5 py-1.5 font-medium",
  "text-base px-4 py-1.5 font-semibold",
];
const tamanhoDe = (usos, max) => (!usos ? 0 : usos >= max * 0.5 ? 3 : usos >= max * 0.15 ? 2 : 1);

/** Renomear: Enter salva, Esc cancela. Clicar fora CANCELA (antes salvava sem querer). */
function EditorChip({ c, onSalvar, onCancelar }) {
  const [nome, setNome] = useState(c.nome);
  return (
    <span className="inline-flex items-center gap-1 rounded-full border-2 border-brand-400 bg-white pl-1 pr-1 py-0.5 shadow-sm animate-in zoom-in-95 duration-200" data-testid={`categoria-row-${c.id}`}>
      <Input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); if (nome.trim() && nome.trim() !== c.nome) onSalvar(nome.trim()); else onCancelar(); }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onCancelar(); }
        }}
        onBlur={onCancelar}
        className="h-7 w-44 border-0 px-2 text-sm shadow-none focus-visible:ring-0" data-testid="categoria-editar-input" />
      <span className="hidden sm:inline pr-1 text-[10px] text-neutro-400 whitespace-nowrap">Enter salva · Esc cancela</span>
    </span>
  );
}

function Chip({ c, nivel, editando, onEditar, onSalvar, onCancelar, onExcluir, anim }) {
  const podeEditar = useEdicao();
  const excluivel = !c.usos && !c.sistema;
  if (editando) return <EditorChip c={c} onSalvar={onSalvar} onCancelar={onCancelar} />;
  return (
    <span data-testid={`categoria-row-${c.id}`} data-usos={c.usos}
      onDoubleClick={podeEditar ? onEditar : undefined} title={`${c.nome} · ${c.usos} lançamento(s)${podeEditar ? " · duplo clique para renomear" : ""}`}
      className={`group relative inline-flex items-center gap-1.5 rounded-full border select-none transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm
        ${c.sistema ? "border-brand-200 bg-brand-50 text-brand-900" : c.usos ? "bg-white text-neutro-800 hover:border-brand-300" : "border-dashed bg-neutro-50 text-neutro-500"}
        ${TAMANHOS[nivel]} ${anim?.className || ""}`} style={anim?.style}>
      <span>{c.nome}</span>
      <span className="rounded-full bg-neutro-100 px-1.5 text-[10px] font-bold tnum text-neutro-600">{c.usos}</span>
      {c.sistema && <span className="text-[10px] text-brand-700">{c.sistema === "frete_compra" ? "custo dos insumos" : "CMV"}</span>}
      {podeEditar && (
        <span className="inline-flex items-center gap-0.5 sm:w-0 sm:overflow-hidden sm:opacity-0 sm:group-hover:w-auto sm:group-hover:opacity-100 sm:group-focus-within:w-auto sm:group-focus-within:opacity-100 transition-opacity">
          <button type="button" onClick={onEditar} className="rounded-full p-0.5 text-neutro-400 hover:bg-neutro-100 hover:text-neutro-700" aria-label={`Renomear ${c.nome}`} data-testid={`editar-categoria-${c.id}`}><Pencil className="h-3 w-3" /></button>
          {excluivel ? (
            <button type="button" onClick={onExcluir} className="rounded-full p-0.5 text-neutro-400 hover:bg-red-50 hover:text-red-600" aria-label={`Excluir ${c.nome}`} data-testid={`excluir-categoria-${c.id}`}><X className="h-3 w-3" /></button>
          ) : (
            <button type="button" disabled className="rounded-full p-0.5 text-neutro-200 cursor-not-allowed" title={c.sistema ? "Categoria do sistema" : "Categoria em uso"} data-testid={`excluir-categoria-${c.id}`}><X className="h-3 w-3" /></button>
          )}
        </span>
      )}
    </span>
  );
}

/** Categorias de pagamento como chips: o tamanho mostra o uso; duplo clique renomeia. */
export function CategoriasChips() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data, error, reload } = useCategorias();
  const [nome, setNome] = useState("");
  const [editando, setEditando] = useState(null);
  const [apagar, setApagar] = useState(null);
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState("uso");
  const run = async (fn, ok) => {
    try { await fn(); toast.success(ok); await reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; }
  };
  const criar = () => run(async () => { await api("post", "/fin/categorias", { nome: nome.trim() }); setNome(""); }, "Categoria criada");
  const renomear = async (c, novo) => { if (await run(() => api("put", `/fin/categorias/${c.id}`, { nome: novo }), "Categoria renomeada")) setEditando(null); };
  const excluir = () => { const c = apagar; setApagar(null); run(() => api("delete", `/fin/categorias/${c.id}`), "Categoria excluída"); };

  const lista = useMemo(() => {
    const ps = simples(busca).split(/\s+/).filter(Boolean);
    const xs = (data || []).filter((c) => ps.every((p) => simples(c.nome).includes(p)));
    return [...xs].sort((a, b) => (ordem === "uso" ? (b.usos || 0) - (a.usos || 0) : 0) || a.nome.localeCompare(b.nome, "pt-BR"));
  }, [data, busca, ordem]);
  // chips só paginam quando a lista fica longa (mais de 50 ou mais que a quantidade escolhida)
  const pag = usePaginacao(lista, { chave: "fin.categorias", padrao: 50 });
  const longa = lista.length > Math.min(50, pag.tamanho);
  const max = Math.max(1, ...(data || []).map((c) => c.usos || 0));
  const semUso = (data || []).filter((c) => !c.usos).length;

  return (
    <Card className="shadow-none">
      <CardHeader className="pb-2 flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Categorias de pagamento</CardTitle>
        {data?.length > 0 && <span className="text-xs text-neutro-500">{data.length} categoria(s){semUso ? ` · ${semUso} sem uso` : ""}</span>}
      </CardHeader>
      <CardContent className="space-y-3">
        {podeEditar && <div className="flex gap-2">
          <Input placeholder="Ex.: Aluguel, Energia, Impostos" value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === "Enter" && nome.trim() && criar()} data-testid="categoria-nome-input" />
          <Button onClick={criar} disabled={!nome.trim()} data-testid="categoria-adicionar-btn"><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
        </div>}
        {data?.length > 6 && (
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
              <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar categoria" className="pl-8" data-testid="categoria-busca" />
            </div>
            <PillSelect opcoes={[{ valor: "uso", label: "Mais usadas" }, { valor: "az", label: "A–Z" }]} valor={ordem} onChange={setOrdem} rotulo="Ordem" testid="categoria-ordem" tamanho="sm" className="sm:w-52" />
          </div>
        )}
        <Estado data={data} error={error} reload={reload}
          vazio={data?.length === 0 && { icone: Tags, titulo: "Nenhuma categoria criada", texto: podeEditar ? "Crie a primeira acima (ex.: Aluguel)." : undefined, compacto: true }}>
          {() => (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2" data-testid="categorias-chips">
                {(longa ? pag.visiveis : lista).map((c, i) => (
                  <Chip key={c.id} c={c} nivel={tamanhoDe(c.usos || 0, max)} editando={editando === c.id} anim={entrada(i, { passo: 15, limite: 40, de: "nada" })}
                    onEditar={() => setEditando(c.id)} onCancelar={() => setEditando(null)} onSalvar={(novo) => renomear(c, novo)} onExcluir={() => setApagar(c)} />
                ))}
                {!lista.length && <span className="text-sm text-neutro-500">Nada com essa busca.</span>}
              </div>
              {longa && <Paginacao pag={pag} rotulo="categorias" testid="categorias-paginacao" />}
            </div>
          )}
        </Estado>
        {podeEditar && data?.length > 0 && <p className="text-xs text-neutro-500">Duplo clique numa categoria para renomear (Enter salva, Esc cancela). Só dá para excluir as que não têm uso.</p>}
      </CardContent>
      {apagar && (
        <AlertDialog open onOpenChange={(o) => { if (!o) setApagar(null); }}>
          <AlertDialogContent data-testid="excluir-categoria-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir a categoria "{apagar.nome}"?</AlertDialogTitle>
              <AlertDialogDescription>Ela não tem nenhum lançamento. Você pode criar de novo depois.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={excluir} className="bg-red-600 hover:bg-red-700" data-testid="excluir-categoria-confirmar">Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Card>
  );
}
