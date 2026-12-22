import { useEffect, useRef, useState } from "react";
import { CalendarRange, ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DateField } from "@/components/DateField";
import { hojeISO, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

export const fmt = (v) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0);
export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const nomeMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
export const pctBR = (v, casas = 1) => (v == null || !Number.isFinite(v) ? "–" : `${v.toFixed(casas).replace(".", ",")}%`);

const dois = (n) => String(n).padStart(2, "0");
/** Último dia do mês (mes de 1 a 12) em ISO. */
export const fimDoMes = (ano, mes) => `${ano}-${dois(mes)}-${dois(new Date(Date.UTC(ano, mes, 0)).getUTCDate())}`;
const ehFimDoMes = (iso) => iso === fimDoMes(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)));

/** Soma n meses a uma data ISO; o último dia do mês continua sendo o último dia do mês. */
export function somaMeses(iso, n) {
  const a = Number(iso.slice(0, 4)), m = Number(iso.slice(5, 7)), d = Number(iso.slice(8, 10));
  const t = a * 12 + (m - 1) + n;
  const na = Math.floor(t / 12), nm = (t % 12) + 1;
  const ult = Number(fimDoMes(na, nm).slice(8, 10));
  return `${na}-${dois(nm)}-${dois(ehFimDoMes(iso) ? ult : Math.min(d, ult))}`;
}

/** Período de mesmo tamanho (em meses) logo antes do período informado, para comparar. */
export function periodoAnterior(p) {
  const n = (Number(p.fim.slice(0, 4)) * 12 + Number(p.fim.slice(5, 7))) - (Number(p.inicio.slice(0, 4)) * 12 + Number(p.inicio.slice(5, 7))) + 1;
  return { inicio: somaMeses(p.inicio, -n), fim: somaMeses(p.fim, -n) };
}

/** Texto curto do período: "2026", "mar/2026", "mar a jun de 2026" ou as datas. */
export function rotuloPeriodo(p) {
  const hoje = hojeISO();
  const [ai, mi] = [Number(p.inicio.slice(0, 4)), Number(p.inicio.slice(5, 7))];
  const [af, mf] = [Number(p.fim.slice(0, 4)), Number(p.fim.slice(5, 7))];
  const mesesCheios = p.inicio.slice(8) === "01" && (ehFimDoMes(p.fim) || p.fim === hoje);
  if (!mesesCheios) return `${dataBR(p.inicio)} a ${dataBR(p.fim)}`;
  if (ai === af && mi === 1 && mf === 12) return `${ai} inteiro`;
  if (ai === af && mi === mf) return `${MESES[mi - 1]}/${ai}`;
  if (ai === af) return `${MESES[mi - 1]} a ${MESES[mf - 1]} de ${ai}`;
  return `${MESES[mi - 1]}/${String(ai).slice(2)} a ${MESES[mf - 1]}/${String(af).slice(2)}`;
}

/** Largura do elemento (para os gráficos em SVG). */
export function useLargura(minimo = 240) {
  const ref = useRef(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(minimo, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [minimo]);
  return [ref, w];
}

/**
 * Ao trocar de página na paginação, rola suavemente até o topo da lista se ele saiu da vista
 * (funciona também dentro de painéis com rolagem própria). Devolve o ref para pôr no topo da lista.
 */
export function useTopoAoPaginar(pagina) {
  const ref = useRef(null);
  const anterior = useRef(pagina);
  useEffect(() => {
    if (anterior.current === pagina) return;
    anterior.current = pagina;
    const el = ref.current;
    if (!el) return;
    let pai = el.parentElement;
    while (pai && !(/(auto|scroll)/.test(getComputedStyle(pai).overflowY) && pai.scrollHeight > pai.clientHeight)) pai = pai.parentElement;
    const limite = pai ? pai.getBoundingClientRect().top : 0;
    if (el.getBoundingClientRect().top < limite) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pagina]);
  return ref;
}

/**
 * A paginação volta para a 1ª página quando a lista muda de tamanho. Aqui isso só deve acontecer quando a busca muda;
 * abrir um ramo da árvore ou mover uma categoria de conta não pode jogar a pessoa de volta para o começo.
 * Chame logo depois de usePaginacao (o efeito precisa rodar depois do dele).
 */
export function useManterPagina(pag, busca) {
  const total = useRef(pag.total);
  const filtro = useRef(busca);
  useEffect(() => {
    const mudou = total.current !== pag.total && filtro.current === busca;
    total.current = pag.total;
    filtro.current = busca;
    if (mudou) pag.setPagina(pag.pagina);
  }, [pag.total, busca]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** O foco está num campo de texto? (atalhos de teclado da tela devem ignorar) */
export const digitando = (e) => {
  const t = e.target;
  return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};

// o período escolhido vale para todas as abas da contabilidade (enquanto a página não recarrega)
let memo = null;
export function usePeriodoContabil() {
  const [p, setP] = useState(memo || { inicio: `${hojeISO().slice(0, 4)}-01-01`, fim: hojeISO() });
  return [p, (v) => { memo = v; setP(v); }];
}

/**
 * Seletor de período: régua dos 12 meses do ano (clique num mês, ou arraste de março a junho para o trimestre;
 * Shift+clique estende), setas de ano e datas livres num popover.
 */
export function PeriodoContabil({ valor, onChange }) {
  const hoje = hojeISO();
  const anoAtual = Number(hoje.slice(0, 4));
  const ano = Number(valor.fim.slice(0, 4));
  const ultimoMes = ano < anoAtual ? 11 : ano > anoAtual ? -1 : Number(hoje.slice(5, 7)) - 1; // índice do último mês que já começou
  const doAno = (a) => ({ inicio: `${a}-01-01`, fim: a === anoAtual ? hoje : `${a}-12-31` });
  const [arrasto, setArrasto] = useState(null);
  const [datasAbertas, setDatasAbertas] = useState(false);
  const regua = useRef(null);

  // meses do período atual dentro do ano mostrado
  const i0 = Number(valor.inicio.slice(0, 4)) < ano ? 0 : Number(valor.inicio.slice(5, 7)) - 1;
  const i1 = Number(valor.fim.slice(5, 7)) - 1;
  const exato = Number(valor.inicio.slice(0, 4)) === ano && valor.inicio.slice(8) === "01" && (ehFimDoMes(valor.fim) || valor.fim === hoje);
  const [lo, hi] = arrasto ? [Math.min(arrasto.a, arrasto.b), Math.max(arrasto.a, arrasto.b)] : [i0, i1];
  const cheio = arrasto || exato;

  const escolher = (a, b) => {
    const [x, y] = [Math.min(a, b), Math.max(a, b)];
    const fim = fimDoMes(ano, y + 1);
    onChange({ inicio: `${ano}-${dois(x + 1)}-01`, fim: fim > hoje ? hoje : fim });
  };
  const indice = (e) => {
    const r = regua.current.getBoundingClientRect();
    return Math.max(0, Math.min(ultimoMes, Math.floor(((e.clientX - r.left) / r.width) * 12)));
  };
  const baixar = (e) => {
    if (e.button !== 0 || ultimoMes < 0) return;
    e.preventDefault();
    const i = indice(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setArrasto({ a: e.shiftKey ? i0 : i, b: i });
  };
  const mover = (e) => { if (arrasto) { const i = indice(e); if (i !== arrasto.b) setArrasto({ ...arrasto, b: i }); } };
  const soltar = () => { if (arrasto) { escolher(arrasto.a, arrasto.b); setArrasto(null); } };

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="periodo-contabil">
      <div className="flex items-center gap-1 rounded-xl border bg-card p-1">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onChange(doAno(ano - 1))} aria-label="Ano anterior" data-testid="periodo-ano-anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <button type="button" onClick={() => onChange(doAno(ano))} title="Ano inteiro" data-testid="periodo-ano"
          className="w-14 rounded-md py-1 text-center text-sm font-semibold tnum hover:bg-neutro-100">{ano}</button>
        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={ano >= anoAtual} onClick={() => onChange(doAno(ano + 1))} aria-label="Próximo ano" data-testid="periodo-ano-proximo"><ChevronRight className="h-4 w-4" /></Button>
      </div>

      <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1 sm:min-w-[20rem] sm:max-w-2xl rounded-xl border bg-card p-1">
        <div ref={regua} role="group" aria-label={`Meses de ${ano}: clique num mês ou arraste para escolher vários`}
          className="relative grid grid-cols-12 select-none touch-none cursor-pointer" data-testid="regua-meses"
          onPointerDown={baixar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => setArrasto(null)}>
          {lo <= hi && hi >= 0 && (
            <span aria-hidden className={`absolute inset-y-0 rounded-lg transition-all duration-300
              ${cheio ? "bg-brand-600 shadow-sm shadow-brand-600/30" : "border border-dashed border-brand-400 bg-brand-50"}`}
              style={{ left: `calc(${lo} * 100% / 12)`, width: `calc(${hi - lo + 1} * 100% / 12)`, transitionTimingFunction: MOLA }} />
          )}
          {MESES.map((m, i) => {
            const dentro = i >= lo && i <= hi;
            const futuro = i > ultimoMes;
            return (
              <button key={m} type="button" tabIndex={futuro ? -1 : 0} disabled={futuro} aria-pressed={dentro}
                onClick={(e) => { if (e.detail === 0) escolher(i, i); }} data-testid={`regua-mes-${i + 1}`}
                className={`relative z-10 h-8 rounded-lg text-[11px] sm:text-xs font-semibold capitalize transition-colors duration-300
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
                  ${futuro ? "text-neutro-300 cursor-not-allowed" : dentro ? (cheio ? "text-white" : "text-brand-900") : "text-neutro-500 hover:text-neutro-900"}`}>
                {m}
              </button>
            );
          })}
        </div>
      </div>

      <Popover open={datasAbertas} onOpenChange={setDatasAbertas}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-10 max-w-full gap-2 rounded-xl" data-testid="periodo-datas" title="Escolher datas livres">
            <CalendarRange className="h-4 w-4 text-brand-700" /><span className="truncate text-sm">{rotuloPeriodo(valor)}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] space-y-3" data-testid="periodo-datas-popover">
          <p className="text-sm font-semibold text-neutro-900">Datas livres</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><span className="text-xs text-neutro-500">De</span><DateField value={valor.inicio} onChange={(v) => v && onChange({ ...valor, inicio: v })} clearable={false} testid="periodo-inicio" /></div>
            <div className="space-y-1"><span className="text-xs text-neutro-500">Até</span><DateField value={valor.fim} onChange={(v) => v && onChange({ ...valor, fim: v })} clearable={false} testid="periodo-fim" /></div>
          </div>
          <div className="flex flex-wrap gap-1.5 border-t pt-3">
            {[
              ["Este mês", { inicio: `${hoje.slice(0, 7)}-01`, fim: hoje }],
              ["Mês passado", (() => { const i = somaMeses(`${hoje.slice(0, 7)}-01`, -1); return { inicio: i, fim: fimDoMes(Number(i.slice(0, 4)), Number(i.slice(5, 7))) }; })()],
              ["Últimos 12 meses", { inicio: somaMeses(`${hoje.slice(0, 7)}-01`, -11), fim: hoje }],
              ["Ano atual", doAno(anoAtual)],
            ].map(([t, v]) => (
              <button key={t} type="button" onClick={() => { onChange(v); setDatasAbertas(false); }}
                className="rounded-full border px-2.5 py-1 text-xs text-neutro-700 hover:border-brand-300 hover:bg-brand-50">{t}</button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

export const BotaoExcel = ({ p }) => (
  <Button asChild variant="outline" title="DRE, balancete e apuração do Simples em Excel">
    <a href={`/api/contabil/exportar.xlsx?inicio=${p.inicio}&fim=${p.fim}`}><FileSpreadsheet className="h-4 w-4 text-brand-700" />Exportar (Excel)</a>
  </Button>
);
