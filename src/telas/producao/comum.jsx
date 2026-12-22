import { useEffect, useRef, useState } from "react";
import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectBusca } from "@/components/ui/select-busca";
import { MOLA_SUAVE } from "@/lib/movimento";
import { usePaginacao } from "@/components/Paginacao";

/**
 * usePaginacao que não volta para a 1ª página quando a lista muda de tamanho (a atualização automática a cada minuto traz itens
 * novos; lançar/ignorar tira itens): fica na página em que a pessoa estava (ou na última que ainda existir).
 * Quando `reiniciar` muda (ex.: outro período escolhido), volta para a 1ª.
 */
export function usePaginacaoFixa(itens, opcoes, reiniciar) {
  const pag = usePaginacao(itens, opcoes);
  const atual = useRef(pag.pagina);
  atual.current = pag.pagina;
  const { setPagina, total } = pag;
  useEffect(() => { setPagina(atual.current); }, [total]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPagina(1); }, [reiniciar]); // eslint-disable-line react-hooks/exhaustive-deps
  return pag;
}

/** Ao trocar de página numa lista paginada, rola suavemente até o topo dela se ele saiu da tela. Devolve o ref para pôr na lista. */
export function useTopoAoPaginar(pagina) {
  const ref = useRef(null);
  const antes = useRef(pagina);
  useEffect(() => {
    if (antes.current === pagina) return;
    antes.current = pagina;
    const el = ref.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pagina]);
  return ref;
}

export const num = (v) => new Intl.NumberFormat("pt-BR").format(Number(v) || 0);
export const novaLinha = () => ({ k: Math.random().toString(36).slice(2), modelo_id: "", cor_id: "", quantidade: "" });

export const Campo = ({ label, children, className = "" }) => (
  <div className={`space-y-1.5 ${className}`}><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

export const Bolinha = ({ hex, className = "h-3 w-3" }) => (
  <span className={`inline-block rounded-full border border-neutro-300 shrink-0 ${className}`} style={{ background: hex || "transparent" }} />
);

/** "#abc123" a partir do que vier da impressora ("ABC123FF", "abc123", "#abc123"). */
export const hexDe = (h) => {
  const s = String(h || "").replace("#", "").slice(0, 6);
  return /^[0-9a-f]{6}$/i.test(s) ? `#${s}` : "";
};

const rgb = (hex) => {
  const s = hexDe(hex).slice(1);
  return s ? [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) : null;
};

/** Cor cadastrada (ativa) mais parecida com um hex de filamento. limite: distância RGB máxima aceita. */
export function corMaisProxima(hex, cores, limite = 90) {
  const alvo = rgb(hex);
  if (!alvo) return null;
  let melhor = null;
  let dist = Infinity;
  for (const c of cores || []) {
    const v = c.ativo && rgb(c.hex);
    if (!v) continue;
    const d = Math.hypot(v[0] - alvo[0], v[1] - alvo[1], v[2] - alvo[2]);
    if (d < dist) { dist = d; melhor = c; }
  }
  return melhor && dist <= limite ? melhor.id : null;
}

/** Estado que fica guardado no navegador (lembra a escolha entre visitas). */
export function useLocal(chave, inicial) {
  const [v, setV] = useState(() => {
    try { const s = window.localStorage.getItem(chave); return s == null ? (typeof inicial === "function" ? inicial() : inicial) : JSON.parse(s); }
    catch { return typeof inicial === "function" ? inicial() : inicial; }
  });
  const salvar = (novo) => setV((atual) => {
    const x = typeof novo === "function" ? novo(atual) : novo;
    try { window.localStorage.setItem(chave, JSON.stringify(x)); } catch { /* navegador sem armazenamento: segue sem lembrar */ }
    return x;
  });
  return [v, salvar];
}

/** Parâmetros ?modelo=ID&cor=ID (vindos do clique numa célula do estoque). */
export function lerParametros() {
  try {
    const p = new URLSearchParams(window.location.search);
    return { modelo: p.get("modelo") || "", cor: p.get("cor") || "" };
  } catch { return { modelo: "", cor: "" }; }
}

/** Soma `delta` na linha modelo+cor (cria se não existe, some se chega a zero). Linhas vazias são descartadas. */
export function somarNaLinha(linhas, modelo_id, cor_id, delta) {
  const achada = linhas.find((l) => l.modelo_id === modelo_id && l.cor_id === cor_id);
  let ls;
  if (achada) {
    const q = Math.max(0, (Number(achada.quantidade) || 0) + delta);
    ls = q > 0 ? linhas.map((l) => (l === achada ? { ...l, quantidade: String(q) } : l)) : linhas.filter((l) => l !== achada);
  } else if (delta > 0) {
    ls = [...linhas.filter((l) => l.modelo_id || l.cor_id || l.quantidade), { ...novaLinha(), modelo_id, cor_id, quantidade: String(delta) }];
  } else ls = linhas;
  return ls.length ? ls : [novaLinha()];
}

/** Barra de saldo de uma combinação: esvazia conforme a quantidade pedida e treme se passar do disponível. */
export function BarraSaldo({ saldo, pedido, testid, className = "" }) {
  const passou = pedido > saldo;
  const resta = Math.max(0, saldo - pedido);
  const pct = passou ? 100 : saldo > 0 ? (resta / saldo) * 100 : 0;
  const [tremidas, setTremidas] = useState(0);
  const antes = useRef(pedido);
  useEffect(() => {
    if (passou && pedido > antes.current) setTremidas((t) => t + 1);
    antes.current = pedido;
  }, [pedido, passou]);
  const cor = passou ? "bg-red-500" : saldo > 0 && resta / saldo < 0.2 ? "bg-amber-500" : "bg-green-500";
  return (
    <div key={tremidas} className={`${tremidas ? "animate-tremer" : ""} ${className}`} data-testid={testid} data-passou={passou ? "sim" : "nao"}>
      <div className="h-1.5 rounded-full bg-neutro-100 overflow-hidden">
        <div className={`h-full rounded-full transition-[width] duration-500 ${cor}`} style={{ width: `${pct}%`, transitionTimingFunction: MOLA_SUAVE }} />
      </div>
      <p className={`text-xs mt-1 tnum ${passou ? "text-red-600 font-medium" : "text-neutro-500"}`}>
        Em estoque: {num(saldo)}{passou ? " — quantidade maior que o saldo" : pedido > 0 ? ` · sobram ${num(resta)}` : ""}
      </p>
    </div>
  );
}

/** Linhas de modelo + cor + quantidade (várias de uma vez). saldo: Map "modelo|cor" -> qtd (opcional, para a baixa). */
export function ItensEditor({ linhas, setLinhas, cad, saldo }) {
  const modelos = (cad?.modelos || []).filter((m) => m.ativo).map((m) => [m.id, m.nome]);
  const cores = (cad?.cores || []).filter((c) => c.ativo).map((c) => [c.id, c.nome]);
  const muda = (k, campo, v) => setLinhas((ls) => ls.map((l) => (l.k === k ? { ...l, [campo]: v } : l)));
  return (
    <div className="space-y-2">
      <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_40px] gap-2 text-xs text-neutro-500 px-0.5">
        <span>Modelo</span><span>Cor</span><span>Quantidade</span><span />
      </div>
      {linhas.map((l, i) => {
        const s = saldo && l.modelo_id && l.cor_id ? saldo.get(`${l.modelo_id}|${l.cor_id}`) || 0 : null;
        const passou = s != null && Number(l.quantidade) > s;
        return (
          <div key={l.k} className="animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="grid grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_40px] gap-2 items-center">
              <SelectBusca value={l.modelo_id} onChange={(v) => muda(l.k, "modelo_id", v)} opcoes={modelos} placeholder="Modelo" testid={`linha-${i}-modelo`} />
              <SelectBusca value={l.cor_id} onChange={(v) => muda(l.k, "cor_id", v)} opcoes={cores} placeholder="Cor" testid={`linha-${i}-cor`} />
              <Input value={l.quantidade} onChange={(e) => muda(l.k, "quantidade", e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0"
                className={`tnum ${passou ? "border-red-400" : ""}`} data-testid={`linha-${i}-qtd`} />
              <Button variant="ghost" size="icon" className="text-neutro-400 hover:text-red-600" disabled={linhas.length === 1}
                onClick={() => setLinhas((ls) => ls.filter((x) => x.k !== l.k))} title="Remover linha"><Trash2 className="h-4 w-4" /></Button>
            </div>
            {s != null && <BarraSaldo saldo={s} pedido={Number(l.quantidade) || 0} testid={`linha-${i}-saldo`} className="mt-1.5 sm:max-w-[calc(100%-160px)]" />}
          </div>
        );
      })}
      <Button variant="outline" size="sm" onClick={() => setLinhas((ls) => [...ls, novaLinha()])} data-testid="add-linha"><Plus className="h-4 w-4" />Adicionar linha</Button>
    </div>
  );
}

export const linhasValidas = (linhas) => linhas.filter((l) => l.modelo_id && l.cor_id && Number(l.quantidade) > 0);
