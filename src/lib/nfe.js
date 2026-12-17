import { converter } from "@/lib/unidades";

const txt = (el, tag) => el?.getElementsByTagName(tag)[0]?.textContent?.trim() ?? "";
const n = (v) => parseFloat(v) || 0;

export function parseNFe(text) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("XML inválido");
  const inf = doc.getElementsByTagName("infNFe")[0];
  if (!inf) throw new Error("Arquivo não é uma NF-e");
  const ide = inf.getElementsByTagName("ide")[0];
  const emit = inf.getElementsByTagName("emit")[0];
  const tot = inf.getElementsByTagName("ICMSTot")[0];
  const chave = txt(doc, "chNFe") || (inf.getAttribute("Id") || "").replace(/^NFe/, "");
  if (!chave) throw new Error("Chave de acesso não encontrada");
  const itens = Array.from(inf.getElementsByTagName("det")).map((det) => {
    const p = det.getElementsByTagName("prod")[0];
    const v = (tag) => n(txt(det, tag));
    return {
      cProd: txt(p, "cProd"),
      xProd: txt(p, "xProd"),
      uCom: txt(p, "uCom"),
      qCom: n(txt(p, "qCom")),
      vUnCom: n(txt(p, "vUnCom")),
      vProd: n(txt(p, "vProd")),
      vAcrescimos: v("vFrete") + v("vSeg") + v("vOutro") - v("vDesc") + v("vIPI") + v("vICMSST") + v("vFCPST") + v("vIPIDevol"),
    };
  });
  return {
    chave_acesso: chave,
    numero: txt(ide, "nNF"),
    data_emissao: (txt(ide, "dhEmi") || txt(ide, "dEmi")).slice(0, 10),
    fornecedor: txt(emit, "xNome"),
    cnpj_fornecedor: txt(emit, "CNPJ") || txt(emit, "CPF"),
    valor_total: n(txt(tot, "vNF")),
    v_frete: n(txt(tot, "vFrete")),
    v_seg: n(txt(tot, "vSeg")),
    v_outro: n(txt(tot, "vOutro")),
    v_desc: n(txt(tot, "vDesc")),
    v_ipi: n(txt(tot, "vIPI")) + n(txt(tot, "vIPIDevol")),
    v_st: n(txt(tot, "vST")) + n(txt(tot, "vFCPST")),
    itens,
  };
}

// custo de cada item = valor do produto + frete/seguro/outras/IPI/ST do item − desconto;
// a diferença para o total da nota (vNF) é rateada pelo valor dos produtos, para fechar com o valor pago
export function custosRateados(nota) {
  const soma = nota.itens.reduce((s, i) => s + i.vProd, 0);
  const base = nota.itens.map((i) => i.vProd + (i.vAcrescimos || 0));
  const alvo = nota.valor_total > 0 ? nota.valor_total
    : soma + nota.v_frete + nota.v_seg + nota.v_outro - nota.v_desc + (nota.v_ipi || 0) + (nota.v_st || 0);
  const resto = alvo - base.reduce((s, b) => s + b, 0);
  return nota.itens.map((i, k) => Math.max(base[k] + resto * (soma > 0 ? i.vProd / soma : 1 / nota.itens.length), 0));
}

const UNIDADE_XML = { KG: "kg", G: "g", GR: "g", UN: "un", UND: "un", UNID: "un", PC: "un", PECA: "un", M: "m", MT: "m", CM: "cm", L: "l", LT: "l", ML: "ml" };
const EMBALAGEM_XML = new Set(["UN", "UND", "UNID", "PC", "PECA", "RL", "ROLO", "RO", "BOB", "PL", "PLC", "PLACA"]);

export const fatorEmbalagem = (uCom, insumo) =>
  insumo?.embalagem_qtd && EMBALAGEM_XML.has((uCom || "").toUpperCase()) ? insumo.embalagem_qtd : null;

export function sugerirFator(uCom, unidadeInsumo, insumo) {
  const up = (uCom || "").toUpperCase();
  const u = UNIDADE_XML[up];
  const emb = fatorEmbalagem(uCom, insumo);
  if (emb) return emb;
  if (!unidadeInsumo) return "";
  return converter(u, unidadeInsumo) ?? "";
}

export const unidadeDoXml = (uCom) => UNIDADE_XML[(uCom || "").toUpperCase()] || "un";
