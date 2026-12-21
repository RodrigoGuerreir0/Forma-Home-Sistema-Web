import { CheckCircle2, AlertTriangle } from "lucide-react";
import { brl, dataBR } from "@/lib/format";

// tipo de cada linha do extrato na prévia
export const TIPOS_LINHA = {
  carregando: { cor: "bg-neutro-200 animate-pulse", rotulo: "Conferindo" },
  repetido: { cor: "bg-neutro-300", rotulo: "Já importado" },
  categorizado: { cor: "bg-green-500", rotulo: "Novo, já com categoria" },
  manual: { cor: "bg-violet-400", rotulo: "Junta com lançamento manual" },
  novo: { cor: "bg-brand-500", rotulo: "Novo, sem categoria" },
};

export function tipoLinha(st, atrib, semMescla, i) {
  if (!st) return "carregando";
  if (st.duplicada) return "repetido";
  if (atrib[i] && !semMescla.has(i)) return "manual";
  if (st.categoria_id) return "categorizado";
  return "novo";
}

/** Raio-x do arquivo: um quadrado por linha (novo, repetido, categorizado, junta com manual). */
export function RaioX({ linhas, tipos }) {
  const cont = tipos.reduce((m, t) => ({ ...m, [t]: (m[t] || 0) + 1 }), {});
  const grande = linhas.length > 400;
  return (
    <div data-testid="extrato-raio-x">
      <div className={`flex flex-wrap ${grande ? "gap-[2px]" : "gap-1"}`} role="img" aria-label="Raio-x do arquivo">
        {linhas.map((l, i) => (
          <span key={i} title={`${dataBR(l.data)} · ${l.descricao} · ${brl(l.valor)} · ${TIPOS_LINHA[tipos[i]].rotulo}`} data-tipo={tipos[i]}
            className={`${grande ? "h-2 w-2 rounded-[2px]" : "h-3.5 w-3.5 rounded-[4px]"} transition-colors duration-500 ${TIPOS_LINHA[tipos[i]].cor} ${i < 80 ? "animate-in zoom-in-50 fade-in fill-mode-both duration-300" : ""}`}
            style={i < 80 ? { animationDelay: `${i * 8}ms`, transitionDelay: `${Math.min(i, 120) * 4}ms` } : undefined} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutro-600">
        {Object.entries(TIPOS_LINHA).filter(([k]) => cont[k]).map(([k, t]) => (
          <span key={k} className="inline-flex items-center gap-1.5" data-testid={`extrato-raio-x-${k}`}>
            <span className={`h-2.5 w-2.5 rounded-sm ${t.cor}`} />{t.rotulo} <b className="tnum">{cont[k]}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Conferência de saldo: o saldo do sistema depois de importar bate com o saldo que o banco informou no OFX? */
export function ConferenciaSaldo({ saldoBanco, saldoEm, saldoDepois }) {
  const dif = Math.round((saldoBanco - saldoDepois) * 100) / 100;
  const bate = Math.abs(dif) < 0.01;
  return bate ? (
    <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 animate-in fade-in zoom-in-95 duration-500" data-testid="extrato-saldo-bate">
      <CheckCircle2 className="h-5 w-5 shrink-0 animate-in spin-in-12 zoom-in-50 duration-500" />
      <span>Saldo bate ✓ <b className="tnum">{brl(saldoBanco)}</b>{saldoEm ? ` em ${saldoEm}` : ""}: depois de importar, o sistema fica igual ao banco.</span>
    </div>
  ) : (
    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 animate-in fade-in duration-500" data-testid="extrato-saldo-diferente">
      <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
      <span>
        O banco informa <b className="tnum">{brl(saldoBanco)}</b>{saldoEm ? ` em ${saldoEm}` : ""}; depois de importar, o sistema fica com <b className="tnum">{brl(saldoDepois)}</b> (diferença de <b className="tnum">{brl(dif)}</b>).
        {" "}Pode faltar um extrato anterior, um lançamento manual a mais ou o saldo inicial da conta.
      </span>
    </div>
  );
}
