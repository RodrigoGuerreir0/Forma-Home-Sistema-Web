"use client";
import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Eye } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useSessao } from "@/lib/sessao";
import { AREAS, abasVisiveis, podeEditar } from "@/lib/permissoes";
import { MOLA } from "@/lib/movimento";

/**
 * Cabeçalho de uma área com as abas que o usuário pode abrir. A pílula desliza até a aba ativa
 * e a aba que a pessoa só pode ver ganha um olhinho. Substitui as barras de abas copiadas em cada área.
 *
 *   <AbasArea area="financeiro" titulo="Financeiro" subtitulo="..." testid={(chave) => `fin-aba-${...}`}>{children}</AbasArea>
 */
export function AbasArea({ area, titulo, subtitulo, testid, acoes, children }) {
  const pathname = usePathname();
  const { usuario } = useSessao();
  const abas = abasVisiveis(usuario, area);
  const nav = useRef(null);
  const [pilula, setPilula] = useState(null);
  const ativa = abas.find((a) => a.caminho === pathname) || abas.find((a) => a.caminho !== "/" && pathname.startsWith(`${a.caminho}/`));

  useLayoutEffect(() => {
    const el = nav.current?.querySelector('[aria-current="page"]');
    if (!el) { setPilula(null); return; }
    const medir = () => setPilula({ x: el.offsetLeft, w: el.offsetWidth });
    medir();
    el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    const ro = new ResizeObserver(medir);
    ro.observe(nav.current);
    return () => ro.disconnect();
  }, [pathname, abas.length]);

  const nomeArea = AREAS.find((a) => a.id === area)?.label || titulo;
  // título da aba do navegador: "Lançamentos · Financeiro · Forma Home"
  useLayoutEffect(() => {
    document.title = ativa && abas.length > 1 ? `${ativa.label} · ${nomeArea} · Forma Home` : `${titulo} · Forma Home`;
  }, [ativa?.label, nomeArea, titulo, abas.length]);

  return (
    <div>
      <PageHeader title={titulo} subtitle={subtitulo}>{acoes}</PageHeader>
      {abas.length > 1 && (
        <nav ref={nav} aria-label={`Abas de ${nomeArea}`}
          className="relative mb-6 flex gap-1 overflow-x-auto overflow-y-hidden rounded-2xl border bg-card p-1 shadow-sm [scrollbar-width:none]">
          {pilula && (
            <span aria-hidden className="absolute top-1 bottom-1 left-0 rounded-xl bg-lateral shadow-md transition-all duration-500"
              style={{ width: pilula.w, transform: `translateX(${pilula.x}px)`, transitionTimingFunction: MOLA }} />
          )}
          {abas.map((a) => {
            const atual = a === ativa;
            const soVe = !podeEditar(usuario, a.caminho);
            return (
              <Link key={a.chave} href={a.caminho} aria-current={atual ? "page" : undefined} data-testid={testid?.(a)}
                title={soVe ? `${a.label} (somente visualização)` : undefined}
                className={`relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 xl:px-4 py-2 text-sm font-semibold transition-colors duration-300
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400
                  ${atual ? "text-white" : "text-neutro-500 hover:bg-neutro-100 hover:text-neutro-900"}`}>
                {a.label}
                {soVe && <Eye className={`h-3.5 w-3.5 ${atual ? "text-white/70" : "text-neutro-400"}`} aria-label="somente visualização" />}
              </Link>
            );
          })}
        </nav>
      )}
      <div key={ativa?.chave || pathname} className="animate-in fade-in slide-in-from-bottom-1 duration-300">{children}</div>
    </div>
  );
}
