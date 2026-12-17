const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const mesBR = (comp) => {
  if (!comp) return "";
  const [a, m] = comp.split("-");
  return `${MESES[Number(m) - 1]}/${a}`;
};

export const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};
