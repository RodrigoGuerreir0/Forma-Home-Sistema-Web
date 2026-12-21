import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { RefreshCw, FileCode2, Printer, PackagePlus, FileDown, AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DateField } from "@/components/DateField";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, dataBR } from "@/lib/format";
import { fmtCnpj } from "@/telas/fiscal/Certificado";
import { pedirXmlCompleto } from "@/lib/fiscal";
import { useEdicao } from "@/lib/edicao";
import { useSessao } from "@/lib/sessao";
import { podeEditar as podeEditarAba } from "@/lib/permissoes";

const TODOS = "__todos__";
const Campo = ({ label, children }) => <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>;
const quando = (iso) => (iso ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "nunca");

function Situacao({ d }) {
  return (
    <div className="flex flex-wrap gap-1">
      {d.situacao === "cancelada" ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Cancelada</Badge>
        : d.situacao === "denegada" ? <Badge variant="outline" className="bg-red-50 text-red-800 border-red-200">Denegada</Badge>
        : <Badge variant="outline" className="bg-neutro-50 text-neutro-700 border-neutro-200">Autorizada</Badge>}
      {d.tipo === "nfe" && d.resumo && <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200" title="A SEFAZ só liberou o resumo. Peça o XML completo.">Só resumo</Badge>}
      {d.importada && <Badge variant="outline" className="bg-green-50 text-green-800 border-green-200">No estoque</Badge>}
    </div>
  );
}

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
  const { data: docs, reload } = useResource("/fiscal/documentos", params);
  const { data: st, reload: reloadSt } = useResource("/fiscal/status");
  const [buscando, setBuscando] = useState(false);
  const [pedindo, setPedindo] = useState(null);

  const buscar = async () => {
    setBuscando(true);
    try {
      const r = await api("post", "/fiscal/sincronizar", null, null, { timeout: 600000 });
      r.mensagens.forEach((m) => (/erro|recusou|não|aguardar|indispon/i.test(m) ? toast.warning(m, { duration: 9000 }) : toast.success(m)));
      reload(); reloadSt();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBuscando(false);
    }
  };

  const pedirXml = async (d) => {
    setPedindo(d.id);
    if (await pedirXmlCompleto(api, d.id)) { reload(); reloadSt(); }
    setPedindo(null);
  };

  if (st && !st.certificado) {
    return (
      <Card className="shadow-none p-6 max-w-2xl" data-testid="fiscal-sem-cert">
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

  const lista = docs || [];
  const total = lista.filter((d) => d.situacao === "autorizada").reduce((s, d) => s + d.valor, 0);
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="text-sm text-neutro-600 space-y-0.5" data-testid="fiscal-status">
          {st && <>
            <div>CNPJ {fmtCnpj(st.cnpj)}</div>
            <div className="text-xs text-neutro-500">NF-e: última busca {quando(st.nfe.ultima)}{st.nfe.mensagem ? ` · ${st.nfe.mensagem}` : ""}</div>
            <div className="text-xs text-neutro-500">NFS-e: última busca {quando(st.nfse.ultima)}{st.nfse.mensagem ? ` · ${st.nfse.mensagem}` : ""}</div>
          </>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" title="Baixa um .zip com a planilha Excel e os XMLs das notas do filtro atual" data-testid="fiscal-exportar">
            <a href={`/api/fiscal/documentos-exportar.zip?${new URLSearchParams(params).toString()}`}><FileDown className="h-4 w-4 mr-2" />Exportar notas</a>
          </Button>
          {podeEditar && <Button onClick={buscar} disabled={buscando} data-testid="fiscal-buscar">
            {buscando ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}{buscando ? "Buscando na SEFAZ..." : "Buscar notas novas"}
          </Button>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 mb-4">
        <Campo label="Tipo">
          <Select value={f.tipo} onValueChange={set("tipo")}>
            <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={TODOS}>NF-e e NFS-e</SelectItem><SelectItem value="nfe">NF-e (produtos)</SelectItem><SelectItem value="nfse">NFS-e (serviços)</SelectItem></SelectContent>
          </Select>
        </Campo>
        <Campo label="Emissão de"><DateField value={f.inicio} onChange={set("inicio")} testid="fiscal-inicio" /></Campo>
        <Campo label="Até"><DateField value={f.fim} onChange={set("fim")} testid="fiscal-fim" /></Campo>
        <Campo label="Situação">
          <Select value={f.situacao} onValueChange={set("situacao")}>
            <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value={TODOS}>Todas</SelectItem><SelectItem value="autorizada">Autorizadas</SelectItem><SelectItem value="cancelada">Canceladas</SelectItem></SelectContent>
          </Select>
        </Campo>
        <Campo label="Buscar"><Input className="bg-card" value={f.busca} onChange={set("busca")} placeholder="Fornecedor, CNPJ, nº ou chave" /></Campo>
      </div>
      <Card className="shadow-none overflow-x-auto">
        <Table className="table-fixed min-w-[820px]" data-testid="fiscal-tabela">
          <TableHeader>
            <TableRow className="bg-neutro-50">
              <TableHead className="w-[96px]">Emissão</TableHead><TableHead className="w-[110px]">Nota</TableHead><TableHead>Emitente</TableHead>
              <TableHead className="w-[120px] text-right">Valor</TableHead><TableHead className="w-[150px]">Situação</TableHead><TableHead className="w-[250px] text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs && lista.length === 0 && (
              <TableRow><TableCell colSpan={6} className="text-center text-sm text-neutro-500 py-10">Nenhuma nota encontrada.{podeEditar && <> Clique em <b>Buscar notas novas</b> para consultar a SEFAZ e o Ambiente Nacional da NFS-e.</>}</TableCell></TableRow>
            )}
            {lista.map((d) => (
              <TableRow key={d.id} className={d.situacao === "cancelada" ? "opacity-60" : ""} data-testid={`fiscal-doc-${d.id}`}>
                <TableCell className="tnum">{dataBR(d.data_emissao)}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={d.tipo === "nfe" ? "bg-brand-50 text-brand-800 border-brand-200" : "bg-argila-50 text-argila-800 border-argila-200"}>{d.tipo === "nfe" ? "NF-e" : "NFS-e"}</Badge>
                  <div className="text-sm tnum mt-0.5">nº {d.numero || "—"}</div>
                </TableCell>
                <TableCell className="min-w-0">
                  <div className="text-sm font-medium truncate" title={d.emitente_nome}>{d.emitente_nome || "—"}</div>
                  <div className="text-xs text-neutro-500">{fmtCnpj(d.emitente_cnpj)}</div>
                  {d.descricao && <div className="text-xs text-neutro-500 truncate" title={d.descricao}>{d.descricao}</div>}
                </TableCell>
                <TableCell className="text-right tnum">{brl(d.valor)}</TableCell>
                <TableCell><Situacao d={d} /></TableCell>
                <TableCell className="text-right">
                  <div className="flex flex-wrap justify-end gap-1">
                    {podeEditar && d.tipo === "nfe" && d.resumo && (
                      <Button size="sm" variant="outline" disabled={pedindo === d.id} onClick={() => pedirXml(d)} title="Registra a Ciência da Operação na SEFAZ e baixa o XML completo" data-testid={`fiscal-pedir-${d.id}`}>
                        {pedindo === d.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4 mr-1" />}Pedir XML completo
                      </Button>
                    )}
                    {!d.resumo && <>
                      <Button asChild size="sm" variant="ghost" className="px-2" title="Baixar XML">
                        <a href={`/api/fiscal/documentos/${d.id}/xml?baixar=1`}><FileCode2 className="h-4 w-4 mr-1" />XML</a>
                      </Button>
                      <Button asChild size="sm" variant="ghost" className="px-2" title={d.tipo === "nfse" ? "PDF oficial da NFS-e" : "Imprimir / salvar em PDF"}>
                        <a href={d.tipo === "nfse" ? `/api/fiscal/documentos/${d.id}/pdf` : `/api/fiscal/documentos/${d.id}/espelho`} target="_blank" rel="noreferrer">
                          <Printer className="h-4 w-4 mr-1" />PDF
                        </a>
                      </Button>
                    </>}
                    {podeImportar && d.tipo === "nfe" && !d.resumo && !d.importada && d.situacao === "autorizada" && (
                      <Button size="sm" onClick={() => router.push(`/fiscal/importar-xml?doc=${d.id}`)} title="Dar entrada dos itens no estoque" data-testid={`fiscal-importar-${d.id}`}>
                        <PackagePlus className="h-4 w-4 mr-1" />Estoque
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <p className="text-xs text-neutro-500 mt-2">{lista.length} nota(s) · autorizadas somam {brl(total)}</p>
    </div>
  );
}
