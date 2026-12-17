// Logo da Forma Home desenhada em vetor (fica nítida em qualquer tamanho)
const CAMADAS = [632, 687, 736];
const camada = (y) => `M619.5,${y - 27.5} L553,${y} L802,${y + 103} L1045,${y} L978.5,${y - 27.5}`;

export default function LogoFormaHome({ className = "h-9 w-9", traco = 1.2 }) {
  return (
    <svg viewBox="545 398 510 445" className={className} role="img" aria-label="Forma Home" fill="none"
      stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <g strokeWidth={traco} vectorEffect="non-scaling-stroke">
        <path vectorEffect="non-scaling-stroke" d="M622,710 L622,492 L802,404 L978,492 L978,546 L1045,577 L802,680 L553,577 L619.5,549.5" />
        {CAMADAS.map((y) => <path key={y} vectorEffect="non-scaling-stroke" d={camada(y)} />)}
      </g>
    </svg>
  );
}
