"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Contador } from "@/components/Contador";
import { Anel } from "@/components/Anel";
import { brl } from "@/lib/format";
import { COR, brlC, nomeMes } from "@/components/graficos";
import { BrilhoCarregando, useMontado } from "./comum";

/** Cartão de número: conta do zero ao entrar e de um valor ao outro quando o mês muda. */
export function Kpi({ label, valor, icon: Icon, detalhe, negativo, selo, carregando = false, lado, rodape, testid, indice = 0 }) {
  const montado = useMontado();
  return (
    <Card className={`relative overflow-hidden rounded-2xl shadow-none min-w-0 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 transition-opacity ${carregando ? "opacity-70" : ""}`}
      style={{ animationDelay: `${indice * 60}ms` }} aria-busy={carregando || undefined}>
      <BrilhoCarregando ativo={carregando} />
      <CardContent className="p-5">
        {/* título sempre numa linha só: se não couber junto do selo, o selo desce (e o título encurta com "…" em último caso) */}
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="min-w-0 max-w-full truncate whitespace-nowrap text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight" title={label}>{label}</span>
          <span className="flex items-center gap-1.5 shrink-0 ml-auto">
            {selo}
            <Icon className="h-4 w-4 text-neutro-400" />
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className={`text-2xl xl:text-xl 2xl:text-2xl font-semibold tnum whitespace-nowrap transition-colors duration-300 ${negativo ? "text-red-600" : "text-neutro-900"}`} data-testid={testid}>
            <Contador valor={montado ? valor : 0} formato={brl} duracao={700} />
          </div>
          {lado}
        </div>
        {detalhe && <div className="mt-1 text-xs text-neutro-500 min-w-0">{detalhe}</div>}
        {rodape && <div className="mt-1.5 flex flex-wrap items-center gap-1 min-h-[22px]">{rodape}</div>}
      </CardContent>
    </Card>
  );
}

/**
 * Seta ▲▼ contra o mês anterior. bomSobe=false para saídas (subir é ruim).
 * Sem base (mês anterior zerado) mostra só "sem base".
 */
export function Comparacao({ atual, anterior, mesAnterior, bomSobe = true, testid }) {
  if (!anterior) return <span className="text-[11px] text-neutro-400" data-testid={testid}>sem base em {nomeMes(mesAnterior)}</span>;
  const dif = atual - anterior;
  const pct = Math.round((dif / Math.abs(anterior)) * 100);
  if (Math.abs(dif) < 0.005) return <span className="text-[11px] text-neutro-500" data-testid={testid}>igual a {nomeMes(mesAnterior)}</span>;
  const sobe = dif > 0;
  const bom = sobe === bomSobe;
  const Ic = sobe ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tnum animate-in fade-in zoom-in-95 duration-300 ${bom ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
      title={`${nomeMes(mesAnterior)}: ${brlC(anterior)} · diferença ${brlC(dif)}`} data-testid={testid}>
      <Ic className="h-3 w-3" />{Math.abs(pct) > 999 ? ">999" : Math.abs(pct)}% <span className="font-normal opacity-80">vs {nomeMes(mesAnterior)}</span>
    </span>
  );
}

/** Mini barras dos 6 meses do fluxo: o último (mês escolhido) em cor cheia, os outros claros; negativos descem. */
export function MiniBarras({ valores, cor = COR.saldo, largura = 64, altura = 26, testid }) {
  const montado = useMontado();
  if (!valores?.length) return null;
  const max = Math.max(...valores.map((v) => Math.abs(v)), 1);
  const temNeg = valores.some((v) => v < 0);
  const zero = temNeg ? altura / 2 : altura - 1;
  const escala = (temNeg ? altura / 2 - 1 : altura - 2) / max;
  const passo = largura / valores.length;
  const b = Math.max(3, passo - 3);
  return (
    <svg width={largura} height={altura} aria-hidden="true" className="shrink-0" data-testid={testid}>
      {temNeg && <line x1="0" x2={largura} y1={zero} y2={zero} stroke="#CFCBC2" strokeWidth="1" />}
      {valores.map((v, i) => {
        const h = Math.max(1, Math.abs(v) * escala);
        const ult = i === valores.length - 1;
        const hh = montado ? h : 0;
        const yy = v < 0 ? zero : zero - hh;
        // altura e y também no style: assim a transição CSS anima a barra crescendo
        return (
          <rect key={i} x={i * passo + (passo - b) / 2} width={b} rx="1.5" y={yy} height={hh}
            fill={v < 0 ? COR.negativo : cor} opacity={ult ? 1 : 0.32}
            style={{ y: yy, height: hh, transition: `height 600ms ease-out ${i * 50}ms, y 600ms ease-out ${i * 50}ms` }} />
        );
      })}
    </svg>
  );
}

/** Anel da margem do mês (resultado ÷ entradas). */
export function AnelMargem({ resultado, entradas, testid }) {
  if (!entradas) return <span className="text-xs text-neutro-400" data-testid={testid}>—</span>;
  const margem = (resultado / entradas) * 100;
  const neg = margem < 0;
  return (
    <span data-testid={testid} title={`Margem do mês: ${margem.toFixed(1).replace(".", ",")}% (resultado ÷ entradas)`}>
      <Anel partes={[{ valor: Math.min(100, Math.abs(margem)), cor: neg ? "stroke-red-500" : "stroke-green-500" }]} total={100} tamanho="h-12 w-12" espessura={4}
        rotulo={`Margem ${Math.round(margem)}%`}>
        <span className={`text-[10.5px] font-bold tnum ${neg ? "text-red-700" : "text-green-700"}`}>{Math.abs(margem) >= 1000 ? (neg ? "<-999" : ">999") : Math.round(margem)}%</span>
      </Anel>
    </span>
  );
}
