"use client";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/format";
import { entrada } from "@/lib/movimento";
import { fmtCnpj } from "@/telas/fiscal/Certificado";
import { Trilha } from "@/telas/fiscal/Trilha";

const POR_PAGINA = 150;
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "Hoje", "Ontem" ou "seg, 14 dez" (com o ano se não for o atual). */
export function nomeDia(iso) {
  if (!iso) return "Sem data";
  const hoje = new Date();
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1);
  if (iso === isoLocal(hoje)) return "Hoje";
  if (iso === isoLocal(ontem)) return "Ontem";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${SEMANA[dt.getDay()]}, ${d} ${MES[m - 1]}${y !== hoje.getFullYear() ? ` ${y}` : ""}`;
}

export function Situacao({ d }) {
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {d.situacao === "cancelada" ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Cancelada</Badge>
        : d.situacao === "denegada" ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Denegada</Badge> : null}
      {d.tipo === "nfe" && d.resumo && d.situacao === "autorizada" && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" title="A SEFAZ só liberou o resumo. Peça o XML completo.">Só resumo</Badge>}
      {d.importada && <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">No estoque</Badge>}
    </span>
  );
}

export const SeloTipo = ({ d }) => (
  <Badge variant="outline" className={d.tipo === "nfe" ? "bg-brand-50 text-brand-800 border-brand-200" : "bg-argila-50 text-argila-800 border-argila-200"}>{d.tipo === "nfe" ? "NF-e" : "NFS-e"}</Badge>
);

/**
 * Lista das notas agrupada por dia de emissão. Cada linha: tipo e número, emitente, trilha de 3 pontos, valor e a ação principal.
 * novas: Set de ids que acabaram de chegar da SEFAZ (entram em cascata com o selo "nova").
 */
export function ListaNotas({ lista, novas, onAbrir, acoes }) {
  const [limite, setLimite] = useState(POR_PAGINA);
  const dias = useMemo(() => {
    const m = new Map();
    for (const d of lista.slice(0, limite)) {
      const k = d.data_emissao || "";
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(d);
    }
    return [...m.entries()];
  }, [lista, limite]);
  const ordemNova = useMemo(() => {
    const o = new Map();
    lista.forEach((d) => { if (novas.has(d.id)) o.set(d.id, o.size); });
    return o;
  }, [lista, novas]);

  return (
    <div className="space-y-4" data-testid="fiscal-tabela">
      {dias.map(([dia, docs], gi) => {
        const soma = docs.filter((d) => d.situacao === "autorizada").reduce((s, d) => s + d.valor, 0);
        const g = entrada(gi, { passo: 50, limite: 8, de: "bottom-2" });
        return (
          <section key={dia || "sem-data"} className={g.className} style={g.style} data-testid={`fiscal-dia-${dia || "sem-data"}`}>
            <div className="flex items-baseline justify-between px-1 mb-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutro-500">{nomeDia(dia)}</h3>
              <span className="text-xs text-neutro-500 tnum">{docs.length} nota(s) · {brl(soma)}</span>
            </div>
            <ul className="rounded-2xl border bg-card divide-y overflow-hidden">
              {docs.map((d) => {
                const nova = novas.has(d.id);
                const ent = nova ? entrada(ordemNova.get(d.id) || 0, { passo: 90, limite: 30, de: "right-4" }) : { className: "", style: undefined };
                return (
                  <li key={d.id} role="button" tabIndex={0} onClick={() => onAbrir(d)}
                    onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onAbrir(d); } }}
                    className={`group flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2 px-3 sm:px-4 py-3 cursor-pointer transition-colors hover:bg-neutro-50 focus:outline-none focus-visible:bg-brand-50
                      ${d.situacao !== "autorizada" ? "opacity-60" : ""} ${nova ? "bg-argila-50/50" : ""} ${ent.className}`}
                    style={ent.style} data-testid={`fiscal-doc-${d.id}`}>
                    <div className="w-[72px] shrink-0">
                      <SeloTipo d={d} />
                      <div className="text-xs tnum mt-0.5 text-neutro-600">nº {d.numero || "—"}</div>
                    </div>
                    <div className="min-w-0 flex-1 basis-[calc(100%-90px)] sm:basis-auto">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium truncate" title={d.emitente_nome}>{d.emitente_nome || "—"}</span>
                        {nova && <span className="shrink-0 rounded-full bg-argila-400 px-1.5 py-px text-[10px] font-bold uppercase text-white animate-in zoom-in-50 duration-500" data-testid={`fiscal-nova-${d.id}`}>nova</span>}
                      </div>
                      <div className="text-xs text-neutro-500 truncate" title={d.descricao || ""}>{fmtCnpj(d.emitente_cnpj)}{d.descricao ? ` · ${d.descricao}` : ""}</div>
                    </div>
                    <Trilha d={d} testid={`fiscal-trilha-${d.id}`} />
                    <div className="text-right sm:w-[130px] shrink-0 ml-auto sm:ml-0">
                      <div className="text-sm font-semibold tnum">{brl(d.valor)}</div>
                      <Situacao d={d} />
                    </div>
                    <div className="flex items-center justify-end gap-1 w-full sm:w-[190px] shrink-0" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                      {acoes(d)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {lista.length > limite && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={() => setLimite((l) => l + POR_PAGINA)} data-testid="fiscal-mostrar-mais">
            Mostrar mais {Math.min(POR_PAGINA, lista.length - limite)} de {lista.length - limite}
          </Button>
        </div>
      )}
    </div>
  );
}
