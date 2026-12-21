"use client";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { brl, brl4 } from "@/lib/format";
import { nomeConsumo, nomeCompra } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { embalagemTexto, nivel, pctMinimo, qtdDetalhe, qtdTexto, unidadeExib } from "./comum";
import { Medidor, SeloNivel } from "./Medidor";

/**
 * Mínimo editável na própria linha, na mesma unidade do estoque (rolos, placas, g...).
 * Quem só vê enxerga o texto. Esc volta ao valor salvo.
 */
function CampoMinimo({ i, valor, mudou, minimo, onMudar }) {
  const podeEditar = useEdicao();
  if (!podeEditar) {
    return (
      <span className="tnum" data-testid={`insumo-minimo-${i.id}`}>
        {qtdTexto(i, i.estoque_minimo)}
        {qtdDetalhe(i, i.estoque_minimo) && <span className="block text-xs text-neutro-500">{qtdDetalhe(i, i.estoque_minimo)}</span>}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col items-end">
      <span className="relative inline-flex items-center gap-1.5">
        {mudou && (
          <span className="absolute -left-3 flex h-2 w-2" title="Alterado, ainda não salvo">
            <span className="absolute inline-flex h-full w-full rounded-full bg-argila-400 opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-argila-500" />
          </span>
        )}
        <input type="number" step="any" min="0" inputMode="decimal" value={valor}
          onChange={(e) => onMudar(i.id, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onMudar(i.id, null); e.currentTarget.blur(); } }}
          onBlur={(e) => { if (e.target.value === "") onMudar(i.id, null); }}
          aria-label={`Estoque mínimo de ${i.nome} em ${unidadeExib(i)}`} data-testid={`insumo-minimo-${i.id}`}
          className={`h-8 w-20 rounded-lg border bg-white px-2 text-right text-sm tnum transition-[border-color,box-shadow] duration-200
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none
            ${mudou ? "border-argila-400 ring-2 ring-argila-200" : "border-neutro-200 hover:border-neutro-300"}`} />
        <span className="w-10 text-left text-xs text-neutro-500 truncate">{unidadeExib(i)}</span>
      </span>
      {qtdDetalhe(i, minimo) && <span className="pr-[2.875rem] text-[11px] text-neutro-500 tnum">{qtdDetalhe(i, minimo)}</span>}
    </span>
  );
}

function Acoes({ i, onAbrir, onExcluir }) {
  const podeEditar = useEdicao();
  return (
    <span className="inline-flex whitespace-nowrap">
      <Button variant="ghost" size="icon" title={podeEditar ? "Editar" : "Ver detalhes"} aria-label={podeEditar ? `Editar ${i.nome}` : `Ver ${i.nome}`}
        onClick={() => onAbrir(i)} data-testid={`editar-insumo-${i.id}`}>
        {podeEditar ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Button>
      {podeEditar && (
        <Button variant="ghost" size="icon" className="text-neutro-500 hover:text-red-700" title="Excluir" aria-label={`Excluir ${i.nome}`}
          onClick={() => onExcluir(i)} data-testid={`excluir-insumo-${i.id}`}>
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </span>
  );
}

const Custo = ({ i }) => (
  i.embalagem_qtd ? (
    <>
      {brl(i.custo_medio * i.embalagem_qtd)}/{nomeCompra(i)}
      <div className="text-xs text-neutro-500">{brl4(i.custo_medio)}/{nomeConsumo(i)}</div>
    </>
  ) : <>{brl4(i.custo_medio)}/{i.unidade}</>
);

const Estoque = ({ i }) => (
  <span data-testid={`insumo-estoque-${i.id}`}>
    {qtdTexto(i, i.estoque_atual)}
    {qtdDetalhe(i, i.estoque_atual) && <span className="block text-xs text-neutro-500">{qtdDetalhe(i, i.estoque_atual)}</span>}
  </span>
);

const Nome = ({ i, onAbrir }) => (
  <button type="button" onClick={() => onAbrir(i)} className="text-left font-medium text-neutro-900 hover:text-brand-700 hover:underline underline-offset-2">
    {i.nome}
    {i.embalagem_qtd && <span className="block text-xs font-normal text-neutro-500" data-testid={`insumo-embalagem-${i.id}`}>{embalagemTexto(i)}</span>}
  </button>
);

/**
 * Lista de insumos em tabela (computador) ou cartões (celular ou quando a pessoa escolhe).
 * minimoDe(i) devolve o mínimo do rascunho (prévia viva do medidor); valorMin(i) o texto do campo.
 */
export function ListaInsumos({ itens, modo, cascata, minimoDe, valorMin, mudou, onMudarMin, onAbrir, onExcluir }) {
  if (modo === "cartoes") {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="insumos-cartoes">
        {itens.map((i, k) => {
          const min = minimoDe(i);
          const n = nivel(i, min);
          const e = entrada(k, { passo: 35, limite: 18 });
          return (
            <div key={`${cascata}-${i.id}`} className={`rounded-2xl border bg-card p-3.5 transition-shadow hover:shadow-md ${n === "critico" ? "border-red-200" : ""} ${e.className}`}
              style={e.style} data-testid={`insumo-cartao-${i.id}`}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1"><Nome i={i} onAbrir={onAbrir} /></div>
                <SeloNivel n={n} pct={pctMinimo(i, min)} testid={`insumo-nivel-${i.id}`} />
              </div>
              <Medidor estoque={i.estoque_atual} minimo={min} className="mt-3" testid={`insumo-medidor-${i.id}`} />
              <div className="mt-3 flex items-start justify-between gap-3 text-sm">
                <div className="tnum">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-neutro-400">Estoque</div>
                  <Estoque i={i} />
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-neutro-400">Mínimo</div>
                  <CampoMinimo i={i} valor={valorMin(i)} mudou={mudou(i)} minimo={min} onMudar={onMudarMin} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2">
                <div className="text-xs text-neutro-500 tnum"><span className="font-semibold text-neutro-900">{brl(i.valor_estoque)}</span> em estoque</div>
                <Acoes i={i} onAbrir={onAbrir} onExcluir={onExcluir} />
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <Card className="shadow-none overflow-x-auto rounded-2xl">
      <Table data-testid="insumos-table">
        <TableHeader>
          <TableRow className="bg-neutro-50">
            <TableHead>Nome</TableHead>
            <TableHead className="w-[190px]">Nível</TableHead>
            <TableHead className="text-right">Estoque</TableHead>
            <TableHead className="text-right">Mínimo</TableHead>
            <TableHead className="text-right">Custo médio (PEPS)</TableHead>
            <TableHead className="text-right">Valor em estoque</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {itens.map((i, k) => {
            const min = minimoDe(i);
            const n = nivel(i, min);
            const e = entrada(k, { passo: 30, limite: 20 });
            return (
              <TableRow key={`${cascata}-${i.id}`} data-testid={`insumo-row-${i.id}`} className={`${mudou(i) ? "bg-argila-50/40" : ""} ${e.className}`} style={e.style}>
                <TableCell><Nome i={i} onAbrir={onAbrir} /></TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Medidor estoque={i.estoque_atual} minimo={min} className="w-20 shrink-0" testid={`insumo-medidor-${i.id}`} />
                    <SeloNivel n={n} pct={pctMinimo(i, min)} testid={`insumo-nivel-${i.id}`} />
                  </div>
                </TableCell>
                <TableCell className="text-right tnum whitespace-nowrap"><Estoque i={i} /></TableCell>
                <TableCell className="text-right whitespace-nowrap"><CampoMinimo i={i} valor={valorMin(i)} mudou={mudou(i)} minimo={min} onMudar={onMudarMin} /></TableCell>
                <TableCell className="text-right tnum whitespace-nowrap"><Custo i={i} /></TableCell>
                <TableCell className="text-right tnum">{brl(i.valor_estoque)}</TableCell>
                <TableCell className="text-right"><Acoes i={i} onAbrir={onAbrir} onExcluir={onExcluir} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
