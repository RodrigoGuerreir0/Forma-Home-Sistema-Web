const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const mesBR = (comp) => {
  if (!comp) return "";
  const [a, m] = comp.split("-");
  return `${MESES[Number(m) - 1]}/${a}`;
};

// Paginação: ao trocar de página, rola suavemente até o topo da lista se ele saiu da tela.
export const rolandoAoTopo = (pag, ref) => ({
  ...pag,
  setPagina: (p) => {
    pag.setPagina(p);
    requestAnimationFrame(() => {
      const el = ref?.current;
      if (!el) return;
      const t = el.getBoundingClientRect().top;
      if (t < 64 || t > window.innerHeight - 80) el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  },
});

export const paraNumero = (t) => {
  const s = String(t ?? "").trim();
  if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s) || 0;
};
