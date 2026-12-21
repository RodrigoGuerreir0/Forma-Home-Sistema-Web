"use client";
import { useEffect } from "react";
import { Check, ChevronUp, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MOLA_SUAVE } from "@/lib/movimento";

/**
 * Barra flutuante de alterações não salvas (o padrão da tela de Usuários), para qualquer tela que edita em rascunho.
 * - n: quantas alterações; 0 esconde a barra.
 * - itens: lista para o "o que vai mudar": [{ chave, rotulo, de, para, piora?: true pinta de vermelho }].
 * - tremer: mude o número (ex.: contador) para a barra tremer (ex.: tentou sair sem salvar).
 * - ctrlS: salva com Ctrl+S. Avisa o navegador antes de fechar a aba com alterações pendentes.
 */
export function BarraAlteracoes({ n, itens = [], titulo = "O que vai mudar", salvando = false, tremer = 0, onDesfazer, onSalvar, rotuloSalvar = "Salvar", testid = "barra-alteracoes", ctrlS = true }) {
  const visivel = n > 0;
  useEffect(() => {
    if (!visivel) return;
    const fechar = (e) => { e.preventDefault(); e.returnValue = ""; };
    const tecla = (e) => { if (ctrlS && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); onSalvar?.(); } };
    window.addEventListener("beforeunload", fechar);
    window.addEventListener("keydown", tecla);
    return () => { window.removeEventListener("beforeunload", fechar); window.removeEventListener("keydown", tecla); };
  }, [visivel, ctrlS, onSalvar]);
  return (
    <div className={`fixed bottom-5 left-1/2 z-40 w-[min(640px,calc(100%-2rem))] -translate-x-1/2 transition-all duration-500
      ${visivel ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[140%] opacity-0"}`}
      style={{ transitionTimingFunction: MOLA_SUAVE }} data-testid={testid} aria-hidden={!visivel}>
      <div key={tremer} className={`flex items-center gap-3 rounded-2xl bg-lateral px-4 py-3 text-white shadow-2xl shadow-lateral/40 ring-1 ring-white/10 ${tremer ? "animate-tremer" : ""}`}>
        <span key={n} className="grid place-items-center h-8 min-w-8 px-2 rounded-full bg-argila-400 text-sm font-bold animate-in zoom-in-50 duration-300 tnum">{n}</span>
        {itens.length > 0 ? (
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-sm text-white/85 hover:text-white" data-testid={`${testid}-ver`}>
                <span className="truncate">{n === 1 ? "alteração não salva" : "alterações não salvas"}</span>
                <ChevronUp className="h-4 w-4 shrink-0 opacity-60" />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" align="start" className="w-[min(440px,calc(100vw-2rem))] p-0">
              <div className="px-4 py-3 border-b text-sm font-semibold">{titulo}</div>
              <ul className="max-h-72 overflow-y-auto py-1 text-sm">
                {itens.map((it) => (
                  <li key={it.chave} className="flex items-center gap-2 px-4 py-1.5">
                    <span className="flex-1 min-w-0 truncate">{it.rotulo}</span>
                    {it.de != null && <span className="text-neutro-500 whitespace-nowrap">{it.de}</span>}
                    {it.de != null && <span className="text-neutro-400">→</span>}
                    <span className={`whitespace-nowrap font-semibold ${it.piora ? "text-red-600" : "text-green-700"}`}>{it.para}</span>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        ) : (
          <span className="flex-1 min-w-0 truncate text-sm text-white/85">{n === 1 ? "alteração não salva" : "alterações não salvas"}</span>
        )}
        {onDesfazer && (
          <Button type="button" variant="ghost" size="sm" onClick={onDesfazer} className="text-white/80 hover:text-white hover:bg-white/10" data-testid={`${testid}-desfazer`}>
            <Undo2 className="h-4 w-4" />Desfazer
          </Button>
        )}
        <Button type="button" size="sm" onClick={onSalvar} disabled={salvando} className="bg-white text-lateral hover:bg-white/90" data-testid={`${testid}-salvar`}>
          <Check className="h-4 w-4" />{salvando ? "Salvando..." : rotuloSalvar}
        </Button>
      </div>
    </div>
  );
}
