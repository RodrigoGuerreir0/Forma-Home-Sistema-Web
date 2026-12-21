const semAcento = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export async function lerArquivo(file) {
  const buf = await file.arrayBuffer();
  let t = new TextDecoder("utf-8").decode(buf);
  if (t.includes("\uFFFD")) t = new TextDecoder("windows-1252").decode(buf);
  return t.replace(/^\uFEFF/, "");
}

function dividir(linha, d) {
  const out = [];
  let cur = "", q = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (q && linha[i + 1] === '"') { cur += '"'; i++; } else q = !q;
    } else if (c === d && !q) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

const contarFora = (linha, d) => dividir(linha, d).length - 1;

export function parseData(s) {
  const t = (s || "").trim().split(/[ T]/)[0];
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return valida(`${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
  }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/) || t.match(/^(\d{4})(\d{2})(\d{2})$/);
  return m ? valida(`${m[1]}-${m[2]}-${m[3]}`) : null;
}

function valida(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

export function parseValor(s) {
  let t = (s || "").toString().trim();
  if (!t) return null;
  let neg = /^-|-$|^\(.*\)$|\sD$|^D\s/i.test(t);
  t = t.replace(/R\$|\s|\(|\)|[CD]$/gi, "").replace(/^[-+]|[-+]$/g, "");
  if (!/^[\d.,]+$/.test(t)) return null;
  if (t.includes(",") && t.includes(".")) {
    t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    t = t.replace(/\./g, "");
  }
  const v = parseFloat(t);
  if (Number.isNaN(v)) return null;
  return neg ? -v : v;
}

const REGRAS = {
  data: /^(data|date|dt)|data_mov|data lanc/,
  descricao: /descri|histor|^lancamento$|^lancamentos$|^title$|^memo$|estabelecimento/,
  complemento: /detalh|complemento/,
  valor: /^(valor|amount|vlr|quantia)/,
  credito: /credito|^entrada/,
  debito: /debito|^saida/,
  indicador: /deb_cred|^d\/c$|^c\/d$|tipo lanc|^tipo$|natureza/,
  documento: /docto|documento|^doc|identificador|^nr_doc/,
};

export const CAMPOS = [
  ["data", "Data"], ["descricao", "Descrição"], ["complemento", "Complemento (opcional)"], ["valor", "Valor"],
  ["credito", "Crédito (se separado)"], ["debito", "Débito (se separado)"], ["indicador", "Indicador C/D (opcional)"],
  ["documento", "Documento (opcional)"],
];

function mapearCabecalho(cab) {
  const m = {};
  const n = cab.map(semAcento);
  for (const [campo, re] of Object.entries(REGRAS)) {
    const i = n.findIndex((h, idx) => re.test(h) && !/saldo/.test(h) && !Object.values(m).includes(idx));
    if (i >= 0) m[campo] = i;
  }
  return m;
}

function mapearSemCabecalho(linhas) {
  const amostra = linhas.slice(0, 20);
  const cols = Math.max(...amostra.map((l) => l.length));
  const score = (fn) => [...Array(cols).keys()].map((c) => amostra.filter((l) => fn(l[c])).length);
  const ds = score(parseData), vs = score((x) => parseValor(x) !== null && !parseData(x));
  const data = ds.indexOf(Math.max(...ds));
  const valor = vs.lastIndexOf(Math.max(...vs.filter((_, i) => i !== data)));
  const txt = score((x) => x && parseValor(x) === null && !parseData(x));
  const descricao = txt.indexOf(Math.max(...txt));
  return { data, descricao, valor };
}

export function analisarCSV(texto) {
  const brutas = texto.split(/\r?\n/).filter((l) => l.trim());
  const amostra = brutas.slice(0, 30);
  const delim = [";", ",", "\t"].map((d) => [d, amostra.reduce((s, l) => s + contarFora(l, d), 0)]).sort((a, b) => b[1] - a[1])[0][0];
  const linhas = brutas.map((l) => dividir(l, delim));
  let iCab = linhas.slice(0, 20).findIndex((l) => {
    const n = l.map(semAcento);
    return n.some((h) => REGRAS.data.test(h)) && n.some((h) => REGRAS.valor.test(h) || REGRAS.credito.test(h) || REGRAS.debito.test(h));
  });
  if (iCab >= 0) {
    const cab = linhas[iCab];
    return { colunas: cab.map((c, i) => c || `Coluna ${i + 1}`), linhas: linhas.slice(iCab + 1), mapa: mapearCabecalho(cab) };
  }
  const inicio = linhas.findIndex((l) => l.some(parseData));
  const dados = linhas.slice(Math.max(inicio, 0));
  const cols = Math.max(...dados.slice(0, 20).map((l) => l.length));
  return { colunas: [...Array(cols).keys()].map((i) => `Coluna ${i + 1}`), linhas: dados, mapa: mapearSemCabecalho(dados) };
}

const ehDebito = (s) => /^(d|deb|debito|saida|s)$/.test(semAcento(s));
const ehCredito = (s) => /^(c|cred|credito|entrada|e)$/.test(semAcento(s));

const ehLinhaDeSaldo = (desc) => {
  const s = semAcento(desc).replace(/\s+/g, " ");
  return /^s ?a ?l ?d ?o\b/.test(s) || /^sdo\b/.test(s) || /saldo (anterior|do dia|final|inicial|total|disponivel|em conta|bloqueado)/.test(s);
};

export function montarLancamentos(linhas, mapa) {
  const get = (l, k) => (mapa[k] !== undefined && mapa[k] !== null && mapa[k] >= 0 ? l[mapa[k]] ?? "" : "");
  const out = [];
  for (const l of linhas) {
    const data = parseData(get(l, "data"));
    if (!data) continue;
    let descricao = get(l, "descricao");
    const comp = get(l, "complemento");
    if (comp) descricao = descricao ? `${descricao} - ${comp}` : comp;
    if (ehLinhaDeSaldo(descricao)) continue;
    let valor = parseValor(get(l, "valor"));
    if (valor === null) {
      const c = parseValor(get(l, "credito"));
      const d = parseValor(get(l, "debito"));
      if (c) valor = Math.abs(c);
      else if (d) valor = -Math.abs(d);
    }
    const ind = get(l, "indicador");
    if (valor !== null && ind) {
      if (ehDebito(ind)) valor = -Math.abs(valor);
      else if (ehCredito(ind)) valor = Math.abs(valor);
    }
    if (!valor) continue;
    out.push({ data, descricao: descricao.trim(), documento: get(l, "documento"), valor: Math.round(valor * 100) / 100 });
  }
  return out;
}

// ---------- conta do extrato escolhida pelo próprio OFX ----------
const CHAVE_CONTAS_OFX = "financeiro_ofx_contas";
const CODIGOS = {
  "001": /brasil|^bb$/, "033": /santander/, "104": /caixa/, "237": /bradesco/, "260": /nubank|^nu$/, "341": /itau/,
  "077": /inter/, "336": /c6/, "756": /sicoob/, "748": /sicredi/, "323": /mercado ?pago/, "212": /original/, "655": /votorantim|bv/,
};
const soDigitos = (s) => String(s || "").replace(/\D/g, "").replace(/^0+/, "");
const chaveOfx = (ofx) => `${soDigitos(ofx.bankid) || semAcento(ofx.org)}|${soDigitos(ofx.conta)}`;

/**
 * Descobre a conta cadastrada do extrato OFX: 1) a que foi usada da última vez com este arquivo de banco/conta,
 * 2) a que tem o número da conta no nome, 3) a única conta corrente daquele banco. Devolve { id, motivo } ou null.
 */
export function contaDoOfx(ofx, contas) {
  if (!ofx || !contas?.length) return null;
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CONTAS_OFX) || "{}")[chaveOfx(ofx)];
    if (salvo && contas.some((c) => c.id === salvo)) return { id: salvo, motivo: "a mesma do último extrato deste arquivo" };
  } catch { /* sem memória */ }
  const num = soDigitos(ofx.conta);
  if (num.length >= 4) {
    const c = contas.filter((x) => soDigitos(x.nome).includes(num.slice(-Math.min(num.length, 8))));
    if (c.length === 1) return { id: c[0].id, motivo: `número da conta (${ofx.conta}) no nome` };
  }
  const re = CODIGOS[String(ofx.bankid || "").replace(/\D/g, "").padStart(3, "0").slice(-3)];
  const doBanco = contas.filter((x) => x.tipo !== "aplicacao" && ((re && re.test(semAcento(x.banco))) || (ofx.org && semAcento(x.banco) && semAcento(ofx.org).includes(semAcento(x.banco)))));
  if (doBanco.length === 1) return { id: doBanco[0].id, motivo: `única conta ${doBanco[0].banco}` };
  return null;
}

/** Lembra qual conta foi usada com este OFX (só no navegador). */
export function lembrarContaOfx(ofx, contaId) {
  if (!ofx || !contaId) return;
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE_CONTAS_OFX) || "{}");
    m[chaveOfx(ofx)] = contaId;
    localStorage.setItem(CHAVE_CONTAS_OFX, JSON.stringify(m));
  } catch { /* sem espaço: tudo bem */ }
}

// ---------- OFX (Open Financial Exchange) ----------
export const ehOFX = (texto, nome = "") => /\.ofx$/i.test(nome) || /<OFX>|OFXHEADER/i.test(texto.slice(0, 2000));

const campoOFX = (bloco, tag) => {
  // funciona com OFX antigo (SGML, sem tag de fechamento) e com OFX em XML
  const m = bloco.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, "i"));
  return m ? m[1].trim().replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">") : "";
};

const dataOFX = (s) => {
  const m = (s || "").match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
};

/** Lê um extrato OFX e devolve no mesmo formato do CSV (colunas, linhas e mapa já prontos). */
export function analisarOFX(texto) {
  const blocos = texto.split(/<STMTTRN>/i).slice(1).map((b) => b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0]);
  const linhas = blocos.map((b) => {
    const memo = campoOFX(b, "MEMO");
    const nome = campoOFX(b, "NAME") || campoOFX(b, "PAYEE");
    const desc = memo || nome || campoOFX(b, "TRNTYPE");
    const comp = memo && nome && !memo.toLowerCase().includes(nome.toLowerCase()) ? nome : "";
    const valor = campoOFX(b, "TRNAMT").replace(/\s/g, "");
    const doc = campoOFX(b, "CHECKNUM") || campoOFX(b, "REFNUM") || campoOFX(b, "FITID");
    return [dataOFX(campoOFX(b, "DTPOSTED") || campoOFX(b, "DTUSER")), desc, comp, valor, doc];
  }).filter((l) => l[0] && l[3]);
  const banco = campoOFX(texto, "ORG") || campoOFX(texto, "BANKID");
  const agencia = campoOFX(texto, "BRANCHID");
  const conta = campoOFX(texto, "ACCTID");
  const ini = dataOFX(campoOFX(texto, "DTSTART"));
  const fim = dataOFX(campoOFX(texto, "DTEND"));
  const bal = texto.split(/<LEDGERBAL>/i)[1] || "";
  const saldo = campoOFX(bal, "BALAMT");
  return {
    ofx: {
      banco, agencia, conta, inicio: ini, fim, saldo: saldo ? parseValor(saldo) : null,
      // para escolher a conta sozinho e conferir o saldo
      bankid: campoOFX(texto, "BANKID"), org: campoOFX(texto, "ORG"), saldo_em: dataOFX(campoOFX(bal, "DTASOF")),
    },
    colunas: ["Data", "Descrição", "Complemento", "Valor", "Documento"],
    linhas,
    mapa: { data: 0, descricao: 1, complemento: 2, valor: 3, documento: 4 },
  };
}
