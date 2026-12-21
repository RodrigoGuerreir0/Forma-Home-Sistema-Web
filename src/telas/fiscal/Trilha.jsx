"use client";
import { Check, FileText, FileCode2, PackageCheck, Wrench } from "lucide-react";

// Trilha da nota: Resumo → XML completo → No estoque. Cada ponto: "feito", "agora" (próximo passo) ou "falta".
export function passosNota(d) {
  const cancelada = d.situacao !== "autorizada";
  if (d.tipo !== "nfe") {
    return [
      { chave: "nota", rotulo: "Nota", icone: FileText, estado: "feito" },
      { chave: "xml", rotulo: "XML", icone: FileCode2, estado: "feito" },
      { chave: "servico", rotulo: "Serviço", icone: Wrench, estado: "nada" },
    ];
  }
  return [
    { chave: "resumo", rotulo: "Resumo", icone: FileText, estado: "feito" },
    { chave: "xml", rotulo: "XML completo", icone: FileCode2, estado: d.resumo ? (cancelada ? "falta" : "agora") : "feito" },
    { chave: "estoque", rotulo: "No estoque", icone: PackageCheck, estado: d.importada ? "feito" : !d.resumo && !cancelada ? "agora" : "falta" },
  ];
}

const PONTO = {
  feito: "bg-green-500 border-green-500",
  agora: "bg-white border-amber-500",
  falta: "bg-white border-neutro-300",
  nada: "bg-neutro-100 border-neutro-200",
};
const LINHA = { feito: "bg-green-400", agora: "bg-amber-300", falta: "bg-neutro-200", nada: "bg-neutro-100" };

/** Trilha compacta (3 pontos ligados), para a linha da lista. */
export function Trilha({ d, testid }) {
  const p = passosNota(d);
  const texto = p.map((x) => `${x.rotulo}: ${x.estado === "feito" ? "ok" : x.estado === "agora" ? "próximo passo" : x.estado === "nada" ? "não se aplica" : "falta"}`).join(" · ");
  return (
    <span className="flex items-center shrink-0" title={texto} aria-label={texto} role="img" data-testid={testid}>
      {p.map((x, i) => (
        <span key={x.chave} className="flex items-center">
          {i > 0 && <span className={`h-0.5 w-4 sm:w-5 rounded-full transition-colors duration-500 ${LINHA[x.estado]}`} />}
          <span className={`relative grid place-items-center h-3 w-3 rounded-full border-2 transition-colors duration-500 ${PONTO[x.estado]}`}>
            {x.estado === "agora" && <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60 motion-safe:animate-ping" />}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Trilha grande, com ícones e nomes, para o painel de prévia. */
export function TrilhaGrande({ d }) {
  const p = passosNota(d);
  return (
    <ol className="flex items-start" data-testid="previa-trilha">
      {p.map((x, i) => {
        const Ic = x.estado === "feito" ? Check : x.icone;
        return (
          <li key={x.chave} className="flex flex-1 flex-col items-center text-center relative">
            {i > 0 && <span className={`absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2 transition-colors duration-500 ${LINHA[x.estado]}`} />}
            <span className={`relative z-10 grid place-items-center h-8 w-8 rounded-full border-2 animate-in zoom-in-50 fill-mode-both duration-500
              ${x.estado === "feito" ? "bg-green-500 border-green-500 text-white" : x.estado === "agora" ? "bg-amber-50 border-amber-500 text-amber-700" : "bg-neutro-50 border-neutro-200 text-neutro-400"}`}
              style={{ animationDelay: `${i * 120}ms` }}>
              <Ic className="h-4 w-4" />
            </span>
            <span className={`mt-1 text-[11px] font-medium ${x.estado === "agora" ? "text-amber-800" : x.estado === "feito" ? "text-neutro-800" : "text-neutro-400"}`}>{x.rotulo}</span>
          </li>
        );
      })}
    </ol>
  );
}
