"use client";
import { useEffect, useRef, useState } from "react";
import { useMenosMovimento } from "@/lib/movimento";

/**
 * Número que conta do valor anterior até o novo (350 ms, desacelerando no fim).
 * `formato` recebe o número e devolve o texto (ex.: brl). Com "reduzir movimento", troca na hora.
 */
export function Contador({ valor, formato = (n) => Math.round(n).toLocaleString("pt-BR"), duracao = 350, className = "" }) {
  const alvo = Number(valor) || 0;
  const [v, setV] = useState(alvo);
  const atual = useRef(alvo);
  const menos = useMenosMovimento();
  useEffect(() => {
    const ini = atual.current;
    if (ini === alvo) return;
    if (menos) { atual.current = alvo; setV(alvo); return; }
    const t0 = performance.now();
    let raf;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / duracao);
      const n = ini + (alvo - ini) * (1 - Math.pow(1 - p, 3));
      atual.current = p < 1 ? n : alvo;
      setV(atual.current);
      if (p < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [alvo, duracao, menos]);
  return <span className={`tnum ${className}`}>{formato(v)}</span>;
}
