export const STATUS: Record<string, string> = {
  aberta: "Aberta",
  em_andamento: "Em andamento",
  aguardando_peca: "Aguardando peça",
  pronta: "Pronta para entrega",
  entregue: "Entregue",
  cancelada: "Cancelada",
};
export const brl = (v: any) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const data = (v: any) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
