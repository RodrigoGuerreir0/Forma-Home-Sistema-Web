import { useEffect, useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { toast } from "sonner";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { EstadoErro } from "@/components/Estado";
import { useApi, useResource, errMsg } from "@/lib/api";
import { parseNFe, unidadeDoXml, fatorEmbalagem } from "@/lib/nfe";
import { useEdicao } from "@/lib/edicao";
import { entrada } from "@/lib/movimento";
import { NotaConferencia } from "@/telas/fiscal/importar/NotaConferencia";

export default function ImportarXml() {
  const api = useApi();
  const podeEditar = useEdicao();
  const inputRef = useRef(null);
  const { data: insumos, error: erroInsumos, reload } = useResource("/insumos");
  const [notas, setNotas] = useState([]);
  const [arrastando, setArrastando] = useState(false);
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

  // vindo de Fiscal > Notas recebidas: já abre a nota escolhida (só para quem edita: a leitura do XML grava)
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

  const soltar = (e) => {
    e.preventDefault();
    setArrastando(false);
    carregar(Array.from(e.dataTransfer.files));
  };

  return (
    <div>
      <div role="button" tabIndex={0}
        className={`relative rounded-2xl border-2 border-dashed mb-6 cursor-pointer transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400
          ${arrastando ? "border-brand-500 bg-brand-50 scale-[1.01]" : "border-neutro-300 bg-card hover:border-brand-300 hover:bg-brand-50/40"} ${notas.length ? "py-5" : "py-10"}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); if (!arrastando) setArrastando(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setArrastando(false); }}
        onDrop={soltar}
        data-testid="xml-dropzone"
      >
        <div className="flex flex-col items-center text-center px-4">
          <span className={`grid place-items-center rounded-2xl bg-brand-50 text-brand-700 transition-transform duration-300 ${notas.length ? "h-10 w-10" : "h-14 w-14"} ${arrastando ? "scale-110 -translate-y-1" : ""}`}>
            <FileUp className={notas.length ? "h-5 w-5" : "h-7 w-7"} />
          </span>
          <p className="mt-3 font-medium">{arrastando ? "Solte os arquivos para conferir" : notas.length ? "Adicionar mais XMLs" : "Clique ou arraste um ou vários arquivos XML de NF-e"}</p>
          <p className="text-sm text-neutro-500">Os arquivos são lidos no navegador</p>
          <input ref={inputRef} type="file" accept=".xml,text/xml" multiple className="hidden" data-testid="xml-file-input"
            onChange={(e) => { carregar(Array.from(e.target.files)); e.target.value = ""; }} />
        </div>
      </div>
      {erroInsumos && <div className="mb-6"><EstadoErro erro={erroInsumos} onTentar={reload} compacto /></div>}
      {!insumos && !erroInsumos && notas.length > 0 && <SkeletonLinhas n={3} />}
      <div className="space-y-6">
        {insumos && notas.map((n, i) => {
          const ent = entrada(i, { passo: 80, limite: 10, de: "bottom-4" });
          return (
            <div key={n.key} className={ent.className} style={ent.style}>
              <NotaConferencia nota={n} insumos={insumos}
                onUpdate={(nn) => setNotas((p) => p.map((x) => (x.key === n.key ? nn : x)))}
                onRemove={() => setNotas((p) => p.filter((x) => x.key !== n.key))}
                onConfirmed={() => {
                  setNotas((p) => p.filter((x) => x.key !== n.key));
                  reload();
                  const volta = new URLSearchParams(window.location.search).get("volta");
                  if (volta && volta.startsWith("/")) setTimeout(() => { window.location.href = volta; }, 1200);
                }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
