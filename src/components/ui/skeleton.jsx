"use client";
import { cn } from "@/lib/utils";

/** Bloco cinza com brilho passando, no lugar do conteúdo que ainda está carregando. */
export function Skeleton({ className, ...props }) {
  return (
    <div aria-hidden className={cn("relative overflow-hidden rounded-md bg-neutro-100", className)} {...props}>
      <span className="absolute inset-0 -translate-x-full animate-brilho bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </div>
  );
}

/** Esqueleto de KPIs (cartões de número). */
export function SkeletonKpis({ n = 4 }) {
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-4 space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Esqueleto de tabela/lista. */
export function SkeletonLinhas({ n = 6, colunas = 4 }) {
  return (
    <div className="rounded-2xl border bg-card divide-y">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: colunas }, (_, j) => (
            <Skeleton key={j} className={`h-3.5 ${j === 0 ? "w-24" : j === 1 ? "flex-1" : "w-20"}`} style={{ opacity: 1 - i * 0.1 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Esqueleto de grade de cartões. */
export function SkeletonCartoes({ n = 6 }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-4 space-y-3">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-16 w-full" />
        </div>
      ))}
    </div>
  );
}
