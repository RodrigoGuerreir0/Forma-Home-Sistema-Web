// Permite arrastar as janelas (Dialog / AlertDialog) pela barra de cima.
// A posição é guardada no próprio elemento: ao fechar e abrir de novo, a janela volta ao centro.

const INTERATIVOS =
  'input,textarea,select,button,a,label,[role="combobox"],[role="button"],[role="tab"],[role="checkbox"],[role="switch"],[role="listbox"],[role="option"],[contenteditable="true"],[data-nao-arrastar]';

const ALTURA_BARRA = 64; // px a partir do topo da janela que servem de "barra de título"

export function iniciarArraste(e) {
  if (e.button !== 0 || e.pointerType === "touch") return;
  const janela = e.currentTarget;
  const alvo = e.target;
  if (!(alvo instanceof Element)) return;
  if (alvo.closest(INTERATIVOS)) return;
  const rect = janela.getBoundingClientRect();
  const naBarra = alvo.closest("[data-arrastar]") || e.clientY - rect.top < ALTURA_BARRA;
  if (!naBarra) return;

  e.preventDefault();
  const baseX = Number(janela.dataset.dx || 0);
  const baseY = Number(janela.dataset.dy || 0);
  const inicioX = e.clientX;
  const inicioY = e.clientY;
  const r0 = rect;
  janela.style.transition = "none";
  document.body.style.userSelect = "none";
  document.body.style.cursor = "grabbing";

  const mover = (ev) => {
    let dx = ev.clientX - inicioX;
    let dy = ev.clientY - inicioY;
    // não deixa a janela sair da tela (sempre sobra um pedaço para pegar de volta)
    const minX = -(r0.left + r0.width - 120);
    const maxX = window.innerWidth - r0.left - 120;
    const minY = -r0.top;
    const maxY = window.innerHeight - r0.top - 48;
    dx = Math.min(Math.max(dx, minX), maxX);
    dy = Math.min(Math.max(dy, minY), maxY);
    const nx = baseX + dx;
    const ny = baseY + dy;
    janela.dataset.dx = String(nx);
    janela.dataset.dy = String(ny);
    janela.style.marginLeft = nx + "px";
    janela.style.marginTop = ny + "px";
  };
  const soltar = () => {
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerup", soltar);
    window.removeEventListener("pointercancel", soltar);
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  };
  window.addEventListener("pointermove", mover);
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);
}
