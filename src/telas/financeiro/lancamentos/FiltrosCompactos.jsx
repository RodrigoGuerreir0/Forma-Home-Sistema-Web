import { useState } from "react";
import { Search, X, SlidersHorizontal, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { PillSelect } from "@/components/PillSelect";
import { brl } from "@/lib/format";
import { TODOS, SITUACOES, buscaEhValor, valorFiltro, periodos, periodoAtual } from "@/telas/financeiro/lancamentos/filtros";

const Filtro = ({ label, children, className = "" }) => (
  <div className={`space-y-1.5 min-w-0 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

const Opcoes = ({ value, onChange, itens, testid, className = "bg-white" }) => (
  <Select value={value} onValueChange={onChange}>
    <SelectTrigger className={className} data-testid={testid}><SelectValue /></SelectTrigger>
    <SelectContent>{itens.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
  </Select>
);

const PERIODOS = [
  { valor: "mes", label: "Este mês" }, { valor: "anterior", label: "Mês passado" }, { valor: "30d", label: "30 dias" },
  { valor: "tudo", label: "Tudo" }, { valor: "outro", label: "Outro" },
];

/** Ficha de conta com o saldo atual: clicar filtra a lista. */
function FichaConta({ ativo, onClick, nome, saldo, testid }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid} aria-pressed={ativo}
      className={`shrink-0 rounded-xl border px-3 py-1.5 text-left transition-all duration-300 active:scale-[.97]
        ${ativo ? "border-brand-600 bg-brand-600 text-white shadow-sm shadow-brand-600/30" : "border-neutro-200 bg-white text-neutro-800 hover:border-brand-300"}`}>
      <span className="block text-xs font-semibold leading-tight whitespace-nowrap">{nome}</span>
      {saldo != null && (
        <span className={`block text-[11px] tnum leading-tight whitespace-nowrap ${ativo ? "text-white/80" : saldo < 0 ? "text-red-600" : "text-neutro-500"}`}>{brl(saldo)}</span>
      )}
    </button>
  );
}

/**
 * Filtros compactos: contas em fichas com saldo, período em pílula e busca que entende valor.
 * Os controles completos (com os data-testid antigos) ficam em "Mais filtros".
 */
export function FiltrosCompactos({ f, setF, contas, categorias, alterado, limpar }) {
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const [outro, setOutro] = useState(false);
  const per = outro ? "outro" : periodoAtual(f);
  const [mais, setMais] = useState(() => per === "outro" || !!f.valor || f.categoria !== TODOS || f.tipo !== TODOS);
  const escolherPeriodo = (p) => {
    setOutro(p === "outro");
    if (p === "outro") { setMais(true); return; }
    const d = periodos()[p];
    setF((x) => ({ ...x, inicio: d.inicio, fim: d.fim }));
  };
  const totalContas = (contas || []).reduce((s, c) => s + (c.saldo || 0), 0);
  const valorBusca = buscaEhValor(f.busca);
  const nMais = [f.valor, f.categoria !== TODOS, f.tipo !== TODOS, per === "outro"].filter(Boolean).length;
  return (
    <div className="mb-4 space-y-3" data-testid="lanc-filtros">
      {/* contas */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" role="group" aria-label="Conta" data-testid="lanc-contas-fichas">
        <FichaConta ativo={f.conta === TODOS} onClick={() => setF((x) => ({ ...x, conta: TODOS }))} nome="Todas" saldo={contas ? totalContas : null} testid="lanc-conta-chip-todos" />
        {(contas || []).map((c) => (
          <FichaConta key={c.id} ativo={f.conta === c.id} onClick={() => setF((x) => ({ ...x, conta: x.conta === c.id ? TODOS : c.id }))}
            nome={c.nome} saldo={c.saldo} testid={`lanc-conta-chip-${c.id}`} />
        ))}
      </div>
      {/* período, busca, situação */}
      <div className="flex flex-wrap items-center gap-2">
        <PillSelect opcoes={PERIODOS} valor={per} onChange={escolherPeriodo} rotulo="Período" testid="lanc-periodo" tamanho="sm" className="w-full sm:w-[400px]" />
        <div className="relative flex-1 min-w-[200px]">
          {valorBusca ? <Coins className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-argila-500" /> : <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutro-400" />}
          <Input className="pl-9 bg-white h-9" value={f.busca} onChange={set("busca")} placeholder="Buscar descrição ou valor (ex.: 150,00)"
            title="Digite parte da descrição ou um valor: um número procura entradas e saídas com esse valor" data-testid="lanc-filtro-busca" />
          {valorBusca && (
            <span className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-argila-50 px-2 py-0.5 text-[11px] font-medium text-argila-800 animate-in fade-in zoom-in-95 duration-200" data-testid="lanc-busca-valor">
              valor {brl(valorFiltro(f.busca))}
            </span>
          )}
        </div>
        <div className="w-full sm:w-52">
          <Opcoes value={f.situacao} onChange={set("situacao")} testid="lanc-filtro-situacao" itens={SITUACOES} className="bg-white h-9" />
        </div>
        <Button variant={mais ? "secondary" : "outline"} size="sm" className="h-9" onClick={() => setMais(!mais)} aria-expanded={mais} data-testid="lanc-mais-filtros-btn">
          <SlidersHorizontal className="h-4 w-4 mr-1" />Mais filtros
          {nMais > 0 && <span key={nMais} className="ml-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white animate-in zoom-in-50 duration-300">{nMais}</span>}
        </Button>
        {alterado && (
          <Button variant="ghost" size="sm" className="h-9 text-neutro-600" title="Limpar filtros" aria-label="Limpar filtros" onClick={limpar} data-testid="lanc-limpar-filtros-btn">
            <X className="h-4 w-4 mr-1" />Limpar
          </Button>
        )}
      </div>
      {/* mais filtros */}
      <div className={`grid transition-[grid-template-rows,opacity] duration-300 ${mais ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!mais} data-testid="lanc-mais-filtros">
        <div className={mais ? "overflow-visible" : "overflow-hidden"}>
          <div className="grid grid-cols-2 gap-3 rounded-2xl border bg-neutro-50/60 p-3 sm:grid-cols-3 lg:grid-cols-6">
            <Filtro label="Conta" className="col-span-2 sm:col-span-1"><Opcoes value={f.conta} onChange={set("conta")} testid="lanc-filtro-conta" itens={[[TODOS, "Todas"], ...(contas || []).map((c) => [c.id, c.nome])]} /></Filtro>
            <Filtro label="De"><DateField value={f.inicio} onChange={set("inicio")} testid="lanc-filtro-inicio" /></Filtro>
            <Filtro label="Até"><DateField value={f.fim} onChange={set("fim")} testid="lanc-filtro-fim" /></Filtro>
            <Filtro label="Tipo"><Opcoes value={f.tipo} onChange={set("tipo")} testid="lanc-filtro-tipo" itens={[[TODOS, "Entradas e saídas"], ["entrada", "Entradas"], ["saida", "Saídas (pagamentos)"]]} /></Filtro>
            <Filtro label="Valor (+ ou −)">
              <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutro-400">R$</span>
                <Input className="pl-9 bg-white tnum" inputMode="decimal" value={f.valor || ""} onChange={set("valor")} placeholder="0,00" title="Mostra entradas e saídas com esse valor" data-testid="lanc-filtro-valor" /></div>
            </Filtro>
            <Filtro label="Categoria" className="col-span-2 sm:col-span-1">
              <SelectBusca value={f.categoria} onChange={set("categoria")} busca="Pesquisar categoria..." testid="lanc-filtro-categoria" className="bg-white"
                opcoes={[[TODOS, "Todas"], ...(categorias || []).map((c) => [c.id, c.nome])]} />
            </Filtro>
          </div>
        </div>
      </div>
    </div>
  );
}
