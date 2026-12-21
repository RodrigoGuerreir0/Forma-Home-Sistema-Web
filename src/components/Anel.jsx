"use client";

/**
 * Anel de progresso. partes: [{ valor, cor: "stroke-..." }] somadas sobre `total` (desenhadas umas sobre as outras,
 * da primeira à última; passe da maior para a menor). Conteúdo opcional no centro.
 */
export function Anel({ partes, total, tamanho = "h-9 w-9", espessura = 4, fundo = "stroke-neutro-100", children, rotulo }) {
  const r = 18 - espessura / 2 - 1;
  const C = 2 * Math.PI * r;
  const t = total > 0 ? total : 1;
  return (
    <span className={`relative inline-grid place-items-center shrink-0 ${tamanho}`} role={rotulo ? "img" : undefined} aria-label={rotulo}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth={espessura} className={fundo} />
        {partes.map((p, i) => (
          <circle key={i} cx="18" cy="18" r={r} fill="none" strokeWidth={espessura} strokeLinecap="round"
            className={`${p.cor} transition-[stroke-dasharray] duration-700 ease-out`}
            strokeDasharray={p.valor > 0 ? `${Math.min(1, p.valor / t) * C} ${C}` : `0 ${C}`} />
        ))}
      </svg>
      {children != null && <span className="relative">{children}</span>}
    </span>
  );
}
