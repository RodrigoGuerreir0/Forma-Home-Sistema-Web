import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Check, X, Shapes, Palette, Printer, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EstadoErro, EstadoVazio } from "@/components/Estado";
import { SkeletonCartoes } from "@/components/ui/skeleton";
import { Paginacao, usePaginacao } from "@/components/Paginacao";
import { useApi, useResource, errMsg } from "@/lib/api";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { Bolinha, useTopoAoPaginar } from "./comum";
import { situacaoDe } from "./impressoras-util";
import { PONTO } from "./CardImpressora";

const CORES_SUGERIDAS = ["#ffffff", "#111827", "#9ca3af", "#16a34a", "#86efac", "#2563eb", "#93c5fd", "#ec4899", "#f9a8d4", "#f59e0b", "#d6c3a3", "#7c3aed"];

/** Pergunta antes de excluir (antes era imediato). */
function ConfirmarExclusao({ alvo, titulo, texto, onConfirmar, onFechar }) {
  return (
    <AlertDialog open={!!alvo} onOpenChange={(o) => !o && onFechar()}>
      <AlertDialogContent data-testid="confirmar-exclusao">
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{texto}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="confirmar-exclusao-cancelar">Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirmar} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="confirmar-exclusao-ok">Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SeletorCor({ valor, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CORES_SUGERIDAS.map((h) => (
        <button key={h} type="button" onClick={() => onChange(h)} title={h}
          className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${valor === h ? "ring-2 ring-brand-600 ring-offset-1" : "border-neutro-300"}`} style={{ background: h }} />
      ))}
      <input type="color" value={valor || "#ffffff"} onChange={(e) => onChange(e.target.value)} className="h-6 w-7 cursor-pointer" title="Outra cor" />
    </div>
  );
}

const ROTULO = { modelos: "modelo", cores: "cor", impressoras: "impressora" };

/**
 * Lista de um cadastro. variante "cores" = amostras grandes; "impressoras" = com o estado ao vivo do painel.
 */
function Lista({ titulo, tabela, itens, campoAtivo, comCor, reload, ajuda, icone: Icone, variante, estados }) {
  const api = useApi();
  const podeEditar = useEdicao();
  const [novo, setNovo] = useState("");
  const [novoHex, setNovoHex] = useState("");
  const [editando, setEditando] = useState(null);
  const [excluir, setExcluir] = useState(null);
  const run = async (fn, msg) => { try { const r = await fn(); if (msg) toast.success(typeof msg === "function" ? msg(r) : msg); reload(); return true; } catch (e) { toast.error(errMsg(e)); return false; } };
  const criar = async () => {
    if (!novo.trim()) return;
    if (await run(() => api("post", `/producao/cadastros/${tabela}`, { nome: novo, hex: novoHex }), "Cadastrado")) { setNovo(""); setNovoHex(""); }
  };
  const salvar = async (i) => {
    if (await run(() => api("put", `/producao/cadastros/${tabela}/${i.id}`, { nome: editando.nome, hex: editando.hex ?? i.hex, ativo: i[campoAtivo] }), "Salvo")) setEditando(null);
  };
  const confirmarExclusao = () => {
    const i = excluir;
    setExcluir(null);
    run(() => api("delete", `/producao/cadastros/${tabela}/${i.id}`), (r) => (r.desativado ? "Já tem lançamentos: foi desativado em vez de excluído" : "Excluído"));
  };
  const alternar = (i, v) => run(() => api("put", `/producao/cadastros/${tabela}/${i.id}`, { nome: i.nome, hex: i.hex || "", ativo: v }));
  const ordenados = [...itens].sort((a, b) => Number(b[campoAtivo]) - Number(a[campoAtivo]) || a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
  // modelos e cores crescem com o uso: paginados. As impressoras são as 18 fixas da fábrica: lista inteira.
  const paginar = variante !== "impressoras";
  const pag = usePaginacao(ordenados, { chave: `prod.cad.${tabela}`, padrao: 25 });
  const exibidos = paginar ? pag.visiveis : ordenados;
  const topo = useTopoAoPaginar(pag.pagina);
  const rolagem = useRef(null);
  useEffect(() => { rolagem.current?.scrollTo?.({ top: 0 }); }, [pag.pagina, pag.tamanho]);

  const acoes = (i) => (
    <>
      <Switch checked={i[campoAtivo]} title={i[campoAtivo] ? "Ativo (aparece nos lançamentos)" : "Inativo"} disabled={!podeEditar} onCheckedChange={(v) => alternar(i, v)} />
      {podeEditar && <>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400" title="Renomear" onClick={() => setEditando({ id: i.id, nome: i.nome })} data-testid={`editar-${tabela}`}><Pencil className="h-3.5 w-3.5" /></Button>
        <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400 hover:text-red-600" title="Excluir" onClick={() => setExcluir(i)} data-testid={`excluir-${tabela}`}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </>}
    </>
  );

  const edicao = (i) => (
    <div className="space-y-2 animate-in fade-in duration-200">
      <div className="flex gap-1.5">
        <Input value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} onKeyDown={(e) => e.key === "Enter" && salvar(i)} className="h-8" autoFocus />
        <Button size="icon" className="h-8 w-8 shrink-0" onClick={() => salvar(i)} title="Salvar"><Check className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setEditando(null)} title="Cancelar"><X className="h-4 w-4" /></Button>
      </div>
      {comCor && <SeletorCor valor={editando.hex ?? i.hex} onChange={(h) => setEditando({ ...editando, hex: h })} />}
    </div>
  );

  return (
    <Card ref={topo} className="shadow-none min-w-0 scroll-mt-24" data-testid={`cadastro-${tabela}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">{Icone && <Icone className="h-4 w-4 text-neutro-400" />}{titulo}<span className="text-sm font-normal text-neutro-400 tnum">{itens.length}</span></CardTitle>
        {ajuda && <p className="text-xs text-neutro-500">{ajuda}</p>}
      </CardHeader>
      <CardContent className="space-y-3">
        {podeEditar && <div className="space-y-2">
          <div className="flex gap-2">
            {comCor && novo && <Bolinha hex={novoHex} className="h-9 w-9 rounded-lg animate-in zoom-in-50 duration-200" />}
            <Input value={novo} onChange={(e) => setNovo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && criar()} placeholder={`Novo(a) ${ROTULO[tabela]}`} data-testid={`novo-${tabela}`} />
            <Button onClick={criar} disabled={!novo.trim()} size="icon" title="Adicionar" data-testid={`add-${tabela}`}><Plus className="h-4 w-4" /></Button>
          </div>
          {comCor && novo && <SeletorCor valor={novoHex} onChange={setNovoHex} />}
        </div>}

        {!itens.length ? <EstadoVazio compacto icone={Icone} titulo="Nada cadastrado ainda" /> : variante === "cores" ? (
          <ul ref={rolagem} className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[460px] overflow-y-auto p-0.5">
            {exibidos.map((i, n) => {
              const e = entrada(n, { passo: 25, limite: 18 });
              return (
                <li key={i.id} className={`rounded-xl border p-2 ${editando?.id === i.id ? "col-span-2 sm:col-span-3" : ""} ${i[campoAtivo] ? "" : "opacity-50"} ${e.className}`} style={e.style} data-testid="cor-amostra">
                  {editando?.id === i.id ? edicao(i) : (
                    <>
                      <button type="button" disabled={!podeEditar} onClick={() => setEditando({ id: i.id, nome: i.nome })} title={podeEditar ? "Mudar nome ou cor" : i.nome}
                        className="block h-14 w-full rounded-lg border border-black/10 shadow-inner transition-transform hover:scale-[1.02] disabled:hover:scale-100" style={{ background: i.hex || "repeating-linear-gradient(45deg,#f4f4f5 0 6px,#fff 6px 12px)" }} />
                      <div className="mt-1.5 text-sm font-medium text-neutro-800 truncate" title={i.nome}>{i.nome}</div>
                      <div className="mt-1 flex items-center justify-between gap-1">{acoes(i)}</div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <ul ref={rolagem} className="divide-y max-h-[460px] overflow-y-auto">
            {exibidos.map((i) => {
              const s = variante === "impressoras" && estados?.get(i.id);
              return (
                <li key={i.id} className={`py-2 ${i[campoAtivo] ? "" : "opacity-50"}`}>
                  {editando?.id === i.id ? edicao(i) : (
                    <div className="flex items-center gap-2">
                      {comCor && <Bolinha hex={i.hex} className="h-3.5 w-3.5" />}
                      {s && <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${PONTO[s.chave]} ${s.chave === "imprimindo" ? "animate-pulse" : ""}`} title={s.rotulo} data-testid="estado-impressora" data-estado={s.chave} />}
                      <span className="flex-1 min-w-0 truncate text-sm">
                        {i.nome}
                        {s && <span className="ml-1.5 text-xs text-neutro-500">{s.rotulo}{s.progresso != null && s.chave === "imprimindo" ? ` · ${s.progresso}%` : ""}</span>}
                      </span>
                      {acoes(i)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {paginar && <Paginacao pag={pag} rotulo={tabela === "cores" ? "cores" : "modelos"} testid={`cadastro-${tabela}-paginacao`} className="sm:!flex-col sm:!items-start" />}
      </CardContent>

      <ConfirmarExclusao alvo={excluir} onFechar={() => setExcluir(null)} onConfirmar={confirmarExclusao}
        titulo={`Excluir ${ROTULO[tabela]} "${excluir?.nome || ""}"?`}
        texto={`Se já existir lançamento com ${tabela === "cores" ? "esta cor" : tabela === "impressoras" ? "esta impressora" : "este modelo"}, ele só é desativado (some das listas, mas o histórico continua).`} />
    </Card>
  );
}

/** Regras "arquivo de impressão -> modelo", criadas ao confirmar uma impressão com "Lembrar" no painel de impressoras. */
function RegrasImpressao() {
  const api = useApi();
  const podeEditar = useEdicao();
  const { data: regras, error, reload } = useResource("/producao/regras-impressao");
  const [excluir, setExcluir] = useState(null);
  const pag = usePaginacao(regras, { chave: "prod.cad.regras", padrao: 25 });
  const topo = useTopoAoPaginar(pag.pagina);
  if (error && !regras) return <EstadoErro compacto erro={error} onTentar={reload} />;
  if (!regras) return null;
  const apagar = async () => {
    const r = excluir;
    setExcluir(null);
    try { await api("post", `/producao/regras-impressao/${r.id}/apagar`); toast.success("Regra apagada: as próximas impressões deste arquivo vão pedir confirmação"); reload(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Card ref={topo} className="shadow-none min-w-0 scroll-mt-24" data-testid="regras-impressao">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-neutro-400" />Arquivos de impressão lembrados</CardTitle>
        <p className="text-xs text-neutro-500">Impressões destes arquivos entram na produção sozinhas. Para criar, marque “Lembrar” ao confirmar uma impressão na aba Impressoras.</p>
      </CardHeader>
      <CardContent>
        {!regras.length ? <EstadoVazio compacto icone={FileText} titulo="Nenhum arquivo lembrado ainda" /> : (
          <ul className="divide-y">
            {pag.visiveis.map((r) => (
              <li key={r.id} className="py-2 flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-0.5 text-sm">
                <span className="flex-1 min-w-0 truncate" title={r.titulo}>{r.titulo}</span>
                <span className="text-neutro-500 truncate sm:max-w-[45%] order-3 sm:order-none w-full sm:w-auto text-xs sm:text-sm">{r.quantidade}× {r.modelo} · {r.cor || "cor do filamento"}</span>
                {podeEditar && (
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-neutro-400 hover:text-red-600 shrink-0" title="Apagar regra" onClick={() => setExcluir(r)} data-testid="apagar-regra">
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <Paginacao pag={pag} rotulo="arquivos lembrados" testid="regras-paginacao" className="mt-1" />
      </CardContent>
      <ConfirmarExclusao alvo={excluir} onFechar={() => setExcluir(null)} onConfirmar={apagar}
        titulo="Esquecer este arquivo?" texto={`As próximas impressões de "${excluir?.titulo || ""}" vão voltar a pedir confirmação. O que já foi lançado não muda.`} />
    </Card>
  );
}

export default function Cadastros() {
  const { data, error, reload } = useResource("/producao/cadastros");
  // estado ao vivo das impressoras (se a pessoa não puder ver o painel, a lista só fica sem o estado)
  const { data: painel } = useResource("/producao/painel");
  if (error && !data) return <EstadoErro erro={error} onTentar={reload} />;
  if (!data) return <SkeletonCartoes n={3} />;
  const agora = Date.now();
  const estados = new Map((painel?.impressoras || []).map((i) => [i.id, { ...situacaoDe(i, agora), progresso: i.progresso }]));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Lista titulo="Modelos" tabela="modelos" itens={data.modelos} campoAtivo="ativo" reload={reload} icone={Shapes} ajuda="Ex.: Barril, Cilindro, Cone." />
        <Lista titulo="Cores" tabela="cores" itens={data.cores} campoAtivo="ativo" comCor reload={reload} icone={Palette} variante="cores" ajuda="Toque na amostra para mudar o nome ou a cor." />
        <Lista titulo="Impressoras" tabela="impressoras" itens={data.impressoras} campoAtivo="ativa" reload={reload} icone={Printer} variante="impressoras" estados={estados}
          ajuda="Já vêm 18 cadastradas. Renomeie como quiser. A bolinha mostra o estado agora." />
      </div>
      <RegrasImpressao />
    </div>
  );
}
