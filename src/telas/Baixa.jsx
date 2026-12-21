import { useRef, useState } from "react";
import { AlertTriangle, Plus, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/DateField";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { PillSelect } from "@/components/PillSelect";
import { EstadoErro } from "@/components/Estado";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi, useResource, errMsg } from "@/lib/api";
import { brl, num, hojeISO } from "@/lib/format";
import { temConsumo, nomeConsumo, nomeCompra } from "@/lib/unidades";
import { useEdicao } from "@/lib/edicao";
import { DEVOLUCAO, paraNumero, calcularNecessidades, reservas, comDisponivel, custoLinhas } from "@/telas/baixa/calculo";
import { Previa } from "@/telas/baixa/Medidores";
import { EscolhaItem, Quantidade } from "@/telas/baixa/Escolha";
import { Carrinho } from "@/telas/baixa/Carrinho";
import { desfazer } from "@/telas/baixa/desfazer";

const NOMES_MOTIVO = { venda: "Venda", perda: "Perda", uso_interno: "Uso interno", ajuste: "Ajuste", [DEVOLUCAO]: "Devolução ao fornecedor" };
// pílula colorida de cada motivo (classes por extenso para o Tailwind)
const PILULA = {
  venda: { ativo: "bg-brand-600 shadow-sm", texto: "text-white" },
  perda: { ativo: "bg-red-600 shadow-sm", texto: "text-white" },
  uso_interno: { ativo: "bg-neutro-700 shadow-sm", texto: "text-white" },
  ajuste: { ativo: "bg-amber-500 shadow-sm", texto: "text-white" },
  devolucao: { ativo: "bg-argila-500 shadow-sm", texto: "text-white" },
};
const SUBTITULO = "Saída de insumos por venda, perda, uso interno ou ajuste";

const Campo = ({ label, children }) => (
  <div className="space-y-1.5"><Label className="text-xs text-neutro-600">{label}</Label>{children}</div>
);

export default function Baixa() {
  // a página inteira é um formulário de gravação: quem só vê recebe só o aviso
  if (!useEdicao()) return (
    <div>
      <PageHeader title="Baixa manual" subtitle={SUBTITULO} />
      <p className="text-sm text-neutro-600 rounded-md border bg-card px-4 py-3" data-testid="baixa-so-ver">Seu acesso a esta aba é só para visualizar. Para registrar baixas, peça a um administrador para liberar a edição.</p>
    </div>
  );
  return <BaixaTela />;
}

function BaixaTela() {
  const api = useApi();
  const { data: insumos, error: erroIns, reload: reloadIns } = useResource("/insumos");
  const { data: produtos, error: erroProd, reload: reloadProd } = useResource("/produtos");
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
  const [carrinho, setCarrinho] = useState([]);
  const [progresso, setProgresso] = useState(null);
  const seq = useRef(0);

  if (erroIns || erroProd) return (
    <div>
      <PageHeader title="Baixa manual" subtitle={SUBTITULO} />
      <EstadoErro erro={erroIns || erroProd} onTentar={() => { reloadIns(); reloadProd(); }} />
    </div>
  );
  if (!insumos || !produtos) return (
    <div>
      <PageHeader title="Baixa manual" subtitle={SUBTITULO} />
      <div className="grid gap-6 lg:grid-cols-2" data-testid="baixa-carregando">
        <div className="rounded-2xl border bg-card p-6 space-y-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
        <div className="rounded-2xl border bg-card p-6 space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
      </div>
    </div>
  );

  const reservado = reservas(carrinho);
  const insSel = alvo === "insumo" ? insumos.find((i) => i.id === alvoId) : null;
  const escolheUnidade = temConsumo(insSel);
  const qtdNum = Number(qtd) || 0;
  const qtdBase = qtdNum * (escolheUnidade && emCompra ? insSel.embalagem_qtd : 1);
  const linhas = comDisponivel(calcularNecessidades(alvo, alvoId, qtdBase, insumos, produtos), reservado);
  const faltas = linhas.filter((l) => l.falta);
  const semFicha = alvo === "produto" && alvoId && qtdNum > 0 && linhas.length === 0 && !(produtos.find((p) => p.id === alvoId)?.mao_de_obra > 0);
  const opcoes = alvo === "insumo" ? insumos : produtos;
  const prod = alvo === "produto" ? produtos.find((p) => p.id === alvoId) : null;
  const mao = prod?.mao_de_obra > 0 && qtdNum > 0 ? { qtd: qtdNum, valor: prod.mao_de_obra } : null;
  const corte = prod?.corte_isopor > 0 && qtdNum > 0 ? { qtd: qtdNum, valor: prod.corte_isopor } : null;
  const devolucao = alvo === "insumo" && motivo === DEVOLUCAO;
  const custoBaixa = custoLinhas(linhas);
  const valorTexto = valorReceber ?? (Math.round(custoBaixa * 100) / 100).toFixed(2).replace(".", ",");
  const consumo = insSel?.grupo === "uso_consumo";

  const preenchido = !!alvoId && qtdNum > 0;
  const atualValido = preenchido && (linhas.length > 0 || !!mao || !!corte) && faltas.length === 0 && !!data;
  const nRegistrar = carrinho.length + (atualValido ? 1 : 0);

  const opcoesMotivo = [
    ...(consumo ? [] : [{ valor: "venda", label: "Venda" }]),
    { valor: "perda", label: "Perda" },
    { valor: "uso_interno", label: consumo ? "Consumo" : "Uso interno" },
    { valor: "ajuste", label: "Ajuste" },
    ...(alvo === "insumo" ? [{ valor: "devolucao", label: "Devolução" }] : []),
  ].map((o) => ({ ...o, ...PILULA[o.valor] }));

  const itemAtual = () => {
    const alvoObj = alvo === "produto" ? prod : insSel;
    const un = alvo === "produto" ? "un" : escolheUnidade ? (emCompra ? nomeCompra(insSel) : nomeConsumo(insSel)) : insSel?.unidade || "";
    return {
      chave: `b${++seq.current}`, alvo, alvo_id: alvoId, nome: alvoObj?.nome || "", quantidade: qtdBase, qtdTexto: `${num(qtdNum)} ${un}`,
      motivo, motivoNome: consumo && motivo === "uso_interno" ? "Consumo / uso interno" : NOMES_MOTIVO[motivo], data,
      extra: devolucao ? { fornecedor, nf_origem: nfOrigem, valor_receber: paraNumero(valorTexto) } : {},
      consumo: Object.fromEntries(linhas.map((l) => [l.id, l.necessario])),
      custo: custoBaixa + (mao ? mao.qtd * mao.valor : 0) + (corte ? corte.qtd * corte.valor : 0),
    };
  };
  const limpar = () => {
    setQtd(""); setValorReceber(null);
    if (devolucao) { setFornecedor(""); setNfOrigem(""); }
  };
  const adicionar = () => { if (!atualValido) return; setCarrinho((c) => [...c, itemAtual()]); limpar(); };

  const desfazerAgora = async (sucessos) => {
    const id = toast.loading(sucessos.length === 1 ? "Desfazendo a baixa…" : `Desfazendo ${sucessos.length} baixas…`);
    try {
      const { ok, falhou } = await desfazer(api, sucessos);
      reloadIns(); reloadProd();
      if (!falhou) toast.success(ok === 1 ? "Baixa desfeita e estoque devolvido" : `${ok} baixas desfeitas e estoque devolvido`, { id });
      else toast.error(`${ok} desfeita(s); ${falhou} não encontrada(s). Exclua pela aba Movimentações.`, { id, duration: 8000 });
    } catch (e) {
      toast.error(errMsg(e), { id });
    }
  };

  // grava a lista inteira em sequência (a API aceita uma baixa por chamada); o que falha fica na lista com o erro
  const registrar = async () => {
    const lista = [...carrinho.map((i) => ({ ...i, erro: null })), ...(atualValido ? [itemAtual()] : [])];
    if (!lista.length) return;
    setSaving(true);
    setCarrinho(lista.slice(0, carrinho.length));
    const varias = lista.length > 1;
    if (varias) setProgresso({ feitos: 0, total: lista.length });
    const sucessos = [];
    const falhas = [];
    for (let k = 0; k < lista.length; k++) {
      const it = lista[k];
      try {
        const r = await api("post", "/baixas", { alvo: it.alvo, alvo_id: it.alvo_id, quantidade: it.quantidade, motivo: it.motivo, data: it.data, ...it.extra });
        sucessos.push({ item: it, r });
      } catch (e) {
        falhas.push({ ...it, erro: errMsg(e) });
      }
      if (varias) setProgresso({ feitos: k + 1, total: lista.length });
    }
    setCarrinho(falhas);
    setProgresso(null);
    setSaving(false);
    if (atualValido) limpar();
    reloadIns(); reloadProd();
    const acao = sucessos.length ? { action: { label: "Desfazer", onClick: () => desfazerAgora(sucessos) }, duration: 8000 } : {};
    const custo = sucessos.reduce((s, x) => s + Number(x.r?.custo_total || 0), 0);
    if (!falhas.length) {
      const dev = sucessos.some((x) => x.item.motivo === DEVOLUCAO) ? " · devolução a receber aguardando extrato" : "";
      toast.success(sucessos.length === 1 ? `Baixa registrada · custo ${brl(custo)}${dev}` : `${sucessos.length} baixas registradas · custo ${brl(custo)}${dev}`, acao);
    } else if (sucessos.length) {
      toast.warning(`${sucessos.length} de ${lista.length} baixas registradas. ${falhas.length} falharam e ficaram na lista.`, acao);
    } else {
      toast.error(lista.length === 1 ? falhas[0].erro : `Nenhuma das ${lista.length} baixas foi registrada. Veja os erros na lista.`);
    }
  };

  return (
    <div>
      <PageHeader title="Baixa manual" subtitle={SUBTITULO} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-none rounded-2xl animate-in fade-in slide-in-from-bottom-2 duration-500">
          <CardContent className="p-4 sm:p-6 space-y-4">
            <PillSelect rotulo="Baixar produto ou insumo" testid="baixa-tab" valor={alvo}
              opcoes={[{ valor: "produto", label: "Produto" }, { valor: "insumo", label: "Insumo" }]}
              onChange={(v) => { setAlvo(v); setAlvoId(""); setEmCompra(false); if (v === "produto" && motivo === DEVOLUCAO) setMotivo("venda"); }} />
            <Campo label={alvo === "produto" ? "Produto" : "Insumo"}>
              <EscolhaItem alvo={alvo} alvoId={alvoId} opcoes={opcoes} produtos={produtos} insumos={insumos} onEscolher={(v) => {
                setAlvoId(v); setValorReceber(null); setEmCompra(false);
                const ins = alvo === "insumo" ? insumos.find((i) => i.id === v) : null;
                if (ins && ins.grupo === "uso_consumo" && motivo === "venda") setMotivo("uso_interno");
              }} />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Quantidade">
                <Quantidade qtd={qtd} insSel={insSel} emCompra={emCompra}
                  onQtd={(v) => { setQtd(v); setValorReceber(null); }} onEmCompra={(v) => { setEmCompra(v); setValorReceber(null); }} />
              </Campo>
              <Campo label="Data"><DateField value={data} onChange={(v) => setData(v || hojeISO())} clearable={false} testid="baixa-data-input" /></Campo>
            </div>
            <Campo label="Motivo">
              <div data-testid="baixa-motivo-select">
                <PillSelect rotulo="Motivo da baixa" testid="baixa-motivo" tamanho="sm" opcoes={opcoesMotivo}
                  valor={motivo === DEVOLUCAO ? "devolucao" : motivo} onChange={(v) => setMotivo(v === "devolucao" ? DEVOLUCAO : v)} />
              </div>
            </Campo>
            {devolucao && (
              <div className="grid gap-4 sm:grid-cols-2 animate-in fade-in slide-in-from-top-2 duration-300" data-testid="baixa-devolucao-campos">
                <Campo label="Fornecedor (opcional)"><Input value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} data-testid="baixa-fornecedor-input" /></Campo>
                <Campo label="NF de origem da compra (opcional)"><Input value={nfOrigem} onChange={(e) => setNfOrigem(e.target.value)} data-testid="baixa-nf-origem-input" /></Campo>
                <Campo label="Valor a receber (R$)"><Input inputMode="decimal" value={valorTexto} onChange={(e) => setValorReceber(e.target.value)} data-testid="baixa-valor-receber-input" /></Campo>
              </div>
            )}
            {faltas.length > 0 && (
              <div className="flex gap-2 rounded-md bg-red-50 text-red-800 text-sm p-3 animate-in fade-in duration-300" data-testid="baixa-aviso-estoque">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Estoque insuficiente para: {faltas.map((f) => f.nome).join(", ")}. A baixa não pode deixar o estoque negativo{carrinho.length ? " (o estoque já desconta os itens da lista)" : ""}.</span>
              </div>
            )}
            {semFicha && <p className="text-sm text-amber-700">Este produto não tem ficha técnica cadastrada.</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" className="sm:flex-1" onClick={adicionar} disabled={saving || !atualValido} data-testid="baixa-adicionar-btn"
                title="Guarda esta baixa na lista e limpa o formulário para a próxima">
                <Plus className="h-4 w-4" />Adicionar outra
              </Button>
              <Button type="button" className="sm:flex-1" onClick={registrar} disabled={saving || nRegistrar === 0 || (preenchido && !atualValido)} data-testid="baixa-confirmar-btn">
                {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Registrando...</> : <><Check className="h-4 w-4" />{nRegistrar > 1 ? `Registrar ${nRegistrar} baixas` : "Registrar baixa"}</>}
              </Button>
            </div>
          </CardContent>
        </Card>
        <div className="space-y-4 lg:sticky lg:top-6 self-start">
          <Previa linhas={linhas} mao={mao} corte={corte} reservando={carrinho.length > 0 && linhas.length > 0} />
          <Carrinho itens={carrinho} progresso={progresso} onRemover={(k) => setCarrinho((c) => c.filter((i) => i.chave !== k))} />
        </div>
      </div>
    </div>
  );
}
