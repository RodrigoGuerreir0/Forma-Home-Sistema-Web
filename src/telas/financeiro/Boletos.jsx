import { useMemo, useState } from "react";
import { useCategorias, criarCategoria } from "@/lib/categorias";
import Link from "next/link";
import { toast } from "sonner";
import {
  Upload, Plus, Copy, Check, Search, EyeOff, RotateCcw, CalendarPlus, Link2, AlertTriangle, CalendarClock, Receipt, Barcode, FileText,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { Campo } from "@/telas/financeiro/contas/ContaDialog";
import { paraNumero } from "@/telas/financeiro/cartoes/util";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { brl, dataBR } from "@/lib/format";

const SEM = "__sem__";
const FILTROS = [["pendente", "A lançar"], ["lancado", "Lançados"], ["ignorado", "Ignorados"], ["todos", "Todos"]];
const simples = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const fmtDoc = (d) => (d?.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : d?.length === 11 ? d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4") : d || "");

function Resumo({ titulo, qtd, valor, icon: Icon, tom }) {
  return (
    <Card className="shadow-none min-w-0">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutro-500 uppercase tracking-wide leading-tight">{titulo}</span>
          <Icon className={`h-4 w-4 shrink-0 ${tom || "text-neutro-400"}`} />
        </div>
        <div className={`mt-2 text-xl font-semibold tnum ${tom === "text-red-600" && qtd ? "text-red-600" : "text-neutro-900"}`}>{valor != null ? brl(valor) : qtd}</div>
        <div className="text-xs text-neutro-500">{valor != null ? `${qtd} boleto${qtd === 1 ? "" : "s"}` : "boletos"}</div>
      </CardContent>
    </Card>
  );
}

function Prazo({ b }) {
  if (!b.vencimento) return <span className="text-neutro-400">sem data</span>;
  const n = b.dias;
  const pendente = b.status === "pendente";
  const cor = !pendente ? "text-neutro-500" : n < 0 ? "text-red-600 font-medium" : n <= 7 ? "text-amber-700 font-medium" : "text-neutro-500";
  const txt = n === 0 ? "vence hoje" : n === 1 ? "vence amanhã" : n < 0 ? `venceu há ${-n} dia${n === -1 ? "" : "s"}` : `em ${n} dias`;
  return (
    <div>
      <div className="tnum text-neutro-800">{dataBR(b.vencimento)}</div>
      {pendente && <div className={`text-xs ${cor}`}>{txt}</div>}
    </div>
  );
}

function Origem({ b }) {
  if (b.origem === "nfe") {
    return (
      <Link href={`/fiscal/notas?busca=${b.numero_nf}`} className="inline-flex items-center gap-1 text-xs text-neutro-600 hover:text-brand-700" title="Parcela que veio dentro da NF-e">
        <FileText className="h-3.5 w-3.5" /> NF-e {b.numero_nf}{b.parcela ? ` · ${b.parcela}` : ""}
      </Link>
    );
  }
  return <span className="inline-flex items-center gap-1 text-xs text-neutro-600"><Barcode className="h-3.5 w-3.5" />{b.origem === "arquivo" ? "DDA do banco" : "Incluído à mão"}</span>;
}

function CopiarLinha({ linha, formatada }) {
  const [ok, setOk] = useState(false);
  if (!linha) return <span className="text-xs text-neutro-400" title="A NF-e informa só a parcela. A linha digitável aparece quando você importa a lista do DDA ou inclui o boleto.">sem linha digitável</span>;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(linha); setOk(true); setTimeout(() => setOk(false), 1500); } catch { toast.error("Não foi possível copiar"); }
  };
  return (
    <button onClick={copiar} className="group flex items-center gap-1.5 text-left text-[11px] font-mono text-neutro-600 hover:text-neutro-900 min-w-0 max-w-full" title="Copiar linha digitável">
      <span className="truncate">{formatada}</span>
      {ok ? <Check className="h-3.5 w-3.5 text-green-600 shrink-0" /> : <Copy className="h-3.5 w-3.5 text-neutro-400 group-hover:text-neutro-700 shrink-0" />}
    </button>
  );
}

// ---------- diálogos ----------
function LancarDialog({ boleto, categorias, onClose, onSaved }) {
  const api = useApi();
  const nome = boleto.beneficiario || boleto.banco || "Boleto";
  const [f, setF] = useState({
    descricao: `Boleto ${nome}${boleto.numero_nf ? ` – NF ${boleto.numero_nf}` : ""}${boleto.parcela && boleto.parcela !== "única" ? ` (${boleto.parcela})` : ""}`.slice(0, 255),
    fornecedor: nome,
    categoria_id: SEM,
    vencimento: boleto.vencimento || "",
    valor: String(boleto.valor).replace(".", ","),
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const [salvando, setSalvando] = useState(false);
  const valido = f.descricao.trim() && f.vencimento && paraNumero(f.valor) > 0;
  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", `/boletos/${boleto.id}/lancar`, { ...f, categoria_id: f.categoria_id === SEM ? null : f.categoria_id, valor: paraNumero(f.valor) });
      toast.success("Lançado no contas a pagar");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Lançar no contas a pagar</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Campo label="Descrição"><Input value={f.descricao} onChange={(e) => set("descricao")(e.target.value)} data-testid="lancar-descricao" /></Campo>
          <Campo label="Fornecedor"><Input value={f.fornecedor} onChange={(e) => set("fornecedor")(e.target.value)} /></Campo>
          <Campo label="Categoria">
            <SelectBusca onCriar={criarCategoria} value={f.categoria_id} onChange={set("categoria_id")} testid="lancar-categoria"
              opcoes={[[SEM, "Sem categoria"], ...(categorias || []).map((c) => [c.id, c.nome])]} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Vencimento"><DateField value={f.vencimento} onChange={set("vencimento")} clearable={false} /></Campo>
            <Campo label="Valor (R$)"><Input value={f.valor} onChange={(e) => set("valor")(e.target.value)} inputMode="decimal" className="tnum" /></Campo>
          </div>
          {boleto.linha_digitavel && <p className="text-xs text-neutro-500">A linha digitável vai junto na observação da conta.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={!valido || salvando} data-testid="lancar-salvar">{salvando ? "Lançando..." : "Lançar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportarDialog({ onClose, onSaved }) {
  const api = useApi();
  const [arquivo, setArquivo] = useState(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    setEnviando(true);
    try {
      let body = { texto };
      if (arquivo) {
        const conteudo = await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(arquivo); });
        body = { nome: arquivo.name, conteudo, texto };
      }
      const r = await api("post", "/boletos/importar", body);
      const partes = [`${r.novos} novo${r.novos === 1 ? "" : "s"}`];
      if (r.completados) partes.push(`${r.completados} completado${r.completados === 1 ? "" : "s"} com a linha digitável`);
      if (r.repetidos) partes.push(`${r.repetidos} já estava${r.repetidos === 1 ? "" : "m"} na lista`);
      toast.success(`${r.encontrados} boleto(s) lidos: ${partes.join(", ")}`);
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setEnviando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader><DialogTitle>Importar lista do DDA</DialogTitle></DialogHeader>
        <div className="space-y-4 text-sm">
          <ol className="list-decimal pl-5 space-y-1 text-neutro-600 text-xs">
            <li>No internet banking (Itaú ou BB), abra <b>DDA / Boletos a pagar</b>.</li>
            <li>Exporte a lista em <b>Excel (.xlsx)</b> ou <b>CSV</b> e escolha o arquivo abaixo, <b>ou</b> selecione e copie a lista da tela e cole no campo de texto.</li>
          </ol>
          <Campo label="Arquivo (.xlsx, .csv ou .txt)">
            <Input type="file" accept=".xlsx,.csv,.txt" onChange={(e) => setArquivo(e.target.files?.[0] || null)} data-testid="importar-arquivo" />
          </Campo>
          <Campo label="Ou cole aqui o texto copiado (pode ter várias linhas digitáveis)">
            <Textarea rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: 34191.79001 01043.510047 91020.150008 5 63290000026035" className="font-mono text-xs" data-testid="importar-texto" />
          </Campo>
          <p className="text-xs text-neutro-500">Se o boleto for de uma NF-e que já está na lista, o sistema só completa a linha digitável, sem duplicar.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={enviar} disabled={(!arquivo && !texto.trim()) || enviando} data-testid="importar-enviar">{enviando ? "Lendo..." : "Importar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IncluirDialog({ onClose, onSaved }) {
  const api = useApi();
  const [f, setF] = useState({ linha: "", beneficiario: "", beneficiario_cnpj: "", vencimento: "", valor: "" });
  const [lido, setLido] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const lerLinha = async (v) => {
    set("linha")(v);
    const d = v.replace(/\D/g, "");
    if (d.length !== 47 && d.length !== 44) { setLido(null); return; }
    try {
      const r = await api("post", "/boletos/ler-linha", { linha: d });
      setLido(r);
      setF((x) => ({ ...x, linha: v, vencimento: r.vencimento || x.vencimento, valor: r.valor ? String(r.valor).replace(".", ",") : x.valor, beneficiario: x.beneficiario || r.banco }));
    } catch (e) { setLido({ erro: errMsg(e) }); }
  };
  const valido = f.vencimento && paraNumero(f.valor) > 0 && !lido?.erro;
  const salvar = async () => {
    setSalvando(true);
    try {
      await api("post", "/boletos", { ...f, valor: paraNumero(f.valor) });
      toast.success("Boleto incluído");
      onSaved();
    } catch (e) { toast.error(errMsg(e)); setSalvando(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Incluir boleto</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Campo label="Linha digitável (cole aqui: o valor e o vencimento são preenchidos sozinhos)">
            <Input value={f.linha} onChange={(e) => lerLinha(e.target.value)} className="font-mono text-xs" data-testid="incluir-linha" />
          </Campo>
          {lido && !lido.erro && (
            <p className={`text-xs ${lido.valido ? "text-green-700" : "text-amber-700"}`}>
              {lido.valido ? "Linha válida" : "Atenção: o dígito verificador não confere, confira a linha"} · {lido.banco}
            </p>
          )}
          {lido?.erro && <p className="text-xs text-red-600">{lido.erro}</p>}
          <Campo label="Beneficiário (quem vai receber)"><Input value={f.beneficiario} onChange={(e) => set("beneficiario")(e.target.value)} /></Campo>
          <Campo label="CNPJ/CPF do beneficiário (opcional)"><Input value={f.beneficiario_cnpj} onChange={(e) => set("beneficiario_cnpj")(e.target.value)} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo label="Vencimento"><DateField value={f.vencimento} onChange={set("vencimento")} clearable={false} /></Campo>
            <Campo label="Valor (R$)"><Input value={f.valor} onChange={(e) => set("valor")(e.target.value)} inputMode="decimal" className="tnum" /></Campo>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar} disabled={!valido || salvando} data-testid="incluir-salvar">{salvando ? "Salvando..." : "Incluir"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- tela ----------
export default function Boletos() {
  const api = useApi();
  const podeEditar = useEdicao();
  const [filtro, setFiltro] = useState("pendente");
  const [busca, setBusca] = useState("");
  const [dialogo, setDialogo] = useState(null);
  const { data, reload } = useResource("/boletos", { status: filtro });
  const { data: categorias } = useCategorias();

  const itens = useMemo(() => {
    const ps = simples(busca).split(/\s+/).filter(Boolean);
    const xs = data?.itens || [];
    if (!ps.length) return xs;
    return xs.filter((b) => {
      const t = simples(`${b.beneficiario} ${b.beneficiario_cnpj} ${b.numero_nf} ${b.banco} ${b.valor.toFixed(2).replace(".", ",")}`);
      return ps.every((p) => t.includes(p));
    });
  }, [data, busca]);

  const acao = async (fn, msg) => {
    try { await fn(); if (msg) toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  const fechar = () => setDialogo(null);
  const salvo = () => { setDialogo(null); reload(); };

  if (!data) return <p className="text-sm text-neutro-500">Carregando...</p>;
  const { resumo: r, contagem: c } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <p className="text-sm text-neutro-500 max-w-3xl">
          Boletos emitidos contra o seu CNPJ. As parcelas das <b>NF-e recebidas</b> entram sozinhas; os demais boletos (serviços, aluguel etc.) entram
          quando você <b>importa a lista do DDA</b> do banco ou inclui o boleto pela linha digitável. Nada é lançado no contas a pagar sem você mandar.
        </p>
        {podeEditar && <div className="flex gap-2 shrink-0">
          <Button variant="outline" onClick={() => setDialogo({ tipo: "incluir" })} data-testid="btn-incluir"><Plus className="h-4 w-4" />Incluir boleto</Button>
          <Button onClick={() => setDialogo({ tipo: "importar" })} data-testid="btn-importar"><Upload className="h-4 w-4" />Importar DDA</Button>
        </div>}
      </div>

      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        <Resumo titulo="A lançar" qtd={r.pendentes.qtd} valor={r.pendentes.valor} icon={Receipt} />
        <Resumo titulo="Vencidos sem lançar" qtd={r.vencidos.qtd} valor={r.vencidos.valor} icon={AlertTriangle} tom="text-red-600" />
        <Resumo titulo="Vencem em 7 dias" qtd={r.proximos_7.qtd} valor={r.proximos_7.valor} icon={CalendarClock} tom="text-amber-600" />
        <Resumo titulo="Sem linha digitável" qtd={r.sem_linha} icon={Barcode} />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-1 rounded-md border bg-card p-1 w-fit">
          {FILTROS.map(([v, t]) => (
            <button key={v} onClick={() => setFiltro(v)} data-testid={`filtro-${v}`}
              className={`px-3 py-1.5 text-sm rounded ${filtro === v ? "bg-brand-600 text-white" : "text-neutro-600 hover:bg-neutro-100"}`}>
              {t} <span className={`ml-1 text-xs ${filtro === v ? "text-brand-100" : "text-neutro-400"}`}>{c[v]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutro-400" />
          <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar beneficiário, CNPJ, NF, valor" className="pl-8" data-testid="busca-boletos" />
        </div>
      </div>

      <Card className="shadow-none overflow-x-auto">
        <CardContent className="p-0">
          {itens.length === 0 ? (
            <p className="text-sm text-neutro-500 p-8 text-center">
              {filtro === "pendente" ? "Nenhum boleto a lançar." : "Nenhum boleto aqui."}
            </p>
          ) : (
            <table className="w-full min-w-[760px] table-fixed text-sm" data-testid="tabela-boletos">
              <thead>
                <tr className="border-b text-xs text-neutro-500 text-left">
                  <th className="font-medium px-4 py-2.5 w-[120px]">Vencimento</th>
                  <th className="font-medium px-3 py-2.5">Beneficiário</th>
                  <th className="font-medium px-3 py-2.5 w-[120px] text-right">Valor</th>
                  <th className="font-medium px-3 py-2.5 hidden xl:table-cell w-[260px]">Linha digitável</th>
                  <th className="font-medium px-4 py-2.5 w-[290px]">Situação</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((b) => (
                  <tr key={b.id} className="border-b last:border-0 align-top hover:bg-neutro-50/60" data-testid={`boleto-${b.id}`}>
                    <td className="px-4 py-3"><Prazo b={b} /></td>
                    <td className="px-3 py-3 min-w-0">
                      <div className="font-medium text-neutro-800 truncate" title={b.beneficiario}>{b.beneficiario || b.banco || "—"}</div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                        {b.beneficiario_cnpj && <span className="text-xs text-neutro-500 tnum">{fmtDoc(b.beneficiario_cnpj)}</span>}
                        <Origem b={b} />
                        {b.banco && b.beneficiario && <span className="text-xs text-neutro-400">{b.banco}</span>}
                      </div>
                      <div className="xl:hidden mt-1 min-w-0"><CopiarLinha linha={b.linha_digitavel} formatada={b.linha_formatada} /></div>
                      {b.observacao && b.status === "ignorado" && <div className="text-xs text-neutro-400 mt-0.5">{b.observacao}</div>}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold tnum text-neutro-900">{brl(b.valor)}</td>
                    <td className="px-3 py-3 hidden xl:table-cell min-w-0"><CopiarLinha linha={b.linha_digitavel} formatada={b.linha_formatada} /></td>
                    <td className="px-4 py-3">
                      {b.status === "pendente" && (
                        <div className="space-y-2">
                          {b.sugestao?.tipo === "conta" && (
                            <div className="rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs text-brand-900">
                              Parece ser a conta <b>{b.sugestao.descricao}</b> ({dataBR(b.sugestao.vencimento)}).
                              {podeEditar && <button className="ml-1 font-medium underline" onClick={() => acao(() => api("post", `/boletos/${b.id}/vincular`, { conta_pagar_id: b.sugestao.id }), "Boleto ligado à conta")}>Ligar</button>}
                            </div>
                          )}
                          {b.sugestao?.tipo === "pago" && (
                            <div className="rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs text-brand-900" title={b.sugestao.descricao}>
                              Parece já pago em {dataBR(b.sugestao.data)} (extrato: {String(b.sugestao.descricao).slice(0, 40)}).
                              {podeEditar && <button className="ml-1 font-medium underline" onClick={() => acao(() => api("post", `/boletos/${b.id}/ignorar`, { motivo: `Pago em ${dataBR(b.sugestao.data)} (extrato)` }), "Marcado como já pago")}>Marcar como pago</button>}
                            </div>
                          )}
                          {podeEditar ? <div className="flex flex-wrap gap-1.5">
                            <Button size="sm" className="h-8" onClick={() => setDialogo({ tipo: "lancar", boleto: b })} data-testid={`lancar-${b.id}`}>
                              <CalendarPlus className="h-3.5 w-3.5" />Lançar no contas a pagar
                            </Button>
                            <Button size="sm" variant="ghost" className="h-8 text-neutro-500" title="Ignorar (já pago, cancelado ou não é da empresa)"
                              onClick={() => acao(() => api("post", `/boletos/${b.id}/ignorar`, {}), "Boleto ignorado")} data-testid={`ignorar-${b.id}`}>
                              <EyeOff className="h-3.5 w-3.5" />Ignorar
                            </Button>
                          </div> : <div className="text-xs text-neutro-500">A lançar</div>}
                        </div>
                      )}
                      {b.status === "lancado" && (
                        <div className="text-xs space-y-1">
                          <Link href="/financeiro/contas-pagar" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                            <Link2 className="h-3.5 w-3.5" />{b.conta?.descricao || "Conta a pagar"}
                          </Link>
                          <div className="text-neutro-500">
                            {b.conta?.status === "paga" ? `Pago em ${dataBR(b.conta.data_pagamento)}` : b.conta ? "Em aberto no contas a pagar" : "A conta foi apagada"}
                          </div>
                          {podeEditar && <button className="text-neutro-400 hover:text-neutro-700 inline-flex items-center gap-1" onClick={() => acao(() => api("post", `/boletos/${b.id}/restaurar`), "Ligação desfeita")}>
                            <RotateCcw className="h-3 w-3" />Desfazer ligação
                          </button>}
                        </div>
                      )}
                      {b.status === "ignorado" && (podeEditar ? (
                        <Button size="sm" variant="outline" className="h-8" onClick={() => acao(() => api("post", `/boletos/${b.id}/restaurar`), "Boleto voltou para 'A lançar'")}>
                          <RotateCcw className="h-3.5 w-3.5" />Voltar para a lista
                        </Button>
                      ) : <div className="text-xs text-neutro-500">Ignorado</div>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {dialogo?.tipo === "lancar" && <LancarDialog boleto={dialogo.boleto} categorias={categorias} onClose={fechar} onSaved={salvo} />}
      {dialogo?.tipo === "importar" && <ImportarDialog onClose={fechar} onSaved={salvo} />}
      {dialogo?.tipo === "incluir" && <IncluirDialog onClose={fechar} onSaved={salvo} />}
    </div>
  );
}
