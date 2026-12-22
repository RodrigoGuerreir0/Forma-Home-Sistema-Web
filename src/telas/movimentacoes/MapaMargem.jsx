import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { brl } from "@/lib/format";
import { COR } from "@/components/graficos";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { entrada } from "@/lib/movimento";
import { Delta } from "./comum";

const num = (v, d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d }).format(Number(v) || 0);
const pctTxt = (v) => (v == null ? "—" : `${String(v).replace(".", ",")}%`);
const curto = (s, n = 22) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function useLargura() {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Bolhas: unidades vendidas (x) × margem bruta (y); tamanho = faturamento. */
function Bolhas({ itens, foco, onFoco }) {
  const [ref, w] = useLargura();
  const H = 260, E = 44, D = 16, T = 14, B = 30;
  const pts = itens.filter((x) => x.margem != null);
  if (!pts.length) return null;
  const maxX = Math.max(1, ...pts.map((x) => x.unidades)) * 1.08;
  const minY = Math.min(0, Math.floor(Math.min(...pts.map((x) => x.margem)) / 10) * 10);
  const maxY = Math.max(10, Math.ceil(Math.max(...pts.map((x) => x.margem)) / 10) * 10);
  const maxR = Math.max(1, ...pts.map((x) => x.receita));
  const sx = (v) => E + (v / maxX) * (w - E - D);
  const sy = (v) => T + (1 - (v - minY) / (maxY - minY || 1)) * (H - T - B);
  const raio = (r) => 5 + Math.sqrt(r / maxR) * 17;
  const passoY = (maxY - minY) / 4;
  const ticksY = Array.from({ length: 5 }, (_, i) => Math.round(minY + i * passoY));
  const ticksX = Array.from({ length: 4 }, (_, i) => Math.round((maxX / 1.08 / 3) * i));
  const rotulados = new Set([...pts].sort((a, b) => b.receita - a.receita).slice(0, 3).map((x) => x.produto_id));
  const sel = foco && pts.find((x) => x.produto_id === foco);
  // maiores atrás, menores na frente
  const ordem = [...pts].sort((a, b) => b.receita - a.receita);
  return (
    <div ref={ref} className="relative" data-testid="cmv-mapa-bolhas">
      <svg width={w} height={H} role="img" aria-label="Mapa de margem: unidades vendidas por margem bruta de cada produto">
        {ticksY.map((t) => (
          <g key={t}>
            <line x1={E} x2={w - D} y1={sy(t)} y2={sy(t)} stroke={t === 0 ? "#B9B5AC" : COR.grade} strokeDasharray={t === 0 ? undefined : "3 3"} />
            <text x={E - 6} y={sy(t) + 3.5} textAnchor="end" fontSize="10" fill={COR.eixo}>{t}%</text>
          </g>
        ))}
        {ticksX.map((t) => <text key={t} x={sx(t)} y={H - 12} textAnchor="middle" fontSize="10" fill={COR.eixo}>{num(t)}</text>)}
        <text x={w - D} y={H - 1} textAnchor="end" fontSize="10" fill={COR.eixo}>unidades vendidas →</text>
        {ordem.map((x, i) => {
          const ativo = foco === x.produto_id;
          const apagado = foco && !ativo;
          const r = raio(x.receita);
          return (
            <g key={x.produto_id} className="cursor-pointer" onMouseEnter={() => onFoco(x.produto_id)} onMouseLeave={() => onFoco(null)} onClick={() => onFoco(ativo ? null : x.produto_id)}
              data-testid={`cmv-bolha-${x.produto_id}`}>
              <circle cx={sx(x.unidades)} cy={sy(x.margem)} r={r} fill={x.margem < 0 ? COR.negativo : COR.saldo} fillOpacity={apagado ? 0.12 : ativo ? 0.9 : 0.55}
                stroke="#fff" strokeWidth="2" className="animate-in fade-in zoom-in-50 fill-mode-both duration-500 transition-[fill-opacity]"
                style={{ animationDelay: `${Math.min(i, 20) * 30}ms`, transformOrigin: `${sx(x.unidades)}px ${sy(x.margem)}px` }} />
              <circle cx={sx(x.unidades)} cy={sy(x.margem)} r={Math.max(r, 12)} fill="transparent" />
              {rotulados.has(x.produto_id) && !apagado && (
                <text x={Math.min(sx(x.unidades) + r + 4, w - D - 4)} y={sy(x.margem) + 3.5} fontSize="10.5" fill={COR.texto}
                  textAnchor={sx(x.unidades) + r + 120 > w ? "end" : "start"} className="pointer-events-none">{curto(x.nome)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {sel && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-white px-3 py-2 text-xs shadow-md whitespace-nowrap"
          style={{ left: sx(sel.unidades) > w - 200 ? undefined : sx(sel.unidades) + 14, right: sx(sel.unidades) > w - 200 ? w - sx(sel.unidades) + 14 : undefined, top: Math.max(0, sy(sel.margem) - 30) }}>
          <div className="font-semibold text-neutro-900">{curto(sel.nome, 40)}</div>
          <div className="tnum text-neutro-600">{num(sel.unidades)} un · faturamento {brl(sel.receita)}</div>
          <div className="tnum text-neutro-600">CMV {brl(sel.cmv)} · margem {pctTxt(sel.margem)}</div>
        </div>
      )}
      <p className="text-[11px] text-neutro-500">Tamanho da bolha = faturamento. Acima e à direita: vende muito e com boa margem. Vermelho: margem negativa.</p>
    </div>
  );
}

const COLS = [
  ["nome", "Produto", "text-left"], ["unidades", "Unidades", "text-right w-24"], ["cmv_unitario", "CMV unit.", "text-right w-28"],
  ["cmv", "CMV total", "text-right w-32"], ["receita", "Faturamento", "text-right w-32"], ["margem", "Margem bruta", "text-left w-56 pl-4"],
];

function BarraMargem({ m }) {
  if (m == null) return <span className="text-neutro-400">—</span>;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded bg-neutro-100"><div className="h-2 rounded transition-[width] duration-700" style={{ width: `${Math.max(0, Math.min(100, m))}%`, background: m < 0 ? COR.negativo : COR.entradas }} /></div>
      <span className={`w-12 text-right text-xs font-medium ${m < 0 ? "text-red-600" : ""}`}>{pctTxt(m)}</span>
    </div>
  );
}

/** Mapa de bolhas + tabela ordenável (no celular, cartões). `anterior`: Map produto_id → linha do período anterior. */
export function MapaMargem({ itens, anterior }) {
  const [foco, setFoco] = useState(null);
  const [ord, setOrd] = useState({ col: "cmv", dir: -1 });
  const lista = useMemo(() => [...itens].sort((a, b) => {
    const va = a[ord.col], vb = b[ord.col];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (typeof va === "string" ? va.localeCompare(vb, "pt-BR") : va - vb) * ord.dir;
  }), [itens, ord]);
  const pag = usePaginacao(lista, { chave: "cmv.produtos", padrao: 25 });
  const { setPagina } = pag;
  useEffect(() => { setPagina(1); }, [ord, setPagina]);
  const ordenar = (col) => setOrd((o) => (o.col === col ? { col, dir: -o.dir } : { col, dir: col === "nome" ? 1 : -1 }));
  const caixa = useRef(null);
  const rolagem = useRef(null);
  const irParaPagina = (n) => {
    setPagina(n);
    if (rolagem.current) rolagem.current.scrollTop = 0;
    const el = caixa.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const linhaRef = useRef({});
  useEffect(() => { if (foco) linhaRef.current[foco]?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [foco]);

  if (!itens.length) return <p className="text-sm text-neutro-500 py-4">Sem vendas com baixa no período. Ligue os SKUs e a data de início em <Link href="/produtos" className="text-brand-700 underline">Produtos</Link>.</p>;
  const semMargem = itens.filter((x) => x.margem == null).length;
  return (
    <div className="space-y-4">
      {itens.some((x) => x.margem != null) && <Bolhas itens={itens} foco={foco} onFoco={setFoco} />}
      {semMargem > 0 && <p className="text-xs text-neutro-500">{semMargem} {semMargem === 1 ? "produto sem" : "produtos sem"} faturamento ligado pelo SKU ficam fora do mapa.</p>}

      <div ref={caixa} className="scroll-mt-4">
      <div ref={rolagem} className="hidden sm:block max-h-[520px] overflow-auto">
        <table className="w-full text-sm" data-testid="cmv-tabela-produtos">
          <thead className="sticky top-0 bg-card z-[1]">
            <tr className="border-b text-xs text-neutro-500">
              {COLS.map(([c, t, cls]) => (
                <th key={c} className={`font-medium py-2 ${cls}`}>
                  <button type="button" onClick={() => ordenar(c)} data-testid={`cmv-ordenar-${c}`}
                    className={`inline-flex items-center gap-1 hover:text-neutro-900 ${ord.col === c ? "text-neutro-900" : ""}`}>
                    {t}{ord.col === c ? (ord.dir > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tnum">
            {pag.visiveis.map((x, i) => {
              const e = entrada(i, { passo: 25, limite: 15 });
              const ant = anterior?.get(x.produto_id);
              return (
                <tr key={x.produto_id} ref={(el) => { linhaRef.current[x.produto_id] = el; }}
                  onMouseEnter={() => setFoco(x.produto_id)} onMouseLeave={() => setFoco(null)}
                  className={`border-b last:border-0 transition-colors ${foco === x.produto_id ? "bg-brand-50/60" : ""} ${e.className}`} style={e.style} data-testid={`cmv-produto-${x.produto_id}`}>
                  <td className="py-2 pr-3"><div className="line-clamp-2" title={x.nome}>{x.nome}</div>{x.sku && <div className="text-[11px] text-neutro-500 font-mono">{x.sku}</div>}</td>
                  <td className="py-2 text-right">{num(x.unidades)}</td>
                  <td className="py-2 text-right">{brl(x.cmv_unitario)}{ant && <div><Delta compacto atual={x.cmv_unitario} anterior={ant.cmv_unitario} bom="desce" fmt={brl} /></div>}</td>
                  <td className="py-2 text-right font-medium">{brl(x.cmv)}</td>
                  <td className="py-2 text-right">{x.receita ? brl(x.receita) : "—"}</td>
                  <td className="py-2 pl-4">
                    <BarraMargem m={x.margem} />
                    {ant && x.margem != null && ant.margem != null && <div className="text-right"><Delta compacto pp atual={x.margem} anterior={ant.margem} bom="sobe" /></div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="sm:hidden space-y-2" data-testid="cmv-cartoes-produtos">
        {pag.visiveis.map((x, i) => {
          const e = entrada(i, { passo: 30, limite: 10 });
          return (
            <li key={x.produto_id} className={`rounded-xl border p-3 ${e.className}`} style={e.style}>
              <div className="text-sm font-medium line-clamp-2">{x.nome}</div>
              <div className="mt-1 grid grid-cols-3 gap-2 text-xs tnum">
                <div><div className="text-neutro-500">Unidades</div>{num(x.unidades)}</div>
                <div><div className="text-neutro-500">CMV</div>{brl(x.cmv)}</div>
                <div><div className="text-neutro-500">Faturamento</div>{x.receita ? brl(x.receita) : "—"}</div>
              </div>
              <div className="mt-2"><BarraMargem m={x.margem} /></div>
            </li>
          );
        })}
      </ul>
      <Paginacao pag={{ ...pag, setPagina: irParaPagina }} rotulo="produtos" testid="cmv-produtos-paginacao" className="mt-3" />
      </div>
    </div>
  );
}
