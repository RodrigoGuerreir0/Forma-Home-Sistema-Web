import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FileCode2, Printer, PackagePlus, FileDown, AlertTriangle, Loader2, Search, FileSearch } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { DateField } from "@/components/DateField";
import { PillSelect } from "@/components/PillSelect";
import { Contador } from "@/components/Contador";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { fmtCnpj } from "@/telas/fiscal/Certificado";
import { AVISO_CONFIRMACAO, etapaNota, pedirXmlCompleto, pedirXmlSemAviso } from "@/lib/fiscal";
import { useEdicao } from "@/lib/edicao";
import { useSessao } from "@/lib/sessao";
import { podeEditar as podeEditarAba } from "@/lib/permissoes";
import { useConfirmar } from "@/telas/fiscal/Confirmar";
import { BotaoBuscar } from "@/telas/fiscal/BotaoBuscar";
import { FunilNotas, ETAPAS } from "@/telas/fiscal/FunilNotas";
import { ListaNotas } from "@/telas/fiscal/ListaNotas";
import { PreviaNota } from "@/telas/fiscal/PreviaNota";

const TODOS = "__todos__";
const Campo = ({ label, children }) => <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>;
const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "nunca");
const TEXTO_CONFIRMACAO = AVISO_CONFIRMACAO.replace(/\n\nRegistrar a Confirmação da Operação agora\?$/, "");

export default function NotasRecebidas() {
  const api = useApi();
  const podeEditar = useEdicao();
  // o botão "Estoque" leva para Fiscal > Importar XML: vale o nível do usuário naquela aba
  const { usuario } = useSessao();
  const podeImportar = podeEditarAba(usuario, "/fiscal/importar-xml");
  const router = useRouter();
  const buscaUrl = useSearchParams().get("busca") || "";
  const [f, setF] = useState({ tipo: TODOS, inicio: "", fim: "", situacao: TODOS, busca: buscaUrl });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const params = {
    ...(f.tipo !== TODOS && { tipo: f.tipo }), ...(f.inicio && { inicio: f.inicio }), ...(f.fim && { fim: f.fim }),
    ...(f.situacao !== TODOS && { situacao: f.situacao }), ...(f.busca.trim() && { busca: f.busca.trim() }),
  };
  const { data: docs, error, reload } = useResource("/fiscal/documentos", params);
  const { data: st, error: erroSt, reload: reloadSt } = useResource("/fiscal/status");
  const [buscando, setBuscando] = useState(false);
  const [pedindo, setPedindo] = useState(null);
  const [etapa, setEtapa] = useState(null); // filtro do funil
  const [abertaId, setAbertaId] = useState(null); // nota no painel de prévia
  const [novas, setNovas] = useState(() => new Set()); // chegaram na última busca
  const idsAntes = useRef(null);
  const [lote, setLote] = useState(null);
  const parar = useRef(false);
  const [confirmar, dialogo] = useConfirmar();

  // depois de uma busca, o que não estava na lista antes ganha o selo "nova"
  useEffect(() => {
    if (!docs || !idsAntes.current) return;
    const antes = idsAntes.current;
    idsAntes.current = null;
    setNovas(new Set(docs.filter((d) => !antes.has(d.id)).map((d) => d.id)));
  }, [docs]);

  const buscar = async () => {
    setBuscando(true);
    try {
      const r = await api("post", "/fiscal/sincronizar", null, null, { timeout: 600000 });
      r.mensagens.forEach((m) => (/erro|recusou|não|aguardar|indispon/i.test(m) ? toast.warning(m, { duration: 9000 }) : toast.success(m)));
      idsAntes.current = new Set((docs || []).map((d) => d.id));
      reload(); reloadSt();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBuscando(false);
    }
  };

  const confirmarOperacao = () => confirmar({
    titulo: "Registrar a Confirmação da Operação?", texto: TEXTO_CONFIRMACAO, botao: "Registrar confirmação", cancelar: "Não enviar", testid: "fiscal-confirmacao",
  });

  const pedirXml = async (d) => {
    setPedindo(d.id);
    if (await pedirXmlCompleto(api, d.id, { confirmar: confirmarOperacao })) { reload(); reloadSt(); }
    setPedindo(null);
  };

  const todas = docs || [];
  const grupos = useMemo(() => {
    const g = Object.fromEntries(ETAPAS.map((e) => [e.valor, { n: 0, valor: 0 }]));
    for (const d of todas) {
      const e = etapaNota(d);
      if (e) { g[e].n++; g[e].valor += d.valor; }
    }
    return g;
  }, [todas]);

  // "Pedir todos os XMLs": uma nota por vez (a SEFAZ não gosta de rajada), com progresso e botão de parar
  const pedirTodos = async () => {
    const alvo = todas.filter((d) => etapaNota(d) === "resumo");
    if (!alvo.length) return;
    parar.current = false;
    let s = { total: alvo.length, feitos: 0, completos: 0, pedidos: 0, confirmar: 0, erros: 0, parado: false };
    setLote(s);
    let ultimoErro = "";
    for (const d of alvo) {
      if (parar.current) { s = { ...s, parado: true }; break; }
      setPedindo(d.id);
      const r = await pedirXmlSemAviso(api, d.id);
      if (r.situacao === "erro") ultimoErro = r.mensagem;
      const campo = { completo: "completos", pedido: "pedidos", confirmar: "confirmar", erro: "erros" }[r.situacao];
      s = { ...s, feitos: s.feitos + 1, [campo]: s[campo] + 1 };
      setLote(s);
    }
    setPedindo(null);
    setLote({ ...s, parado: true });
    const partes = [];
    if (s.completos) partes.push(`${s.completos} XML(s) baixado(s)`);
    if (s.pedidos) partes.push(`${s.pedidos} pedido(s) registrado(s): o XML costuma chegar em alguns minutos, clique em Buscar mais tarde`);
    if (partes.length) toast.success(partes.join(" · "), { duration: 9000 });
    if (s.confirmar) toast.warning(`${s.confirmar} nota(s) têm mais de 10 dias e precisam da Confirmação da Operação. Abra cada uma e peça o XML.`, { duration: 12000 });
    if (s.erros) toast.error(`${s.erros} nota(s) com erro. Último: ${ultimoErro}`, { duration: 12000 });
    reload(); reloadSt();
    setTimeout(() => setLote(null), 4000);
  };

  if (st && !st.certificado) {
    return (
      <Card className="shadow-none p-6 max-w-2xl animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="fiscal-sem-cert">
        <div className="flex gap-3">
          <AlertTriangle className="h-6 w-6 text-amber-600 shrink-0" />
          <div>
            <div className="font-semibold">Falta cadastrar o certificado digital</div>
            <p className="text-sm text-neutro-600 mt-1">Para buscar as notas emitidas contra o seu CNPJ, cadastre o certificado A1 (arquivo .pfx) da empresa.</p>
            <Button asChild className="mt-3"><Link href="/fiscal/certificado">Cadastrar certificado</Link></Button>
          </div>
        </div>
      </Card>
    );
  }

  const lista = etapa ? todas.filter((d) => etapaNota(d) === etapa) : todas;
  const total = lista.filter((d) => d.situacao === "autorizada").reduce((s, d) => s + d.valor, 0);
  const aberta = abertaId ? todas.find((d) => d.id === abertaId) || null : null;
  const irParaEstoque = (d) => router.push(`/fiscal/importar-xml?doc=${d.id}`);

  // ação principal à vista; XML e PDF ficam como ícones
  const acoes = (d) => <>
    {podeEditar && d.tipo === "nfe" && d.resumo && d.situacao === "autorizada" && (
      <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-50" disabled={pedindo === d.id || !!lote} onClick={() => pedirXml(d)}
        title="Registra a Ciência da Operação na SEFAZ e baixa o XML completo" data-testid={`fiscal-pedir-${d.id}`}>
        {pedindo === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}Pedir XML
      </Button>
    )}
    {podeImportar && d.tipo === "nfe" && !d.resumo && !d.importada && d.situacao === "autorizada" && (
      <Button size="sm" onClick={() => irParaEstoque(d)} title="Dar entrada dos itens no estoque" data-testid={`fiscal-importar-${d.id}`}>
        <PackagePlus className="h-4 w-4" />Estoque
      </Button>
    )}
    {!d.resumo && <>
      <Button asChild size="icon" variant="ghost" className="h-8 w-8 text-neutro-500" title="Baixar XML">
        <a href={`/api/fiscal/documentos/${d.id}/xml?baixar=1`} aria-label="Baixar XML" data-testid={`fiscal-xml-${d.id}`}><FileCode2 className="h-4 w-4" /></a>
      </Button>
      <Button asChild size="icon" variant="ghost" className="h-8 w-8 text-neutro-500" title={d.tipo === "nfse" ? "PDF oficial da NFS-e" : "Imprimir / salvar em PDF"}>
        <a href={d.tipo === "nfse" ? `/api/fiscal/documentos/${d.id}/pdf` : `/api/fiscal/documentos/${d.id}/espelho`} target="_blank" rel="noreferrer" aria-label="PDF" data-testid={`fiscal-pdf-${d.id}`}>
          <Printer className="h-4 w-4" />
        </a>
      </Button>
    </>}
  </>;

  const filtrado = f.tipo !== TODOS || f.inicio || f.fim || f.situacao !== TODOS || f.busca.trim();
  return (
    <div>
      {dialogo}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="text-sm text-neutro-600 space-y-0.5" data-testid="fiscal-status">
          {erroSt && <EstadoErro erro={erroSt} onTentar={reloadSt} compacto />}
          {st && <>
            <div>CNPJ {fmtCnpj(st.cnpj)}</div>
            <div className="text-xs text-neutro-500">NF-e: última busca {quando(st.nfe.ultima)}{st.nfe.mensagem ? ` · ${st.nfe.mensagem}` : ""}</div>
            <div className="text-xs text-neutro-500">NFS-e: última busca {quando(st.nfse.ultima)}{st.nfse.mensagem ? ` · ${st.nfse.mensagem}` : ""}</div>
          </>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" title="Baixa um .zip com a planilha Excel e os XMLs das notas do filtro atual" data-testid="fiscal-exportar">
            <a href={`/api/fiscal/documentos-exportar.zip?${new URLSearchParams(params).toString()}`}><FileDown className="h-4 w-4 mr-2" />Exportar notas</a>
          </Button>
          {podeEditar && <BotaoBuscar proxima={st?.nfe?.proxima} buscando={buscando} onBuscar={buscar} />}
        </div>
      </div>

      {docs && <FunilNotas grupos={grupos} etapa={etapa} onEtapa={setEtapa} lote={lote} onPedirTodos={pedirTodos} onParar={() => { parar.current = true; }} />}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))_minmax(0,1.4fr)] mb-4 items-end">
        <Campo label="Tipo">
          <PillSelect rotulo="Tipo de nota" testid="fiscal-tipo" valor={f.tipo} onChange={set("tipo")}
            opcoes={[{ valor: TODOS, label: "Todas" }, { valor: "nfe", label: "NF-e" }, { valor: "nfse", label: "NFS-e" }]} />
        </Campo>
        <Campo label="Emissão de"><DateField value={f.inicio} onChange={set("inicio")} testid="fiscal-inicio" /></Campo>
        <Campo label="Até"><DateField value={f.fim} onChange={set("fim")} testid="fiscal-fim" /></Campo>
        <Campo label="Situação">
          <Select value={f.situacao} onValueChange={set("situacao")}>
            <SelectTrigger className="bg-card" data-testid="fiscal-situacao"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={TODOS}>Todas</SelectItem><SelectItem value="autorizada">Autorizadas</SelectItem><SelectItem value="cancelada">Canceladas</SelectItem></SelectContent>
          </Select>
        </Campo>
        <Campo label="Buscar">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutro-400" />
            <Input className="bg-card pl-8" value={f.busca} onChange={set("busca")} placeholder="Fornecedor, CNPJ, nº ou chave" data-testid="fiscal-busca" />
          </div>
        </Campo>
      </div>

      {error ? <EstadoErro erro={error} onTentar={reload} />
        : !docs ? <SkeletonLinhas n={6} colunas={5} />
        : lista.length === 0 ? (
          <div className="rounded-2xl border bg-card">
            {etapa ? (
              <EstadoVazio icone={FileSearch} titulo={`Nenhuma nota em "${ETAPAS.find((e) => e.valor === etapa)?.rotulo}"`} texto="Tudo em dia nesta etapa."
                acao={<Button variant="outline" size="sm" onClick={() => setEtapa(null)}>Ver todas</Button>} />
            ) : (
              <EstadoVazio icone={FileSearch} titulo="Nenhuma nota encontrada"
                texto={filtrado ? "Nada com esses filtros. Mude o período ou a busca." : podeEditar ? "Clique em Buscar notas novas para consultar a SEFAZ e o Ambiente Nacional da NFS-e." : "Ainda não há notas recebidas."} />
            )}
          </div>
        ) : (
          <ListaNotas lista={lista} novas={novas} onAbrir={(d) => setAbertaId(d.id)} acoes={acoes} />
        )}

      {docs && (
        <p className="text-xs text-neutro-500 mt-3" data-testid="fiscal-rodape">
          <Contador valor={lista.length} /> nota(s) · autorizadas somam <Contador valor={total} formato={brl} />
        </p>
      )}

      <PreviaNota d={aberta} onFechar={() => setAbertaId(null)} podeEditar={podeEditar} podeImportar={podeImportar}
        pedindo={pedindo} onPedirXml={pedirXml} onImportar={irParaEstoque} />
    </div>
  );
}
