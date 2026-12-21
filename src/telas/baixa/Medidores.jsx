import { Gauge } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Contador } from "@/components/Contador";
import { EstadoVazio } from "@/components/Estado";
import { brl, num } from "@/lib/format";
import { temConsumo, consumoTexto, compraTexto } from "@/lib/unidades";
import { MOLA, entrada } from "@/lib/movimento";

// listras do que sai do estoque (escritas inline porque o Tailwind não gera gradiente repetido)
const listras = (cor) => ({ backgroundImage: `repeating-linear-gradient(45deg, ${cor} 0 4px, transparent 4px 7px)` });

const qtdTxt = (l, q) => (temConsumo(l) ? consumoTexto(l, q) : `${num(q)} ${l.unidade}`);

const QtdLinha = ({ l }) => (temConsumo(l)
  ? <>{consumoTexto(l, l.necessario)} = {compraTexto(l, l.necessario)} · estoque {consumoTexto(l, l.disponivel)}</>
  : <>{num(l.necessario)} {l.unidade} de {num(l.disponivel)}</>);

/** Barra do insumo: sobra (cheio) + sai (listrado). Se faltar, a barra fica vermelha, passa do fim e treme. */
function Medidor({ l, i }) {
  const base = Math.max(l.disponivel, 1e-9);
  const sobra = Math.max(0, l.disponivel - l.necessario);
  const pctSobra = l.falta ? 0 : (sobra / base) * 100;
  const pctSai = l.falta ? 100 : (l.necessario / base) * 100;
  const e = entrada(i, { passo: 50, de: "left-3" });
  return (
    <div className={`rounded-xl px-3 py-2.5 ${l.falta ? "bg-red-50" : "bg-neutro-50"} ${e.className}`} style={e.style} data-testid={`baixa-medidor-${l.id}`} data-falta={l.falta ? "1" : "0"}>
      <div className="flex items-start justify-between gap-3 text-sm">
        <span className={`min-w-0 truncate font-medium ${l.falta ? "text-red-800" : "text-neutro-800"}`} title={l.nome}>{l.nome}</span>
        <span className="shrink-0 tnum text-neutro-700">{brl(l.necessario * (l.custo_medio || 0))}</span>
      </div>
      {/* key troca quando passa a faltar: a barra treme uma vez */}
      <div key={l.falta ? "falta" : "ok"} className={`relative mt-2 h-2.5 rounded-full ${l.falta ? "bg-red-100 animate-tremer" : "bg-neutro-200/70"}`}>
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-brand-500 transition-[width] duration-500"
          style={{ width: `${pctSobra}%`, transitionTimingFunction: MOLA }} />
        <div className={`absolute inset-y-0 rounded-r-full transition-[width,left] duration-500 ${pctSobra < 0.5 ? "rounded-l-full" : ""}`}
          style={{ left: `${pctSobra}%`, width: `${Math.min(100 - pctSobra, pctSai)}%`, transitionTimingFunction: MOLA, ...listras(l.falta ? "#C42B3A" : "#E07B3F") }} />
        {l.falta && <span aria-hidden className="absolute -right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-red-600 ring-2 ring-white motion-safe:animate-pulse" />}
      </div>
      <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs tnum">
        <span className="text-neutro-500">tem {qtdTxt(l, l.disponivel)}</span>
        <span className="text-argila-700">sai {qtdTxt(l, l.necessario)}</span>
        {l.falta
          ? <span className="font-semibold text-red-700">faltam {qtdTxt(l, l.necessario - l.disponivel)}</span>
          : <span className="text-brand-700">sobra {qtdTxt(l, sobra)}</span>}
      </div>
      <div className="sr-only" data-testid={`baixa-previa-qtd-${l.id}`}><QtdLinha l={l} /></div>
    </div>
  );
}

function Componente({ testid, nome, c, i }) {
  const e = entrada(i, { passo: 50, de: "left-3" });
  return (
    <div className={`flex justify-between gap-3 text-sm rounded-xl px-3 py-2.5 bg-neutro-50 ${e.className}`} style={e.style} data-testid={testid}>
      <span>{nome}</span>
      <span className="tnum">{num(c.qtd)} un × {brl(c.valor)} · {brl(c.qtd * c.valor)}</span>
    </div>
  );
}

/** Prévia da baixa com um medidor de estoque por insumo. */
export function Previa({ linhas, mao, corte, reservando }) {
  const total = linhas.reduce((s, l) => s + l.necessario * (l.custo_medio || 0), 0) + (mao ? mao.qtd * mao.valor : 0) + (corte ? corte.qtd * corte.valor : 0);
  const vazio = linhas.length === 0 && !mao && !corte;
  return (
    <Card className="shadow-none rounded-2xl">
      <CardHeader className="pb-2"><CardTitle className="text-base">Prévia da baixa</CardTitle></CardHeader>
      <CardContent className="space-y-2" data-testid="baixa-previa">
        {vazio && <EstadoVazio compacto icone={Gauge} titulo="Selecione o item e a quantidade" texto="Cada insumo mostra o que tem, o que sai e o que sobra." testid="baixa-previa-vazia" />}
        {linhas.map((l, i) => <Medidor key={l.id} l={l} i={i} />)}
        {mao && <Componente testid="baixa-mao-de-obra" nome="Mão de obra – montagem" c={mao} i={linhas.length} />}
        {corte && <Componente testid="baixa-corte-isopor" nome="Corte do isopor" c={corte} i={linhas.length + 1} />}
        {!vazio && (
          <>
            {reservando && <p className="text-xs text-neutro-500">O estoque mostrado já desconta os itens da lista.</p>}
            <div className="flex justify-between gap-3 pt-2 border-t text-sm font-medium">
              <span>Custo total (estimado; o sistema calcula pelo PEPS, notas mais antigas primeiro{mao ? " + mão de obra" : ""})</span>
              <span data-testid="baixa-custo-total"><Contador valor={total} formato={brl} /></span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
