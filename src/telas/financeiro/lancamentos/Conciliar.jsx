import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCheck, PartyPopper, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Contador } from "@/components/Contador";
import { MOLA_SUAVE } from "@/lib/movimento";
import { identificado } from "@/telas/financeiro/lancamentos/filtros";

/**
 * Fila do modo Conciliar. Mostra só os pendentes; quem acabou de ser identificado pisca verde e se recolhe
 * (mesmo se a API não devolver mais o lançamento, por causa do filtro de situação).
 * chave: muda quando os filtros mudam (zera a sessão).
 */
export function useFilaConciliar(lista, ativo, chave) {
  const [saindo, setSaindo] = useState({}); // id -> 1 (verde) | 2 (recolhendo)
  const fotos = useRef(new Map()); // último estado visto de cada lançamento
  const pendAntes = useRef(new Set());
  const resolvidosFora = useRef(new Set()); // resolvidos que a API não devolve mais
  const timers = useRef([]);

  useEffect(() => {
    // filtros mudaram ou modo ligado/desligado: começa do zero
    fotos.current = new Map();
    pendAntes.current = new Set();
    resolvidosFora.current = new Set();
    setSaindo({});
  }, [chave, ativo]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!ativo || !lista) return;
    const agora = new Map(lista.map((l) => [l.id, l]));
    const novos = [];
    for (const id of pendAntes.current) {
      const l = agora.get(id);
      if (l && !identificado(l)) continue;
      if (!l) resolvidosFora.current.add(id);
      novos.push(id);
    }
    for (const l of lista) fotos.current.set(l.id, l);
    pendAntes.current = new Set(lista.filter((l) => !identificado(l)).map((l) => l.id));
    if (!novos.length) return;
    setSaindo((s) => ({ ...s, ...Object.fromEntries(novos.map((id) => [id, 1])) }));
    timers.current.push(setTimeout(() => setSaindo((s) => ({ ...s, ...Object.fromEntries(novos.filter((id) => s[id]).map((id) => [id, 2])) })), 450));
    timers.current.push(setTimeout(() => setSaindo((s) => {
      const n = { ...s };
      novos.forEach((id) => delete n[id]);
      return n;
    }), 1000));
  }, [lista, ativo]);

  // lista visível: pendentes + quem está saindo (com a última foto, se sumiu da resposta), na ordem por data
  const visiveis = useMemo(() => {
    if (!ativo || !lista) return lista || [];
    const base = lista.filter((l) => !identificado(l) || saindo[l.id]);
    const presentes = new Set(lista.map((l) => l.id));
    const sumidos = Object.keys(saindo).filter((id) => !presentes.has(id)).map((id) => fotos.current.get(id)).filter(Boolean);
    if (!sumidos.length) return base;
    return [...base, ...sumidos].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  }, [lista, ativo, saindo]);

  const pendentes = (lista || []).filter((l) => !identificado(l)).length;
  const total = (lista || []).length + resolvidosFora.current.size;
  return { visiveis, saindo, pendentes, total, identificados: total - pendentes };
}

/** Barra "37 de 52 identificados" do modo Conciliar. */
export function BarraConciliar({ identificados, total, onSair }) {
  const pct = total ? Math.round((identificados / total) * 100) : 100;
  return (
    <div className="sticky top-14 md:top-0 z-20 mb-3 rounded-2xl border border-brand-200 bg-white/95 backdrop-blur px-4 py-3 shadow-sm animate-in fade-in slide-in-from-top-2 duration-500"
      data-testid="conciliar-barra">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-600 text-white"><CheckCheck className="h-4 w-4" /></span>
        <div className="flex-1 min-w-[180px]">
          <div className="text-sm font-semibold text-neutro-900" data-testid="conciliar-contagem">
            <Contador valor={identificados} /> de <span className="tnum">{total}</span> identificados
          </div>
          <div className="text-xs text-neutro-500">Escolha a categoria ou ligue a nota: a linha resolvida sai da fila. Use ↑/↓ no painel para seguir.</div>
        </div>
        <span className="text-lg font-bold tnum text-brand-700">{pct}%</span>
        <Button variant="ghost" size="sm" onClick={onSair} data-testid="conciliar-sair"><X className="h-4 w-4 mr-1" />Sair</Button>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutro-100" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={identificados}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-green-500 transition-[width] duration-700"
          style={{ width: `${pct}%`, transitionTimingFunction: MOLA_SUAVE }} />
      </div>
    </div>
  );
}

const CORES = ["bg-brand-500", "bg-green-500", "bg-argila-400", "bg-amber-400", "bg-brand-300", "bg-green-300"];

/** Fila zerada: check grande e confetes que se espalham (só CSS, some com "reduzir movimento"). */
export function FilaZerada({ total, onSair }) {
  const [estourou, setEstourou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEstourou(true), 60);
    return () => clearTimeout(t);
  }, []);
  const confetes = Array.from({ length: 18 }, (_, i) => {
    const ang = (i / 18) * Math.PI * 2;
    const r = 70 + (i % 3) * 28;
    return { x: Math.cos(ang) * r, y: Math.sin(ang) * r, cor: CORES[i % CORES.length], atraso: (i % 4) * 40 };
  });
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center animate-in fade-in zoom-in-95 duration-500" data-testid="conciliar-fila-zerada">
      <div className="relative grid place-items-center">
        {confetes.map((c, i) => (
          <span key={i} aria-hidden className={`absolute h-2 w-2 rounded-sm ${c.cor} transition-all duration-1000 ease-out`}
            style={{ transform: estourou ? `translate(${c.x}px, ${c.y}px) rotate(${i * 40}deg) scale(.7)` : "translate(0,0)", opacity: estourou ? 0 : 1, transitionDelay: `${c.atraso}ms` }} />
        ))}
        <span className="relative grid h-20 w-20 place-items-center rounded-full bg-green-500 text-white shadow-xl shadow-green-500/30 animate-in zoom-in-50 spin-in-12 duration-700">
          <PartyPopper className="h-9 w-9" />
        </span>
      </div>
      <div>
        <p className="text-lg font-bold text-neutro-900">Fila zerada!</p>
        <p className="text-sm text-neutro-500">{total ? `Os ${total} lançamento(s) deste filtro estão identificados.` : "Nada pendente neste filtro."}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onSair} data-testid="conciliar-voltar-lista">Voltar para a lista</Button>
    </div>
  );
}
