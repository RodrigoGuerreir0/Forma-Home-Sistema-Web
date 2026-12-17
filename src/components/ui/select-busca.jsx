import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, Plus, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

// ignora acentos e maiúsculas: "energia eletrica" encontra "Energia Elétrica"
const simples = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Lista de escolha com barra de pesquisa.
 * opcoes: [[valor, texto], ...]
 * onCriar(nome) (opcional): cadastra um item novo com o texto digitado e devolve o valor dele (ou null).
 */
export function SelectBusca({ value, onChange, opcoes, placeholder = "Selecione", className, testid, title, busca = "Pesquisar...", quebrar = false, onCriar, rotuloCriar = "categoria" }) {
  const [criando, setCriando] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState("");
  const [ativo, setAtivo] = useState(0);
  const lista = useRef(null);
  const atual = opcoes.find(([v]) => v === value);

  const filtradas = useMemo(() => {
    const palavras = simples(termo).split(/\s+/).filter(Boolean);
    if (!palavras.length) return opcoes;
    return opcoes.filter(([, t]) => {
      const s = simples(t);
      return palavras.every((p) => s.includes(p));
    });
  }, [opcoes, termo]);

  useEffect(() => {
    if (!aberto) return;
    setTermo("");
    const i = opcoes.findIndex(([v]) => v === value);
    setAtivo(i >= 0 ? i : 0);
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    lista.current?.querySelector(`[data-indice="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo, aberto]);

  const escolher = (v) => {
    setAberto(false);
    if (v !== value) onChange(v);
  };

  const nomeNovo = termo.trim();
  const podeCriar = !!onCriar && nomeNovo.length > 0 && !opcoes.some(([, t]) => simples(t).trim() === simples(nomeNovo));
  const iCriar = filtradas.length; // o "cadastrar" fica logo depois da última opção
  const criar = async () => {
    if (!podeCriar || criando) return;
    setCriando(true);
    try {
      const v = await onCriar(nomeNovo);
      if (v) { setAberto(false); if (v !== value) onChange(v); }
    } finally {
      setCriando(false);
    }
  };

  const teclas = (e) => {
    const ultimo = podeCriar ? iCriar : filtradas.length - 1;
    if (e.key === "ArrowDown") { e.preventDefault(); setAtivo((i) => Math.min(i + 1, ultimo)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAtivo((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (podeCriar && ativo === iCriar) criar(); else if (filtradas[ativo]) escolher(filtradas[ativo][0]); }
  };

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button type="button" title={title ?? atual?.[1] ?? ""} data-testid={testid}
          className={cn("flex w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring", quebrar ? "min-h-9 h-auto py-1.5" : "h-9 py-2", className)}>
          <span className={cn("text-left", quebrar ? "line-clamp-2 leading-snug" : "truncate", !atual && "text-muted-foreground")}>{atual ? atual[1] : placeholder}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="p-0"
        style={{ width: "max(var(--radix-popover-trigger-width), min(480px, calc(100vw - 24px)))", maxWidth: "calc(100vw - 24px)" }}
        onOpenAutoFocus={(e) => { e.preventDefault(); e.currentTarget.querySelector("input")?.focus(); }}>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input value={termo} onChange={(e) => { setTermo(e.target.value); setAtivo(0); }} onKeyDown={teclas} placeholder={busca}
            className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-slate-400" data-testid={testid ? `${testid}-busca` : undefined} />
        </div>
        <div ref={lista} className="max-h-80 overflow-y-auto p-1" role="listbox">
          {filtradas.length === 0 && <p className="px-3 py-4 text-center text-sm text-slate-500">Nada encontrado.</p>}
          {filtradas.map(([v, t], i) => (
            <div key={v} role="option" aria-selected={v === value} data-indice={i}
              onMouseEnter={() => setAtivo(i)} onClick={() => escolher(v)}
              className={cn("relative flex cursor-pointer select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm leading-snug", i === ativo && "bg-accent text-accent-foreground", v === value && "font-medium")}>
              <span className="break-words" title={t}>{t}</span>
              {v === value && <Check className="absolute right-2 h-4 w-4" />}
            </div>
          ))}
        </div>
        {onCriar && (
          <div className="border-t p-1">
            {podeCriar ? (
              <div role="option" aria-selected={false} data-indice={iCriar} onMouseEnter={() => setAtivo(iCriar)} onClick={criar}
                className={cn("flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-2 text-sm text-emerald-800", ativo === iCriar && "bg-emerald-50")}
                data-testid={testid ? `${testid}-criar` : undefined}>
                {criando ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Plus className="h-4 w-4 shrink-0" />}
                <span className="break-words">Cadastrar {rotuloCriar} <b>"{nomeNovo}"</b></span>
              </div>
            ) : (
              <p className="px-2 py-1.5 text-xs text-slate-500">Não achou? Digite o nome acima para cadastrar {rotuloCriar === "categoria" ? "uma nova categoria" : `um(a) novo(a) ${rotuloCriar}`}.</p>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
