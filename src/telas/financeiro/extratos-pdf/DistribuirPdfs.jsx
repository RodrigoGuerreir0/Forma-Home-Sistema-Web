import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, FileText, Loader2, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hojeISO } from "@/lib/format";
import { entrada } from "@/lib/movimento";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const LONGOS = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEM = "__sem";
const simples = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const comp = (a, m) => `${a}-${String(m).padStart(2, "0")}`;
const mesAnterior = () => { const [a, m] = hojeISO().split("-").map(Number); return m === 1 ? comp(a - 1, 12) : comp(a, m - 1); };
export const nomeComp = (c) => `${MESES[Number(c.slice(5, 7)) - 1]}/${c.slice(0, 4)}`;

// apelidos de banco que aparecem no nome do arquivo
const APELIDOS = { itau: ["itau", "ita"], "banco do brasil": ["bb", "brasil"], nubank: ["nubank", "nu"], inter: ["inter"], santander: ["santander"], bradesco: ["bradesco"], caixa: ["caixa", "cef"], c6: ["c6"], "mercado pago": ["mercadopago", "mp"], sicoob: ["sicoob"], sicredi: ["sicredi"] };

/** Mês do extrato pelo nome do arquivo (2024-03, 202403, 03-2024, "marco 2024", "mar24"...). */
export function mesDoNome(nome) {
  const s = simples(nome).replace(/\.pdf$/, "");
  let m = s.match(/(20\d{2})[-_. ]?(0[1-9]|1[0-2])(?!\d)/);
  if (m) return comp(m[1], Number(m[2]));
  m = s.match(/(?<!\d)(0[1-9]|1[0-2])[-_. ](20\d{2})/);
  if (m) return comp(m[2], Number(m[1]));
  for (let i = 0; i < 12; i++) {
    const re = new RegExp(`(?:${LONGOS[i]}|${MESES[i]})[-_. ]*(?:de[-_. ]*)?(20\\d{2}|\\d{2})(?!\\d)`);
    m = s.match(re);
    if (m) return comp(m[1].length === 2 ? `20${m[1]}` : m[1], i + 1);
  }
  return null;
}

/** Conta bancária pelo nome do arquivo: a que tiver mais palavras (nome ou banco) no nome do arquivo. */
export function contaDoNome(nome, contas) {
  const s = ` ${simples(nome).replace(/[^a-z0-9]+/g, " ")} `;
  let melhor = null;
  let nota = 0;
  for (const c of contas) {
    const palavras = new Set(simples(`${c.nome} ${c.banco}`).split(/[^a-z0-9]+/).filter((p) => p.length >= 3 || /\d/.test(p)));
    for (const [banco, apelidos] of Object.entries(APELIDOS)) if (simples(c.banco).includes(banco) || simples(c.nome).includes(banco)) apelidos.forEach((a) => palavras.add(a));
    let n = 0;
    for (const p of palavras) if (s.includes(` ${p} `)) n += p.length >= 4 ? 2 : 1;
    if (c.tipo === "aplicacao" && /aplic|invest|cdb/.test(s)) n += 2;
    if (n > nota) { nota = n; melhor = c.id; }
  }
  return melhor;
}

/** Meses que dá para escolher: os últimos 24. */
function ultimosMeses() {
  const [a, m] = hojeISO().split("-").map(Number);
  return Array.from({ length: 24 }, (_, i) => { const d = new Date(Date.UTC(a, m - 1 - i, 1)); return comp(d.getUTCFullYear(), d.getUTCMonth() + 1); });
}

/**
 * Prévia de vários PDFs soltos de uma vez: mês e conta lidos do nome do arquivo (dá para corrigir antes de gravar).
 * Só grava ao confirmar.
 */
export function DistribuirPdfs({ arquivos, contas, enviar, onClose }) {
  const [linhas, setLinhas] = useState(() => arquivos.map((f, i) => {
    const mes = mesDoNome(f.name);
    return { i, f, conta: contaDoNome(f.name, contas) || SEM, mes: mes || mesAnterior(), mesAdivinhado: !mes };
  }));
  const [gravando, setGravando] = useState(false);
  const meses = useMemo(() => {
    const base = ultimosMeses();
    for (const l of linhas) if (!base.includes(l.mes)) base.push(l.mes);
    return base.sort().reverse();
  }, [linhas]);
  const mudar = (i, campo, v) => setLinhas((ls) => ls.map((l) => (l.i === i ? { ...l, [campo]: v, ...(campo === "mes" ? { mesAdivinhado: false } : {}) } : l)));
  const tirar = (i) => setLinhas((ls) => ls.filter((l) => l.i !== i));
  const prontas = linhas.filter((l) => l.conta !== SEM);
  const gravar = async () => {
    setGravando(true);
    const ok = await enviar(prontas.map((l) => ({ arquivo: l.f, contaId: l.conta, competencia: l.mes })));
    setGravando(false);
    if (ok) onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !gravando) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto" data-testid="distribuir-pdfs-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Wand2 className="h-5 w-5 text-brand-600" />Distribuir {linhas.length} PDF(s)</DialogTitle>
          <DialogDescription>O mês e a conta foram lidos do nome de cada arquivo. Confira e corrija antes de gravar.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-xl border">
          {linhas.map((l, k) => {
            const a = entrada(k, { passo: 30 });
            const falta = l.conta === SEM;
            return (
              <li key={l.i} className={`grid gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_200px_130px_32px] sm:items-center ${falta ? "bg-amber-50/50" : ""} ${a.className}`} style={a.style} data-testid={`distribuir-linha-${k}`}>
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-red-500" />
                  <span className="truncate text-sm" title={l.f.name}>{l.f.name}</span>
                </div>
                <Select value={l.conta} onValueChange={(v) => mudar(l.i, "conta", v)}>
                  <SelectTrigger className={`h-9 bg-white ${falta ? "border-amber-400" : ""}`} data-testid={`distribuir-conta-${k}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SEM}>Escolha a conta</SelectItem>
                    {contas.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={l.mes} onValueChange={(v) => mudar(l.i, "mes", v)}>
                  <SelectTrigger className={`h-9 bg-white ${l.mesAdivinhado ? "border-amber-400" : ""}`} title={l.mesAdivinhado ? "Não achei o mês no nome do arquivo: usei o mês passado" : undefined} data-testid={`distribuir-mes-${k}`}><SelectValue /></SelectTrigger>
                  <SelectContent>{meses.map((m) => <SelectItem key={m} value={m}>{nomeComp(m)}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="ghost" size="icon" className="h-8 w-8 justify-self-end text-neutro-400 hover:text-red-600" onClick={() => tirar(l.i)} aria-label="Tirar da lista"><Trash2 className="h-4 w-4" /></Button>
              </li>
            );
          })}
        </ul>
        {linhas.some((l) => l.conta === SEM || l.mesAdivinhado) && (
          <p className="flex items-start gap-1.5 text-xs text-amber-800"><AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0" />Os campos em amarelo não estavam no nome do arquivo. Arquivos sem conta não são gravados.</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={gravando}>Cancelar</Button>
          <Button onClick={gravar} disabled={gravando || !prontas.length} data-testid="distribuir-gravar">
            {gravando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Gravar {prontas.length} PDF(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Mostra um aviso quando o arquivo solto não é PDF. */
export const soPdfs = (lista) => {
  const fs = [...(lista || [])];
  const pdfs = fs.filter((f) => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
  if (fs.length && !pdfs.length) toast.error("Escolha arquivos PDF");
  return pdfs;
};
