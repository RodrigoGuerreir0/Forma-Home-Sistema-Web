import { useState } from "react";
import { criarCategoria } from "@/lib/categorias";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SelectBusca } from "@/components/ui/select-busca";
import { DateField } from "@/components/DateField";
import { Campo } from "@/telas/financeiro/contas/ContaDialog";
import { paraNumero } from "@/telas/financeiro/cartoes/util";
import { useApi, errMsg } from "@/lib/api";

export const SEM = "__sem__";

/** Descrição padrão da conta a pagar criada a partir do boleto. */
export const descricaoBoleto = (boleto) => {
  const nome = boleto.beneficiario || boleto.banco || "Boleto";
  return `Boleto ${nome}${boleto.numero_nf ? ` – NF ${boleto.numero_nf}` : ""}${boleto.parcela && boleto.parcela !== "única" ? ` (${boleto.parcela})` : ""}`.slice(0, 255);
};

/** Lê um arquivo como data URL (base64), do jeito que a API de importação espera. */
export const lerDataUrl = (arquivo) => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(arquivo); });

/** Texto do aviso depois de importar. */
export const resumoImportacao = (r) => {
  const partes = [`${r.novos} novo${r.novos === 1 ? "" : "s"}`];
  if (r.completados) partes.push(`${r.completados} completado${r.completados === 1 ? "" : "s"} com a linha digitável`);
  if (r.repetidos) partes.push(`${r.repetidos} já estava${r.repetidos === 1 ? "" : "m"} na lista`);
  return `${r.encontrados} boleto(s) lidos: ${partes.join(", ")}`;
};

export function LancarDialog({ boleto, categorias, categoriaInicial, onClose, onSaved }) {
  const api = useApi();
  const nome = boleto.beneficiario || boleto.banco || "Boleto";
  const [f, setF] = useState({
    descricao: descricaoBoleto(boleto),
    fornecedor: nome,
    categoria_id: categoriaInicial || SEM,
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

export function ImportarDialog({ onClose, onSaved }) {
  const api = useApi();
  const [arquivo, setArquivo] = useState(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => {
    setEnviando(true);
    try {
      let body = { texto };
      if (arquivo) {
        body = { nome: arquivo.name, conteudo: await lerDataUrl(arquivo), texto };
      }
      const r = await api("post", "/boletos/importar", body);
      toast.success(resumoImportacao(r));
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

export function IncluirDialog({ onClose, onSaved }) {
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

