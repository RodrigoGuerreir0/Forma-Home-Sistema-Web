"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

// perfil do vaso, da base para o topo (largura de cada camada)
const PERFIL = [88, 104, 116, 122, 122, 116, 104, 92, 84];
const PASSO = 120; // ms entre camadas
const FALHA = 6; // a partir desta camada a impressão "deslocou"

/** Vaso com falha de impressão: as camadas sobem e, no fim, o topo escorrega para o lado. */
function VasoComFalha() {
  const base = 196;
  const [escorregou, setEscorregou] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEscorregou(true), PERFIL.length * PASSO + 250);
    return () => clearTimeout(t);
  }, []);
  return (
    <svg viewBox="0 0 240 230" className="h-40 w-auto sm:h-48" fill="none" aria-hidden="true" data-testid="nao-encontrado-vaso">
      {/* mesa da impressora */}
      <line x1="30" y1="214" x2="210" y2="214" className="stroke-neutro-300" strokeWidth="2" strokeLinecap="round" />
      {PERFIL.map((w, k) => {
        const falhou = k >= FALHA;
        return (
          <rect key={k} x={120 - w / 2} y={base - k * 18} width={w} height="14" rx="7"
            className={`${falhou ? "fill-argila-100 stroke-argila-400" : "fill-brand-50 stroke-brand-300"} animate-in fade-in slide-in-from-top-2 fill-mode-both duration-300`}
            strokeWidth="1.5"
            style={{
              animationDelay: `${k * PASSO}ms`,
              // as camadas que falharam escorregam para o lado depois de impressas
              ...(falhou ? { translate: escorregou ? "16px 0" : "0 0", transition: "translate 450ms cubic-bezier(.3,1.4,.5,1)" } : null),
            }} />
        );
      })}
      {/* fio solto: o famoso "espaguete" */}
      <path d="M150 40 C 170 20, 196 34, 182 52 S 150 62, 168 76 S 204 70, 196 92"
        className="stroke-argila-400 animate-in fade-in fill-mode-both duration-700" strokeWidth="1.5" strokeLinecap="round"
        style={{ animationDelay: `${PERFIL.length * PASSO + 200}ms` }} />
    </svg>
  );
}

export default function NaoEncontrado() {
  const caminho = usePathname();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-12 text-center sm:py-16" data-testid="nao-encontrado">
      <VasoComFalha />
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-argila-600 animate-in fade-in duration-500">Erro 404</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-neutro-900 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: "100ms" }}>
        Essa página saiu com falha de impressão
      </h1>
      <p className="mt-2 text-sm text-neutro-500 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: "180ms" }}>
        Não encontramos{" "}
        {caminho ? <code className="break-all rounded bg-neutro-100 px-1.5 py-0.5 text-[13px] text-neutro-700">{caminho}</code> : "este endereço"}.
        {" "}O link pode estar errado ou a página mudou de lugar.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500" style={{ animationDelay: "260ms" }}>
        <Button variant="outline" type="button" onClick={() => window.history.back()} data-testid="nao-encontrado-voltar">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Button>
        <Button asChild data-testid="nao-encontrado-dashboard">
          <Link href="/"><LayoutDashboard className="h-4 w-4" /> Ir para o Dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
