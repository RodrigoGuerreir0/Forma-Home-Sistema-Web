import { Box, Disc3, Droplet, Layers, Paperclip } from "lucide-react";

// Modelos do "Novo insumo": preenchem tipo, unidade e embalagem. Nome, mínimo e estoque inicial ficam como estão.
export const MODELOS = [
  { id: "filamento-1kg", label: "Filamento 1 kg", icon: Disc3, placeholder: "Ex.: Filamento PLA Branco",
    f: { grupo: "producao", unidade: "g", usaEmb: true, embalagem_nome: "rolo", embalagem_qtd: "1000", unidade_consumo_nome: "", corte_isopor: false } },
  { id: "filamento-500g", label: "Filamento 500 g", icon: Disc3, placeholder: "Ex.: Filamento PETG Preto",
    f: { grupo: "producao", unidade: "g", usaEmb: true, embalagem_nome: "rolo", embalagem_qtd: "500", unidade_consumo_nome: "", corte_isopor: false } },
  { id: "embalagem", label: "Embalagem", icon: Box, placeholder: "Ex.: Caixa de papelão 20×20×20",
    f: { grupo: "producao", unidade: "un", usaEmb: false, unidade_consumo_nome: "", corte_isopor: false } },
  { id: "isopor", label: "Isopor", icon: Layers, placeholder: "Ex.: Placa de isopor 100×50",
    f: { grupo: "producao", unidade: "un", usaEmb: true, embalagem_nome: "placa", embalagem_qtd: "", unidade_consumo_nome: "bolinha", corte_isopor: true } },
  { id: "tinta", label: "Tinta ou cola", icon: Droplet, placeholder: "Ex.: Tinta acrílica branca",
    f: { grupo: "producao", unidade: "ml", usaEmb: false, unidade_consumo_nome: "", corte_isopor: false } },
  { id: "uso-consumo", label: "Uso e consumo", icon: Paperclip, placeholder: "Ex.: Fita adesiva",
    f: { grupo: "uso_consumo", unidade: "un", usaEmb: false, unidade_consumo_nome: "", corte_isopor: false } },
];
