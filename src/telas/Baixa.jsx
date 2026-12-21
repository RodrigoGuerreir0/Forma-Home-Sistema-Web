import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, num, hojeISO } from "@/lib/format";
import { temConsumo, nomeConsumo, nomeCompra, consumoTexto, compraTexto } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";

const MOTIVOS_BAIXA = [["venda", "Venda"], ["perda", "Perda"], ["uso_interno", "Uso interno"], ["ajuste", "Ajuste"]];
const DEVOLUCAO = "devolucao_fornecedor";
const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};

const Campo = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

function calcularNecessidades(alvo, alvoId, qtd, insumos, produtos) {
  if (!alvoId || !(qtd > 0)) return [];
  if (alvo === "insumo") {
    const i = insumos.find((x) => x.id === alvoId);
    return i ? [{ ...i, necessario: qtd }] : [];
  }
  const p = produtos.find((x) => x.id === alvoId);
  return (p?.ficha || []).map((f) => ({ ...insumos.find((i) => i.id === f.insumo_id), necessario: f.quantidade * qtd }));
}

const QtdLinha = ({ l }) => (temConsumo(l)
  ? <>{consumoTexto(l, l.necessario)} = {compraTexto(l, l.necessario)} · estoque {consumoTexto(l, l.estoque_atual)}</>
  : <>{num(l.necessario)} {l.unidade} de {num(l.estoque_atual)}</>);

const Previa = ({ linhas, mao, corte }) => {
  const total = linhas.reduce((s, l) => s + l.necessario * l.custo_medio, 0) + (mao ? mao.qtd * mao.valor : 0) + (corte ? corte.qtd * corte.valor : 0);
  return (
  <Card className="shadow-none">
    <CardHeader className="pb-2"><CardTitle className="text-base">Prévia da baixa</CardTitle></CardHeader>
    <CardContent className="space-y-2" data-testid="baixa-previa">
      {linhas.length === 0 && !mao && <p className="text-sm text-neutro-500">Selecione o item e a quantidade.</p>}
      {linhas.map((l) => {
        const falta = l.necessario > l.estoque_atual + 1e-9;
        return (
          <div key={l.id} className={`flex justify-between text-sm rounded-md px-3 py-2 ${falta ? "bg-red-50 text-red-800" : "bg-neutro-50"}`}>
            <span>{l.nome}</span>
            <span className="tnum" data-testid={`baixa-previa-qtd-${l.id}`}><QtdLinha l={l} /> · {brl(l.necessario * l.custo_medio)}</span>
          </div>
        );
      })}
      {mao && (
        <div className="flex justify-between text-sm rounded-md px-3 py-2 bg-neutro-50" data-testid="baixa-mao-de-obra">
          <span>Mão de obra – montagem</span>
          <span className="tnum">{num(mao.qtd)} un × {brl(mao.valor)} · {brl(mao.qtd * mao.valor)}</span>
        </div>
      )}
      {corte && (
        <div className="flex justify-between text-sm rounded-md px-3 py-2 bg-neutro-50" data-testid="baixa-corte-isopor">
          <span>Corte do isopor</span>
          <span className="tnum">{num(corte.qtd)} un × {brl(corte.valor)} · {brl(corte.qtd * corte.valor)}</span>
        </div>
      )}
      {(linhas.length > 0 || mao || corte) && (
        <div className="flex justify-between pt-2 border-t text-sm font-medium">
          <span>Custo total (estimado; o sistema calcula pelo PEPS, notas mais antigas primeiro{mao ? " + mão de obra" : ""})</span>
          <span className="tnum" data-testid="baixa-custo-total">{brl(total)}</span>
        </div>
      )}
    </CardContent>
  </Card>
  );
};

export default function Baixa() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: insumos, reload: reloadIns } = useResource("/insumos");
  const { data: produtos, reload: reloadProd } = useResource("/produtos");
  const [alvo, setAlvo] = useState("produto");
  const [alvoId, setAlvoId] = useState("");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("venda");
  const [data, setData] = useState(hojeISO());
  const [saving, setSaving] = useState(false);
  const [fornecedor, setFornecedor] = useState("");
  const [nfOrigem, setNfOrigem] = useState("");
  const [valorReceber, setValorReceber] = useState(null);
  const [emCompra, setEmCompra] = useState(false);
  // a página inteira é um formulário de gravação: quem só vê recebe só o aviso
  if (!podeEditar) return (
    <div>
      <PageHeader title="Baixa manual" subtitle="Saída de insumos por venda, perda, uso interno ou ajuste" />
      <p className="text-sm text-neutro-600 rounded-md border bg-card px-4 py-3" data-testid="baixa-so-ver">Seu acesso a esta aba é só para visualizar. Para registrar baixas, peça a um administrador para liberar a edição.</p>
    </div>
  );
  if (!insumos || !produtos) return <p className="text-sm text-neutro-500">Carregando...</p>;

  const insSel = alvo === "insumo" ? insumos.find((i) => i.id === alvoId) : null;
  const escolheUnidade = temConsumo(insSel);
  const qtdBase = Number(qtd) * (escolheUnidade && emCompra ? insSel.embalagem_qtd : 1);
  const linhas = calcularNecessidades(alvo, alvoId, qtdBase, insumos, produtos);
  const faltas = linhas.filter((l) => l.necessario > l.estoque_atual + 1e-9);
  const semFicha = alvo === "produto" && alvoId && Number(qtd) > 0 && linhas.length === 0 && !(produtos.find((p) => p.id === alvoId)?.mao_de_obra > 0);
  const opcoes = alvo === "insumo" ? insumos : produtos;
  const prod = alvo === "produto" ? produtos.find((p) => p.id === alvoId) : null;
  const mao = prod?.mao_de_obra > 0 && Number(qtd) > 0 ? { qtd: Number(qtd), valor: prod.mao_de_obra } : null;
  const corte = prod?.corte_isopor > 0 && Number(qtd) > 0 ? { qtd: Number(qtd), valor: prod.corte_isopor } : null;
  const devolucao = alvo === "insumo" && motivo === DEVOLUCAO;
  const custoBaixa = linhas.reduce((s, l) => s + l.necessario * l.custo_medio, 0);
  const valorTexto = valorReceber ?? (Math.round(custoBaixa * 100) / 100).toFixed(2).replace(".", ",");

  const enviar = async () => {
    setSaving(true);
    try {
      const extra = devolucao ? { fornecedor, nf_origem: nfOrigem, valor_receber: paraNumero(valorTexto) } : {};
      const r = await api("post", "/baixas", { alvo, alvo_id: alvoId, quantidade: qtdBase, motivo, data, ...extra });
      toast.success(`Baixa registrada · custo ${brl(r.custo_total)}${devolucao ? " · devolução a receber aguardando extrato" : ""}`);
      setQtd("");
      if (devolucao) { setFornecedor(""); setNfOrigem(""); setValorReceber(null); }
      reloadIns();
      reloadProd();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Baixa manual" subtitle="Saída de insumos por venda, perda, uso interno ou ajuste" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardContent className="p-6 space-y-4">
            <Tabs value={alvo} onValueChange={(v) => { setAlvo(v); setAlvoId(""); if (v === "produto" && motivo === DEVOLUCAO) setMotivo("venda"); }}>
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="produto" data-testid="baixa-tab-produto">Produto</TabsTrigger>
                <TabsTrigger value="insumo" data-testid="baixa-tab-insumo">Insumo</TabsTrigger>
              </TabsList>
            </Tabs>
            <Campo label={alvo === "produto" ? "Produto" : "Insumo"}>
              <Select value={alvoId} onValueChange={(v) => {
                setAlvoId(v); setValorReceber(null); setEmCompra(false);
                const ins = alvo === "insumo" ? insumos.find((i) => i.id === v) : null;
                if (ins && ins.grupo === "uso_consumo" && motivo === "venda") setMotivo("uso_interno");
              }}>
                <SelectTrigger data-testid="baixa-alvo-select"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {opcoes.map((o) => <SelectItem key={o.id} value={o.id}>{o.nome}{o.unidade ? ` (${nomeConsumo(o)})` : o.sku ? ` · ${o.sku}` : ""}{o.grupo === "uso_consumo" ? " · uso e consumo" : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </Campo>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Quantidade">
                <div className="flex gap-2">
                  <Input type="number" step="any" min="0" value={qtd} onChange={(e) => { setQtd(e.target.value); setValorReceber(null); }} data-testid="baixa-qtd-input" />
                  {escolheUnidade && (
                    <Select value={emCompra ? "compra" : "consumo"} onValueChange={(v) => { setEmCompra(v === "compra"); setValorReceber(null); }}>
                      <SelectTrigger className="w-32 shrink-0" data-testid="baixa-unidade-select"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="consumo">{nomeConsumo(insSel)}</SelectItem>
                        <SelectItem value="compra">{nomeCompra(insSel)}</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </Campo>
              <Campo label="Data"><DateField value={data} onChange={(v) => setData(v || hojeISO())} clearable={false} testid="baixa-data-input" /></Campo>
            </div>
            <Campo label="Motivo">
              <Select value={motivo} onValueChange={setMotivo}>
                <SelectTrigger data-testid="baixa-motivo-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MOTIVOS_BAIXA.filter(([v]) => !(insSel?.grupo === "uso_consumo" && v === "venda"))
                    .map(([v, l]) => <SelectItem key={v} value={v}>{insSel?.grupo === "uso_consumo" && v === "uso_interno" ? "Consumo / uso interno" : l}</SelectItem>)}
                  {alvo === "insumo" && <SelectItem value={DEVOLUCAO} data-testid="baixa-motivo-devolucao">Devolução ao fornecedor</SelectItem>}
                </SelectContent>
              </Select>
            </Campo>
            {devolucao && (
              <div className="grid grid-cols-2 gap-4" data-testid="baixa-devolucao-campos">
                <Campo label="Fornecedor (opcional)"><Input value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} data-testid="baixa-fornecedor-input" /></Campo>
                <Campo label="NF de origem da compra (opcional)"><Input value={nfOrigem} onChange={(e) => setNfOrigem(e.target.value)} data-testid="baixa-nf-origem-input" /></Campo>
                <Campo label="Valor a receber (R$)"><Input inputMode="decimal" value={valorTexto} onChange={(e) => setValorReceber(e.target.value)} data-testid="baixa-valor-receber-input" /></Campo>
              </div>
            )}
            {faltas.length > 0 && (
              <div className="flex gap-2 rounded-md bg-red-50 text-red-800 text-sm p-3" data-testid="baixa-aviso-estoque">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Estoque insuficiente para: {faltas.map((f) => f.nome).join(", ")}. A baixa não pode deixar o estoque negativo.</span>
              </div>
            )}
            {semFicha && <p className="text-sm text-amber-700">Este produto não tem ficha técnica cadastrada.</p>}
            <Button className="w-full" onClick={enviar} disabled={saving || (linhas.length === 0 && !mao && !corte) || faltas.length > 0 || !data} data-testid="baixa-confirmar-btn">
              {saving ? "Registrando..." : "Registrar baixa"}
            </Button>
          </CardContent>
        </Card>
        <Previa linhas={linhas} mao={mao} corte={corte} />
      </div>
    </div>
  );
}
