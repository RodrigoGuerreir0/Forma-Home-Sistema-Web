import { CheckCircle2, Scale } from "lucide-react";
import { Contador } from "@/components/Contador";
import { COR } from "@/components/graficos";
import { brl, dataBR } from "@/lib/format";
import { MOLA } from "@/lib/movimento";

const VIDA_PADRAO = { "1.2.3.01": 10, "1.2.3.02": 10, "1.2.3.03": 5 };
const mesesUso = (desde, ate) => Math.max(0, (Number(ate.slice(0, 4)) - Number(desde.slice(0, 4))) * 12 + Number(ate.slice(5, 7)) - Number(desde.slice(5, 7)));

/** Balanço de abertura a partir do balancete do dia de início (o que já está gravado). */
export function balancoBase(balancete) {
  const s = (cod) => balancete?.linhas.find((l) => l.codigo === cod)?.saldo_atual || 0;
  const ativo = s("1");
  const bancos = s("1.1.1"), estoque = s("1.1.3"), imob = s("1.2.3");
  const ajustesGravados = -s("3.2");
  return { bancos, estoque, imob, outros: ativo - bancos - estoque - imob, passivo: -s("2"), pl: -s("3") - ajustesGravados };
}

/** Soma ao balanço o saldo que está sendo digitado (ainda não incluído), do mesmo jeito que o motor contábil lança. */
export function comDigitado(base, nova, valor, inicio) {
  const b = { ...base };
  if (!valor) return b;
  if (nova.tipo === "imobilizado") {
    const vida = Number(String(nova.vida_util_anos || "").replace(",", ".")) || VIDA_PADRAO[nova.conta] || 10;
    const m = Math.min(mesesUso(nova.data_aquisicao || inicio, inicio), vida * 12);
    b.imob += valor - (valor / (vida * 12)) * m;
  } else if (nova.conta.startsWith("1.1.3")) b.estoque += valor;
  else if (nova.conta.startsWith("1")) b.outros += valor;
  else if (nova.conta.startsWith("2")) b.passivo += valor;
  else if (nova.conta.startsWith("3")) b.pl += valor;
  return b;
}

const Segmento = ({ valor, escala, cor, rotulo, listrado }) => (
  <div className="h-full transition-[width] duration-500" title={`${rotulo}: ${brl(valor)}`}
    style={{
      width: `${(Math.max(0, valor) / escala) * 100}%`, transitionTimingFunction: MOLA, background: cor,
      backgroundImage: listrado ? "repeating-linear-gradient(135deg, rgba(255,255,255,.45) 0 6px, transparent 6px 12px)" : undefined,
    }} />
);

/** Ativo × Passivo + PL atualizando enquanto digita; o que não tem origem informada vai para "Ajustes de saldos de abertura". */
export function BalancoAoVivo({ b, inicio, previa }) {
  const ativo = b.bancos + b.estoque + b.imob + b.outros;
  const ajustes = ativo - b.passivo - b.pl;
  const direita = b.passivo + b.pl + Math.max(0, ajustes);
  const escala = Math.max(1, ativo, direita);
  const fecha = Math.abs(ajustes) < 1;
  const AJ = "#D9A23A";
  const lado = (titulo, total, segs, testid) => (
    <div className="space-y-1" data-testid={testid}>
      <div className="flex items-baseline justify-between text-xs"><span className="font-semibold text-neutro-700">{titulo}</span><b className="tnum text-neutro-900"><Contador valor={total} formato={brl} /></b></div>
      <div className="flex h-5 w-full overflow-hidden rounded-lg bg-neutro-100">{segs.map((s) => <Segmento key={s.rotulo} escala={escala} {...s} />)}</div>
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-neutro-500">
        {segs.filter((s) => Math.abs(s.valor) >= 0.005).map((s) => (
          <span key={s.rotulo} className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: s.cor }} />{s.rotulo} <span className="tnum text-neutro-700">{brl(s.valor)}</span></span>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4" data-testid="abertura-balanco">
      <div className="flex items-center gap-2">
        <span className="grid place-items-center h-8 w-8 rounded-xl bg-brand-50 text-brand-700"><Scale className="h-4 w-4" /></span>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-neutro-900">Balanço de abertura</p>
          <p className="text-[11px] text-neutro-500">Em {dataBR(inicio)}, com bancos, saldos e bens já gravados</p>
        </div>
        {previa && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-argila-50 px-2 py-0.5 text-[10.5px] font-medium text-argila-800 animate-in fade-in zoom-in-95 duration-300" data-testid="abertura-balanco-previa">
            <span className="h-1.5 w-1.5 rounded-full bg-argila-500 motion-safe:animate-pulse" />com o valor digitado
          </span>
        )}
      </div>
      {lado("Ativo", ativo, [
        { rotulo: "Bancos", valor: b.bancos, cor: COR.saldo },
        { rotulo: "Estoque", valor: b.estoque, cor: COR.entradas },
        { rotulo: "Imobilizado líquido", valor: b.imob, cor: COR.saidas },
        { rotulo: "Outros", valor: b.outros, cor: "#94979F" },
      ], "abertura-balanco-ativo")}
      {lado("Passivo + PL", b.passivo + b.pl + ajustes, [
        { rotulo: "Passivo", valor: b.passivo, cor: COR.negativo },
        { rotulo: "PL informado", valor: b.pl, cor: "#7C8FE0" },
        { rotulo: "Ajustes de abertura", valor: ajustes, cor: AJ, listrado: true },
      ], "abertura-balanco-passivo")}
      {fecha ? (
        <p className="flex items-center gap-1.5 text-xs font-medium text-green-700"><CheckCircle2 className="h-4 w-4" />Tudo explicado: o ativo bate com passivo + PL informados.</p>
      ) : ajustes > 0 ? (
        <p className="text-xs text-neutro-600" data-testid="abertura-balanco-ajuste"><b className="tnum text-amber-700">{brl(ajustes)}</b> do ativo ainda sem origem informada vão para "Ajustes de saldos de abertura" no PL. Informe o capital social e as dívidas para explicar.</p>
      ) : (
        <p className="text-xs text-red-700" data-testid="abertura-balanco-ajuste">Passivo + PL informados passam o ativo em <b className="tnum">{brl(-ajustes)}</b>; a diferença entra negativa em "Ajustes de saldos de abertura".</p>
      )}
    </div>
  );
}
