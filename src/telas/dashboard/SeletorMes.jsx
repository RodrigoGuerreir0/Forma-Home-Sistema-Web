"use client";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PillSelect } from "@/components/PillSelect";
import { nomeMes } from "@/components/graficos";
import { somaMes } from "./comum";

/**
 * Seletor de mês honesto: pílula com 6 meses + setas para ir mais para trás.
 * A janela mostra os últimos 6 meses; se o mês escolhido for mais antigo, ela anda junto.
 */
export function SeletorMes({ mes, corrente, onChange, carregando }) {
  const limite = somaMes(corrente, -5);
  const inicio = mes < limite ? mes : limite;
  const opcoes = Array.from({ length: 6 }, (_, k) => somaMes(inicio, k)).filter((c) => c <= corrente).map((c) => ({ valor: c, label: nomeMes(c) }));
  return (
    <div className="flex flex-col gap-1 w-full sm:w-auto">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => onChange(somaMes(mes, -1))} aria-label="Mês anterior" data-testid="mes-anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <PillSelect opcoes={opcoes} valor={mes} onChange={onChange} rotulo="Mês dos quadros marcados" testid="seletor-mes" tamanho="sm" className="flex-1 sm:w-[23rem]" />
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={mes >= corrente} onClick={() => onChange(somaMes(mes, 1))} aria-label="Próximo mês" data-testid="mes-proximo">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <p className="text-[11px] text-neutro-500 text-center sm:text-right flex items-center justify-center sm:justify-end gap-1">
        {carregando && <Loader2 className="h-3 w-3 animate-spin" />}
        {carregando ? "Carregando o mês…" : "Muda só os quadros com o selo do mês"}
      </p>
    </div>
  );
}
