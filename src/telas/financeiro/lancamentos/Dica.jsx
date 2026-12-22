import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Informativo que aparece ao passar o mouse (ou focar com o teclado) sobre um item da lista de lançamentos.
 * Fica num portal com posição fixa, então não é cortado pelas linhas nem pelo cabeçalho fixo.
 * texto: string ou JSX. lado: "cima" (padrão) ou "baixo". bloco: usa <div> em vez de <span>.
 */
export function Dica({ texto, lado = "cima", bloco = false, className = "", children }) {
  const ref = useRef(null);
  const caixa = useRef(null);
  const [aberta, setAberta] = useState(false);
  const [pos, setPos] = useState(null);
  const id = useId();
  const espera = useRef(null);

  const abrir = useCallback(() => {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => setAberta(true), 250);
  }, []);
  const fechar = useCallback(() => {
    clearTimeout(espera.current);
    setAberta(false);
    setPos(null);
  }, []);
  useEffect(() => () => clearTimeout(espera.current), []);
  useEffect(() => {
    if (!aberta) return undefined;
    window.addEventListener("scroll", fechar, true);
    return () => window.removeEventListener("scroll", fechar, true);
  }, [aberta, fechar]);

  useLayoutEffect(() => {
    if (!aberta || !ref.current || !caixa.current) return;
    const a = ref.current.getBoundingClientRect();
    const c = caixa.current.getBoundingClientRect();
    const m = 8;
    let left = a.left + a.width / 2 - c.width / 2;
    left = Math.max(m, Math.min(left, window.innerWidth - c.width - m));
    let top = lado === "baixo" ? a.bottom + 6 : a.top - c.height - 6;
    if (top < m) top = a.bottom + 6;
    if (top + c.height > window.innerHeight - m) top = Math.max(m, a.top - c.height - 6);
    setPos({ left, top });
  }, [aberta, lado]);

  if (!texto) return children;
  const Tag = bloco ? "div" : "span";
  return (
    <Tag ref={ref} className={className} onMouseEnter={abrir} onMouseLeave={fechar} onFocus={abrir} onBlur={fechar}
      aria-describedby={aberta ? id : undefined}>
      {children}
      {aberta && typeof document !== "undefined" && createPortal(
        <div ref={caixa} id={id} role="tooltip"
          className="pointer-events-none fixed z-[100] max-w-[300px] rounded-lg bg-neutro-900 px-3 py-2 text-left text-[12px] font-normal normal-case leading-snug tracking-normal text-white shadow-lg animate-in fade-in zoom-in-95 duration-150"
          style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: -9999 }}>
          {texto}
        </div>,
        document.body,
      )}
    </Tag>
  );
}
