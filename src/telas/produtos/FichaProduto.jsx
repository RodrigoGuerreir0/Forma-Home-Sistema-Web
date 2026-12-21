"use client";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Check, ChevronLeft, Copy, Link2, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SelectBusca } from "@/components/ui/select-busca";
import { BarraAlteracoes } from "@/components/BarraAlteracoes";
import { Contador } from "@/components/Contador";
import { useApi, errMsg } from "@/lib/api";
import { brl } from "@/lib/format";
import { MOLA_SUAVE } from "@/lib/movimento";
import { nomeConsumo } from "@/lib/unidades";
import { BarraCmv } from "@/telas/produtos/BarraCmv";
import { Margem } from "@/telas/produtos/Margem";
import { CopiarPrevia } from "@/telas/produtos/CopiarPrevia";
import {
  brl4min, unidadesDe, menorDe, linhaInicial, novaChave, resumoFicha, estadoDe, mudancas, qtdTexto, textoValor,
  variacao, pctTexto, COR_MAO, COR_CORTE, corInsumo,
} from "@/telas/produtos/calculo";

const corDe = (l) => corInsumo(Number(String(l.k).slice(1)) || 0);

/** Uma linha editável da ficha técnica (insumo, quantidade, unidade e custo). */
function FichaLinha({ linha, idx, c, insumos, foco, onFoco, onChange, onRemove, parte }) {
  const opcoes = c.ins ? Object.keys(unidadesDe(c.ins)) : [];
  let info = "—";
  if (c.erro) info = <span className="text-red-700" data-testid={`ficha-aviso-${idx}`}>{c.erro}</span>;
  else if (c.semCusto) info = <span className="text-amber-700" data-testid={`ficha-aviso-${idx}`}>Insumo sem custo cadastrado</span>;
  else if (c.ins) info = <>{brl4min.format(c.custoUso)}/{c.uso} → <b className="font-semibold text-neutro-800">{brl(c.custo)}</b>{parte != null && <span className="text-neutro-400"> · {parte}%</span>}</>;
  const opcoesInsumo = insumos
    .filter((i) => (i.grupo || "producao") === "producao" || i.id === linha.insumo_id)
    .map((i) => [i.id, `${i.nome} (${nomeConsumo(i)})`]);
  const ativo = foco === linha.k;
  return (
    <div onMouseEnter={() => onFoco(linha.k)} onMouseLeave={() => onFoco(null)} data-testid={`ficha-linha-${idx}`}
      className={`grid grid-cols-[minmax(0,1fr)_88px_84px_36px] min-[1400px]:grid-cols-[minmax(0,1fr)_96px_92px_170px_36px] gap-x-2 gap-y-1 items-center rounded-lg border p-2 min-[1400px]:px-2 min-[1400px]:py-1 transition-colors duration-200 animate-in fade-in slide-in-from-left-3
        ${ativo ? "bg-brand-50/70 border-brand-100" : "min-[1400px]:border-transparent"}`}>
      <div className="min-w-0 flex items-center gap-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-sm transition-transform duration-200 ${corDe(linha)} ${ativo ? "scale-150" : ""}`} />
        <div className="min-w-0 flex-1">
          <SelectBusca value={linha.insumo_id} placeholder="Escolha o insumo" testid={`ficha-insumo-select-${idx}`} opcoes={opcoesInsumo}
            onChange={(v) => { const ni = insumos.find((i) => i.id === v); onChange({ ...linha, insumo_id: v, unidade_uso: ni ? menorDe(ni) : "" }); }} />
        </div>
      </div>
      <Input inputMode="decimal" value={linha.quantidade} placeholder="Qtd" className="tnum" onChange={(e) => onChange({ ...linha, quantidade: e.target.value })} data-testid={`ficha-qtd-input-${idx}`} />
      <div className="min-w-0">
        {opcoes.length > 1 ? (
          <Select value={c.uso} onValueChange={(v) => onChange({ ...linha, unidade_uso: v })}>
            <SelectTrigger className="px-2" data-testid={`ficha-unidade-select-${idx}`}><SelectValue /></SelectTrigger>
            <SelectContent>{opcoes.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
          </Select>
        ) : <span className="text-sm text-neutro-600 px-1" data-testid={`ficha-unidade-${idx}`}>{c.uso || ""}</span>}
      </div>
      <span className="order-last min-[1400px]:order-none col-span-4 min-[1400px]:col-span-1 text-left min-[1400px]:text-right text-xs tnum text-neutro-600 leading-tight" data-testid={`ficha-custo-${idx}`}>{info}</span>
      <Button variant="ghost" size="icon" className="text-neutro-400 hover:text-red-600" onClick={onRemove} title="Remover insumo" data-testid={`ficha-remover-${idx}`}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

/** Linha só de leitura (para quem só vê a aba). */
function LinhaLeitura({ cor, nome, qtd, custo, parte, ativo, onFoco, chave, testid }) {
  return (
    <div onMouseEnter={() => onFoco(chave)} onMouseLeave={() => onFoco(null)} data-testid={testid}
      className={`grid grid-cols-[minmax(0,1fr)_auto_96px] items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors ${ativo ? "bg-brand-50/70" : ""}`}>
      <span className="flex min-w-0 items-center gap-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-sm transition-transform ${cor} ${ativo ? "scale-150" : ""}`} />
        <span className="truncate text-neutro-800" title={nome}>{nome}</span>
      </span>
      <span className="text-neutro-500 tnum whitespace-nowrap">{qtd}</span>
      <span className="text-right tnum whitespace-nowrap">{brl(custo)}{parte != null && <span className="block text-[11px] text-neutro-400">{parte}%</span>}</span>
    </div>
  );
}

/**
 * Ficha do produto, à direita da lista: nome, SKUs, ficha técnica com o custo montando ao vivo, margem e composição.
 * Quem edita trabalha num rascunho com a barra de alterações (diff do CMV); quem só vê enxerga tudo em leitura.
 * produto = null é um produto novo (base: { nome, sku, _vincular } opcional).
 */
export function FichaProduto({ produto, base, insumos, corteGlobal, skus, produtos, podeEditar, tremer, onSujo, onSalvo, onDescartarNovo, onReplicar, onVoltar }) {
  const api = useApi();
  const novo = !produto;
  const [original] = useState(() => estadoDe(produto, novo ? [] : (skus || []).filter((x) => x.produto_id === produto.id).map((x) => x.codigo), insumos, corteGlobal));
  const [d, setD] = useState(() => (novo ? { ...original, nome: base?.nome || "", sku: base?.sku || "", codigos: base?._vincular ? [base._vincular] : [] } : original));
  const [foco, setFoco] = useState(null);
  const [copia, setCopia] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [novoCodigo, setNovoCodigo] = useState("");
  const ler = !podeEditar;

  const res = useMemo(() => resumoFicha(d, insumos), [d, insumos]);
  const res0 = useMemo(() => resumoFicha(original, insumos), [original, insumos]);
  const itens = useMemo(() => (ler ? [] : mudancas(original, d, insumos)), [ler, original, d, insumos]);
  const n = itens.length;
  const sujo = n > 0;
  const difCmv = !novo && Math.abs(res.cmv - res0.cmv) >= 0.005;
  const vCmv = variacao(res0.cmv, res.cmv);

  useEffect(() => { onSujo?.(sujo); }, [sujo, onSujo]);
  useEffect(() => () => onSujo?.(false), [onSujo]);

  const mexer = (fn) => setD((x) => ({ ...x, ...fn(x) }));
  const mudarLinha = (k, nl) => mexer((x) => ({ ficha: x.ficha.map((l) => (l.k === k ? nl : l)) }));
  const tirarLinha = (k) => { mexer((x) => ({ ficha: x.ficha.filter((l) => l.k !== k) })); setFoco(null); };
  const addLinha = () => mexer((x) => ({ ficha: [...x.ficha, { k: novaChave(), insumo_id: "", quantidade: "", unidade_uso: "" }] }));

  // prévia da cópia: como ficaria o rascunho com a ficha (e a mão de obra) do outro produto
  const copiaRascunho = useMemo(() => (copia ? { ...d, ficha: copia.ficha.map((f) => linhaInicial(f, insumos)), mao: textoValor(copia.mao_de_obra) } : null), [copia, d, insumos]);
  const cmvCopia = useMemo(() => (copiaRascunho ? resumoFicha(copiaRascunho, insumos).cmv : 0), [copiaRascunho, insumos]);
  const fichaAtualApi = d.ficha.map((l, i) => ({ l, c: res.calcs[i] })).filter((x) => x.l.insumo_id && x.c.ins)
    .map((x) => ({ insumo_id: x.l.insumo_id, insumo_nome: x.c.ins.nome, quantidade: x.c.qtdBase || 0, unidade_consumo: nomeConsumo(x.c.ins) }));

  const salvar = async () => {
    if (ler || salvando) return;
    if (!d.nome.trim()) return toast.error("Informe o nome do produto");
    const linhas = d.ficha.map((l, i) => ({ l, c: res.calcs[i] })).filter((x) => x.l.insumo_id);
    if (linhas.some((x) => x.c.erro)) return toast.error("Corrija a unidade incompatível na ficha técnica");
    if (linhas.some((x) => !(x.c.qtdBase > 0))) return toast.error("Informe quantidades maiores que zero na ficha técnica");
    const ids = linhas.map((x) => x.l.insumo_id);
    if (new Set(ids).size !== ids.length) return toast.error("Cada insumo pode aparecer só uma vez na ficha técnica");
    if (res.maoNum < 0) return toast.error("A mão de obra não pode ser negativa");
    setSalvando(true);
    try {
      if (res.usaIsopor && res.corteNum !== corteGlobal) await api("put", "/config/corte-isopor", { valor: res.corteNum });
      const body = { nome: d.nome, sku: d.sku, mao_de_obra: res.maoNum, ficha: linhas.map((x) => ({ insumo_id: x.l.insumo_id, quantidade: x.c.qtdBase })) };
      const salvo = await api(novo ? "post" : "put", novo ? "/produtos" : `/produtos/${produto.id}`, body);
      const pid = salvo?.id || produto.id;
      for (const c of d.codigos.filter((c) => !original.codigos.includes(c))) await api("put", `/estoque-vendas/skus/${encodeURIComponent(c)}`, { produto_id: pid });
      for (const c of original.codigos.filter((c) => !d.codigos.includes(c))) await api("put", `/estoque-vendas/skus/${encodeURIComponent(c)}`, { produto_id: null });
      toast.success(novo ? "Produto cadastrado" : "Produto atualizado");
      await onSalvo(pid); // a tela remonta a ficha com o que foi gravado
    } catch (e) {
      toast.error(errMsg(e));
      setSalvando(false);
    }
  };
  const desfazer = () => { setCopia(null); if (novo) onDescartarNovo(); else setD(original); };

  const total = res.cmv;
  const parteDe = (v) => (total > 0 && v > 0 ? Math.round((v / total) * 100) : null);
  const partes = [
    ...d.ficha.map((l, i) => ({ chave: l.k, rotulo: res.calcs[i].ins?.nome || "Insumo", valor: res.calcs[i].custo || 0, cor: corDe(l) })),
    { chave: "mao", rotulo: "Mão de obra", valor: res.maoNum, cor: COR_MAO },
    { chave: "corte", rotulo: "Corte do isopor", valor: res.custoCorte, cor: COR_CORTE },
  ];
  const opcoesSku = (skus || []).filter((x) => !d.codigos.includes(x.codigo) && (!x.produto_id || x.produto_id === produto?.id)).map((x) => [x.codigo, `${x.codigo} — ${x.descricao || ""}`]);
  const infoSku = (c) => (skus || []).find((x) => x.codigo === c);
  const itensBarra = difCmv ? [{ chave: "cmv", rotulo: "CMV unitário", de: brl(res0.cmv), para: `${brl(res.cmv)}${vCmv != null ? ` (${pctTexto(vCmv)})` : ""}`, piora: res.cmv > res0.cmv }, ...itens] : itens;

  return (
    <div className="space-y-4" data-testid="produto-dialog">
      <button type="button" onClick={onVoltar} className="lg:hidden flex items-center gap-1 text-sm font-medium text-brand-700" data-testid="voltar-lista">
        <ChevronLeft className="h-4 w-4" />Produtos
      </button>

      {/* cabeçalho: nome, SKU, CMV e a barra empilhada */}
      <div className="relative overflow-hidden rounded-3xl border bg-card p-4 sm:p-5 animate-in fade-in zoom-in-95 duration-500">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-300 opacity-20 blur-3xl" />
        <div className="relative flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1 basis-64">
            {ler ? (
              <>
                <h2 className="text-xl font-extrabold tracking-tight text-neutro-900" data-testid="produto-nome">{d.nome}</h2>
                <p className="text-sm font-mono text-neutro-500">{d.sku || "sem SKU interno"}</p>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
                <div className="space-y-1">
                  <Label className="text-xs text-neutro-500">{novo ? "Nome do produto novo" : "Nome"}</Label>
                  <Input value={d.nome} onChange={(e) => mexer(() => ({ nome: e.target.value }))} autoFocus={novo} placeholder="Ex.: Vaso Onda P" className="h-10 text-base font-semibold" data-testid="produto-nome-input" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutro-500">SKU interno</Label>
                  <Input value={d.sku} onChange={(e) => mexer(() => ({ sku: e.target.value }))} className="h-10 font-mono" data-testid="produto-sku-input" />
                </div>
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-neutro-500">CMV por unidade</div>
            <div className="text-[28px] leading-tight font-extrabold tracking-tight text-neutro-900" data-testid="produto-cmv-preview"><Contador valor={res.cmv} formato={brl} /></div>
            {difCmv && <div className="text-xs text-neutro-500 animate-in fade-in">era {brl(res0.cmv)} <span className={res.cmv > res0.cmv ? "text-red-700 font-semibold" : "text-green-700 font-semibold"}>{vCmv != null ? pctTexto(vCmv) : ""}</span></div>}
          </div>
        </div>
        <div className="relative mt-4">
          <BarraCmv partes={partes} foco={foco} onFoco={setFoco} testid="barra-cmv" />
        </div>
        {!ler && (
          <div className="relative mt-4 flex flex-wrap items-center justify-end gap-2">
            {novo ? (
              <>
                <Button variant="outline" size="sm" onClick={onDescartarNovo} data-testid="produto-cancelar-btn"><X className="h-4 w-4" />Cancelar</Button>
                <Button size="sm" onClick={salvar} disabled={salvando || !d.nome.trim()} data-testid="produto-salvar-btn"><Check className="h-4 w-4" />{salvando ? "Salvando..." : "Cadastrar produto"}</Button>
              </>
            ) : (
              <>
                {produto.ficha.length > 0 && (
                  <Button variant="outline" size="sm" onClick={() => onReplicar(produto)} disabled={sujo} title={sujo ? "Salve antes de replicar" : "Copiar esta ficha técnica para outros produtos"} data-testid={`replicar-produto-${produto.id}`}>
                    <Copy className="h-4 w-4" />Replicar ficha
                  </Button>
                )}
                {sujo && (
                  <>
                    <Button variant="ghost" size="sm" onClick={desfazer} className="animate-in fade-in zoom-in-95" data-testid="produto-cancelar-btn">Desfazer</Button>
                    <Button size="sm" onClick={salvar} disabled={salvando || !d.nome.trim()} className="animate-in fade-in zoom-in-95" data-testid="produto-salvar-btn"><Check className="h-4 w-4" />{salvando ? "Salvando..." : "Salvar"}</Button>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-4 min-[1800px]:grid-cols-[minmax(0,1fr)_280px] items-start">
        {/* ficha técnica */}
        <section className="rounded-2xl border bg-card p-3 sm:p-4 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500" data-testid="ficha-tecnica">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-neutro-900">Ficha técnica <span className="font-normal text-neutro-500">(por 1 unidade)</span></h3>
            {!ler && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-60">
                  <SelectBusca value="" placeholder="Copiar ficha de outro produto" testid="ficha-copiar-de"
                    opcoes={(produtos || []).filter((x) => x.id !== produto?.id && x.ficha.length).map((x) => [x.id, `${x.nome} (${x.ficha.length} insumos)`])}
                    onChange={(v) => setCopia((produtos || []).find((x) => x.id === v) || null)} />
                </div>
                <Button variant="outline" size="sm" onClick={addLinha} data-testid="ficha-adicionar-btn"><Plus className="h-4 w-4" />Adicionar insumo</Button>
              </div>
            )}
          </div>

          {copia && (
            <CopiarPrevia origem={copia} fichaAtual={fichaAtualApi} cmvAtual={res.cmv} cmvNovo={cmvCopia} maoAtual={res.maoNum}
              onCancelar={() => setCopia(null)}
              onAplicar={() => { setD(copiaRascunho); setCopia(null); toast.success(`Ficha de "${copia.nome}" copiada. Ajuste o que for diferente e salve.`); }} />
          )}

          {d.ficha.length === 0 && (
            <div className="rounded-xl border border-dashed px-4 py-6 text-center" data-testid="ficha-vazia">
              <p className="text-sm font-semibold text-neutro-700">Nenhum insumo na ficha técnica</p>
              <p className="text-xs text-neutro-500">{ler ? "Sem ficha, as vendas deste produto não dão baixa nos insumos." : "Adicione os insumos de 1 unidade ou copie a ficha de um produto parecido."}</p>
            </div>
          )}

          {ler ? (
            <div className="divide-y">
              {d.ficha.map((l, i) => {
                const c = res.calcs[i];
                return <LinhaLeitura key={l.k} chave={l.k} cor={corDe(l)} nome={c.ins?.nome || "Insumo removido"} qtd={c.ins ? `${qtdTexto(c.qtdUso)} ${c.uso}` : ""} custo={c.custo || 0}
                  parte={parteDe(c.custo)} ativo={foco === l.k} onFoco={setFoco} testid={`ficha-leitura-${i}`} />;
              })}
              <LinhaLeitura chave="mao" cor={COR_MAO} nome="Mão de obra de montagem" qtd="" custo={res.maoNum} parte={parteDe(res.maoNum)} ativo={foco === "mao"} onFoco={setFoco} testid="ficha-leitura-mao" />
              {res.usaIsopor && <LinhaLeitura chave="corte" cor={COR_CORTE} nome="Corte do isopor" qtd="" custo={res.custoCorte} parte={parteDe(res.custoCorte)} ativo={foco === "corte"} onFoco={setFoco} testid="ficha-leitura-corte" />}
            </div>
          ) : (
            <>
              {d.ficha.length > 0 && (
                <div className="hidden min-[1400px]:grid grid-cols-[minmax(0,1fr)_96px_92px_170px_36px] gap-x-2 text-xs text-neutro-500 px-2">
                  <span className="pl-[18px]">Insumo</span><span>Quantidade</span><span>Unidade</span><span className="text-right">Custo</span><span />
                </div>
              )}
              <div className="space-y-1.5 md:space-y-0.5">
                {d.ficha.map((l, idx) => (
                  <FichaLinha key={l.k} idx={idx} linha={l} c={res.calcs[idx]} insumos={insumos} foco={foco} onFoco={setFoco} parte={parteDe(res.calcs[idx].custo)}
                    onChange={(nl) => mudarLinha(l.k, nl)} onRemove={() => tirarLinha(l.k)} />
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 border-t pt-3">
                <div className={`space-y-1.5 rounded-lg p-1.5 -m-1.5 transition-colors ${foco === "mao" ? "bg-argila-50" : ""}`} onMouseEnter={() => setFoco("mao")} onMouseLeave={() => setFoco(null)}>
                  <Label className="flex items-center gap-2 text-xs text-neutro-600"><span className={`h-2.5 w-2.5 rounded-sm ${COR_MAO}`} />Mão de obra de montagem (R$ por unidade)</Label>
                  <Input inputMode="decimal" value={d.mao} onChange={(e) => mexer(() => ({ mao: e.target.value }))} placeholder="0,00" className="tnum" data-testid="produto-mao-de-obra-input" />
                  <p className="text-[11px] text-neutro-500 leading-snug">Os pagamentos ao montador vão no Financeiro com a categoria "Mão de obra – montagem".</p>
                </div>
                {res.usaIsopor && (
                  <div className={`space-y-1.5 rounded-lg p-1.5 -m-1.5 transition-colors animate-in fade-in ${foco === "corte" ? "bg-green-50" : ""}`} onMouseEnter={() => setFoco("corte")} onMouseLeave={() => setFoco(null)}>
                    <Label className="flex items-center gap-2 text-xs text-neutro-600"><span className={`h-2.5 w-2.5 rounded-sm ${COR_CORTE}`} />Corte do isopor (R$ por placa cortada)</Label>
                    <Input inputMode="decimal" value={d.corte} onChange={(e) => mexer(() => ({ corte: e.target.value }))} placeholder="10,00" className="tnum" data-testid="produto-corte-isopor-input" />
                    <p className="text-[11px] text-neutro-500 leading-snug">Valor único para todos os produtos com isopor. Por unidade: <b className="tnum" data-testid="produto-corte-preview">{brl(res.custoCorte)}</b></p>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* lado: margem, composição e SKUs */}
        <aside className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-500">
          {!novo && <Margem venda={produto.venda} cmv={res.cmv} cmvSalvo={res0.cmv} />}

          <div className="rounded-2xl border bg-card p-3 space-y-1.5 text-sm" data-testid="produto-composicao">
            {[["Insumos", "bg-brand-600", res.custoInsumos, null], ["Mão de obra", COR_MAO, res.maoNum, "mao"], ...(res.usaIsopor ? [["Corte do isopor", COR_CORTE, res.custoCorte, "corte"]] : [])].map(([t, cor, v, k]) => (
              <div key={t} className={`flex justify-between rounded px-1 -mx-1 transition-colors ${k && foco === k ? "bg-neutro-100" : ""}`}>
                <span className="flex items-center gap-2 text-neutro-600"><span className={`h-2 w-2 rounded-sm ${cor}`} />{t}</span>
                <Contador valor={v} formato={brl} />
              </div>
            ))}
            <div className="flex justify-between border-t pt-1.5 font-semibold"><span>CMV unitário</span><Contador valor={res.cmv} formato={brl} /></div>
          </div>

          <div className="rounded-2xl border bg-card p-3 space-y-2" data-testid="produto-skus">
            <div className="flex items-center gap-1.5 text-sm font-bold text-neutro-900"><Link2 className="h-4 w-4 text-neutro-400" />SKUs nas notas de venda</div>
            <p className="text-[11px] text-neutro-500 leading-snug">Cada venda destes códigos dá baixa nesta ficha técnica.</p>
            <div className="flex flex-wrap gap-1.5">
              {d.codigos.map((c) => {
                const novoCod = !original.codigos.includes(c);
                const s = infoSku(c);
                return (
                  <span key={c} title={s ? `${s.descricao || ""} · ${s.quantidade} un. em ${s.notas} nota(s)` : c}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs animate-in fade-in zoom-in-95 ${novoCod ? "border-green-200 bg-green-50 text-green-800" : "bg-neutro-50 text-neutro-700"}`}>
                    {c}
                    {!ler && <button type="button" onClick={() => mexer((x) => ({ codigos: x.codigos.filter((y) => y !== c) }))} className="text-neutro-400 hover:text-red-600" title="Desligar este SKU" data-testid={`produto-sku-remover-${c}`}><X className="h-3 w-3" /></button>}
                  </span>
                );
              })}
              {!d.codigos.length && <span className="text-xs text-amber-700">Nenhum SKU ligado.</span>}
            </div>
            {!ler && (
              <SelectBusca value={novoCodigo} placeholder="+ Ligar um SKU" testid="produto-add-sku" opcoes={opcoesSku}
                onChange={(v) => { if (v) mexer((x) => (x.codigos.includes(v) ? {} : { codigos: [...x.codigos, v] })); setNovoCodigo(""); }} />
            )}
          </div>
        </aside>
      </div>

      {!ler && (
        <>
          {/* diff do CMV logo acima da barra de alterações */}
          <div className={`fixed bottom-[88px] left-1/2 z-40 -translate-x-1/2 transition-all duration-500 ${sujo && difCmv ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}
            style={{ transitionTimingFunction: MOLA_SUAVE }} data-testid="cmv-diff" aria-hidden={!(sujo && difCmv)}>
            <div className="flex items-center gap-2 whitespace-nowrap rounded-full bg-white px-3.5 py-1.5 text-sm shadow-lg ring-1 ring-neutro-200">
              <span className="text-neutro-500">CMV</span>
              <span className="tnum text-neutro-500">{brl(res0.cmv)}</span>
              <ArrowRight className="h-3.5 w-3.5 text-neutro-400" />
              <b className="tnum text-neutro-900">{brl(res.cmv)}</b>
              {vCmv != null && <span className={`rounded-full px-1.5 text-xs font-semibold ${res.cmv > res0.cmv ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{pctTexto(vCmv)}</span>}
            </div>
          </div>
          <BarraAlteracoes n={n} itens={itensBarra} titulo={novo ? "Produto novo" : "O que vai mudar"} salvando={salvando} tremer={tremer}
            onDesfazer={desfazer} onSalvar={salvar} rotuloSalvar={novo ? "Cadastrar" : "Salvar"} testid="barra-produto" />
        </>
      )}
    </div>
  );
}
