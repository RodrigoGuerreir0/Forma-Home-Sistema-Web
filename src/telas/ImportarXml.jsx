import { useEffect, useRef, useState } from "react";
import { FileUp, CheckCircle2, AlertOctagon, X, Link2, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, brl4, dataBR, num, UNIDADES } from "@/lib/format";
import { parseNFe, custosRateados, sugerirFator, unidadeDoXml, fatorEmbalagem } from "@/lib/nfe";
import { useEdicao } from "@/lib/edicao";

const NOVO = "__novo__";
const IMOB = "__imobilizado__";
const CONTAS_IMOB = [["1.2.3.01", "Máquinas e equipamentos", 10], ["1.2.3.02", "Móveis e utensílios", 10], ["1.2.3.03", "Computadores e periféricos", 5],
  ["1.2.3.04", "Veículos", 5], ["1.2.3.05", "Instalações e benfeitorias", 10], ["1.2.3.06", "Ferramentas", 5]];

function ItemRow({ item, idx, custo, insumos, onChange }) {
  const ins = insumos.find((i) => i.id === item.insumo_id);
  const imob = item.insumo_id === IMOB;
  const unidade = item.insumo_id === NOVO ? item.novoUnidade : ins?.unidade;
  const qtd = item.qCom * (Number(item.fator) || 0);
  const selecionar = (v) => {
    if (v === IMOB) {
      onChange({ ...item, insumo_id: IMOB, auto: false, fator: "1", imobNome: item.imobNome || item.xProd, imobConta: item.imobConta || "1.2.3.01", imobVida: item.imobVida || "10" });
      return;
    }
    const sel = insumos.find((i) => i.id === v);
    const u = v === NOVO ? item.novoUnidade : sel?.unidade;
    onChange({ ...item, insumo_id: v, auto: false, fator: String(sugerirFator(item.uCom, u, sel)) });
  };
  return (
    <TableRow data-testid={`item-row-${idx}`}>
      <TableCell className="text-xs text-neutro-500">{item.cProd}</TableCell>
      <TableCell className="min-w-[180px]">
        <div className="font-medium text-sm">{item.xProd}</div>
        <div className="text-xs text-neutro-500 tnum">{num(item.qCom)} {item.uCom} × {brl4(item.vUnCom)} = {brl(item.vProd)}</div>
      </TableCell>
      <TableCell className="min-w-[240px]">
        <Select value={item.insumo_id} onValueChange={selecionar}>
          <SelectTrigger data-testid={`item-insumo-select-${idx}`}><SelectValue placeholder="Selecione o insumo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NOVO}>+ Criar novo insumo</SelectItem>
            <SelectItem value={IMOB}>🏭 Ativo imobilizado (máquina, móvel, computador...)</SelectItem>
            {insumos.map((i) => <SelectItem key={i.id} value={i.id}>{i.nome} ({i.unidade})</SelectItem>)}
          </SelectContent>
        </Select>
        {item.auto && <div className="mt-1 text-xs text-brand-700 flex items-center gap-1"><Link2 className="h-3 w-3" />Vínculo memorizado</div>}
        {ins?.embalagem_qtd && <div className="mt-1 text-xs text-neutro-500">1 {ins.embalagem_nome || "embalagem"} = {num(ins.embalagem_qtd)} {ins.unidade}</div>}
        {imob && (
          <div className="mt-2 space-y-2 rounded-md border border-argila-200 bg-argila-50/60 p-2" data-testid={`item-imob-${idx}`}>
            <Input value={item.imobNome} onChange={(e) => onChange({ ...item, imobNome: e.target.value })} placeholder="Nome do bem" className="bg-card" data-testid={`item-imob-nome-${idx}`} />
            <div className="flex gap-2">
              <Select value={item.imobConta} onValueChange={(v) => onChange({ ...item, imobConta: v, imobVida: String(CONTAS_IMOB.find((c) => c[0] === v)?.[2] || item.imobVida) })}>
                <SelectTrigger className="bg-card" data-testid={`item-imob-conta-${idx}`}><SelectValue /></SelectTrigger>
                <SelectContent>{CONTAS_IMOB.map(([c, n]) => <SelectItem key={c} value={c}>{n}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex items-center gap-1 shrink-0"><Input className="w-16 bg-card" inputMode="decimal" value={item.imobVida} onChange={(e) => onChange({ ...item, imobVida: e.target.value })} title="Vida útil em anos" /><span className="text-xs text-neutro-500">anos</span></div>
            </div>
            <div className="text-[11px] text-argila-800 flex items-center gap-1"><Landmark className="h-3 w-3" />Não entra no estoque: vai para Contabilidade › Imobilizado, com o XML anexado.</div>
          </div>
        )}
        {item.insumo_id === NOVO && (
          <div className="mt-2 flex gap-2">
            <Input value={item.novoNome} onChange={(e) => onChange({ ...item, novoNome: e.target.value })} placeholder="Nome do insumo" data-testid={`item-novo-nome-${idx}`} />
            <Select value={item.novoUnidade} onValueChange={(v) => onChange({ ...item, novoUnidade: v, fator: String(sugerirFator(item.uCom, v)) })}>
              <SelectTrigger className="w-20" data-testid={`item-novo-unidade-${idx}`}><SelectValue /></SelectTrigger>
              <SelectContent>{UNIDADES.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={item.novoGrupo || "producao"} onValueChange={(v) => onChange({ ...item, novoGrupo: v })}>
              <SelectTrigger className="w-40" title="Tipo de estoque" data-testid={`item-novo-grupo-${idx}`}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="producao">Produção (CMV)</SelectItem>
                <SelectItem value="uso_consumo">Uso e consumo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </TableCell>
      <TableCell className="w-28">
        {imob ? <span className="text-xs text-neutro-400">—</span> : <>
        <Input type="number" step="any" min="0" value={item.fator} onChange={(e) => onChange({ ...item, fator: e.target.value })} data-testid={`item-fator-${idx}`} />
        {item.insumo_id && !(Number(item.fator) > 0)
          ? <div className="text-[11px] text-amber-700 mt-1" data-testid={`item-fator-aviso-${idx}`}>Informe quanto 1 {item.uCom} vale em {unidade || "unidade do insumo"}</div>
          : <div className="text-[11px] text-neutro-500 mt-1">1 {item.uCom} = {item.fator || 0} {unidade || ""}</div>}
        </>}
      </TableCell>
      <TableCell className="text-right tnum whitespace-nowrap">{imob ? <span className="text-argila-700 text-xs">imobilizado</span> : <>{num(qtd)} {unidade || ""}</>}</TableCell>
      <TableCell className="text-right tnum">{brl(custo)}</TableCell>
      <TableCell className="text-right tnum font-medium" data-testid={`item-custo-unit-${idx}`}>{imob ? "—" : qtd > 0 ? brl4(custo / qtd) : "—"}</TableCell>
    </TableRow>
  );
}

function NotaCard({ nota, insumos, onUpdate, onRemove, onConfirmed }) {
  const api = useApi();
  const [saving, setSaving] = useState(false);
  const custos = custosRateados(nota);
  const pendente = nota.itens.some((i) => i.insumo_id === IMOB
    ? !(i.imobNome || "").trim() || !(Number(String(i.imobVida).replace(",", ".")) > 0)
    : !i.insumo_id || !(Number(i.fator) > 0) || (i.insumo_id === NOVO && !i.novoNome.trim()));
  const confirmar = async () => {
    setSaving(true);
    try {
      const { itens, key, duplicada, ...cab } = nota;
      const r = await api("post", "/notas/importar", {
        ...cab,
        itens: itens.map((i, k) => ({
          codigo_produto_xml: i.cProd, descricao: i.xProd, unidade_xml: i.uCom, quantidade_xml: i.qCom,
          valor_unitario: i.vUnCom, valor_produto: i.vProd, valor_total_item: Math.round(custos[k] * 100) / 100,
          fator_conversao: Number(i.fator),
          insumo_id: i.insumo_id === NOVO || i.insumo_id === IMOB ? null : i.insumo_id,
          novo_insumo: i.insumo_id === NOVO ? { nome: i.novoNome, unidade: i.novoUnidade, grupo: i.novoGrupo || "producao" } : null,
          imobilizado: i.insumo_id === IMOB ? { descricao: i.imobNome.trim(), conta: i.imobConta, vida_util_anos: Number(String(i.imobVida).replace(",", ".")) } : null,
        })),
      });
      toast.success(`Nota ${nota.numero} importada com sucesso${r?.imobilizados ? ` · ${r.imobilizados} bem(ns) enviado(s) para Contabilidade › Imobilizado` : ""}`);
      onConfirmed();
    } catch (e) {
      toast.error(errMsg(e));
      if (e?.response?.status === 409 && errMsg(e).includes("já foi importada")) onUpdate({ ...nota, duplicada: true });
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="shadow-none" data-testid={`nota-card-${nota.chave_acesso}`}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">NF-e {nota.numero}</span>
              {nota.duplicada && <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200" data-testid="nota-duplicada-badge"><AlertOctagon className="h-3 w-3 mr-1" />Nota já importada</Badge>}
            </div>
            <div className="text-sm text-neutro-600">{nota.fornecedor} · CNPJ {nota.cnpj_fornecedor} · {dataBR(nota.data_emissao)}</div>
            <div className="text-xs text-neutro-400 break-all">Chave: {nota.chave_acesso}</div>
          </div>
          <Button variant="ghost" size="icon" onClick={onRemove} data-testid="nota-remover-btn"><X className="h-4 w-4" /></Button>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutro-600 tnum pt-2">
          <span>Total NF: <b>{brl(nota.valor_total)}</b></span>
          <span>Frete: {brl(nota.v_frete)}</span><span>Seguro: {brl(nota.v_seg)}</span>
          <span>Outras: {brl(nota.v_outro)}</span><span>Desconto: −{brl(nota.v_desc)}</span>
          <span>IPI: {brl(nota.v_ipi)}</span><span>ICMS ST: {brl(nota.v_st)}</span>
          <span data-testid="nota-soma-custos">Soma dos custos: <b>{brl(custos.reduce((s, c) => s + c, 0))}</b></span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-neutro-50">
                <TableHead>Código</TableHead><TableHead>Item da nota</TableHead><TableHead>Insumo</TableHead>
                <TableHead>Fator</TableHead><TableHead className="text-right">Entrada</TableHead>
                <TableHead className="text-right">Custo total do item</TableHead><TableHead className="text-right">Custo unit.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nota.itens.map((it, idx) => (
                <ItemRow key={idx} idx={idx} item={it} custo={custos[idx]} insumos={insumos}
                  onChange={(ni) => onUpdate({ ...nota, itens: nota.itens.map((x, i) => (i === idx ? ni : x)) })} />
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex justify-end mt-4">
          <Button onClick={confirmar} disabled={saving || nota.duplicada || pendente} data-testid="nota-confirmar-btn">
            <CheckCircle2 className="h-4 w-4 mr-1" />{saving ? "Importando..." : "Confirmar entrada"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ImportarXml() {
  const api = useApi();
  const podeEditar = useEdicao();
  const inputRef = useRef(null);
  const { data: insumos, reload } = useResource("/insumos");
  const [notas, setNotas] = useState([]);
  const carregouDoc = useRef(false);

  const carregar = async (files) => {
    const lidas = [];
    for (const file of files) {
      try {
        const t = await file.text();
        lidas.push({ ...parseNFe(t), xml: t });
      } catch (e) {
        toast.error(`${file.name}: ${e.message}`);
      }
    }
    if (!lidas.length) return;
    try {
      const ver = await api("post", "/notas/verificar", {
        notas: lidas.map((n) => ({ chave_acesso: n.chave_acesso, cnpj_fornecedor: n.cnpj_fornecedor, codigos: n.itens.map((i) => i.cProd) })),
      });
      const ja = new Set(notas.map((n) => n.chave_acesso));
      const novas = lidas.map((n, k) => {
        const v = ver[k];
        const dupLote = ja.has(n.chave_acesso);
        ja.add(n.chave_acesso);
        return {
          ...n, key: `${n.chave_acesso}-${Date.now()}-${k}`, duplicada: v.duplicada || dupLote,
          itens: n.itens.map((i) => {
            const m = v.mapa[i.cProd];
            const mesmaUnidade = m && (m.unidade_xml || "").toUpperCase() === (i.uCom || "").toUpperCase();
            const emb = m && fatorEmbalagem(i.uCom, (insumos || []).find((x) => x.id === m.insumo_id));
            const fator = emb || (mesmaUnidade ? m.fator_conversao : "");
            return { ...i, insumo_id: m?.insumo_id || "", fator: String(fator), auto: !!m, novoNome: i.xProd, novoUnidade: unidadeDoXml(i.uCom) };
          }),
        };
      });
      setNotas((prev) => [...prev, ...novas]);
      lidas.forEach((n, k) => {
        if (!ver[k].duplicada) return;
        api("post", "/notas/xml", { chave_acesso: n.chave_acesso, xml: n.xml })
          .then((r) => r.salvo && toast.success(`XML da NF ${n.numero} guardado para o relatório da contabilidade`))
          .catch(() => {});
      });
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  // vindo de Fiscal > Notas recebidas: já abre a nota escolhida
  useEffect(() => {
    if (!podeEditar || carregouDoc.current || !insumos) return;
    const id = new URLSearchParams(window.location.search).get("doc");
    if (!id) return;
    carregouDoc.current = true;
    fetch(`/api/fiscal/documentos/${id}/xml`)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error("XML não disponível"))))
      .then((xml) => carregar([{ name: "nota.xml", text: async () => xml }]))
      .catch((e) => toast.error(e.message));
  }, [insumos]); // eslint-disable-line react-hooks/exhaustive-deps

  // importar é a página toda (e até a leitura do XML grava): quem só vê recebe só o aviso
  if (!podeEditar) return (
    <p className="text-sm text-neutro-600 rounded-md border bg-card px-4 py-3" data-testid="importar-xml-so-ver">Seu acesso a esta aba é só para visualizar. Para importar notas, peça a um administrador para liberar a edição.</p>
  );

  return (
    <div>
      <Card
        className="shadow-none border-dashed border-2 mb-6 cursor-pointer hover:bg-brand-50/40 transition-colors"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); carregar(Array.from(e.dataTransfer.files)); }}
        data-testid="xml-dropzone"
      >
        <CardContent className="py-10 flex flex-col items-center text-center">
          <FileUp className="h-8 w-8 text-brand-700" />
          <p className="mt-3 font-medium">Clique ou arraste um ou vários arquivos XML de NF-e</p>
          <p className="text-sm text-neutro-500">Os arquivos são lidos no navegador</p>
          <input ref={inputRef} type="file" accept=".xml,text/xml" multiple className="hidden" data-testid="xml-file-input"
            onChange={(e) => { carregar(Array.from(e.target.files)); e.target.value = ""; }} />
        </CardContent>
      </Card>
      <div className="space-y-6">
        {insumos && notas.map((n) => (
          <NotaCard key={n.key} nota={n} insumos={insumos}
            onUpdate={(nn) => setNotas((p) => p.map((x) => (x.key === n.key ? nn : x)))}
            onRemove={() => setNotas((p) => p.filter((x) => x.key !== n.key))}
            onConfirmed={() => {
              setNotas((p) => p.filter((x) => x.key !== n.key));
              reload();
              const volta = new URLSearchParams(window.location.search).get("volta");
              if (volta && volta.startsWith("/")) setTimeout(() => { window.location.href = volta; }, 1200);
            }} />
        ))}
      </div>
    </div>
  );
}
