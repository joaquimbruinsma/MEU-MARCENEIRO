import { createClient } from "@/lib/supabase/server";
import { STATUS, data } from "@/lib/os";

export default async function Inicio() {
  const s = await createClient();
  const [os, cli, vei, ult] = await Promise.all([
    s.from("ordens_servico").select("status"),
    s.from("clientes").select("id", { count: "exact", head: true }),
    s.from("veiculos").select("id", { count: "exact", head: true }),
    s.from("ordens_servico").select("numero,status,data_entrada,veiculos(placa,modelo)")
      .order("data_entrada", { ascending: false }).limit(6),
  ]);
  const n = (...st: string[]) => (os.data || []).filter((o: any) => st.includes(o.status)).length;
  const numeros = [
    ["Em andamento", n("aberta", "em_andamento")],
    ["Aguardando peça", n("aguardando_peca")],
    ["Prontas para entrega", n("pronta")],
    ["Clientes", cli.count ?? 0],
    ["Veículos", vei.count ?? 0],
  ];
  return (
    <>
      <h1 className="text-3xl font-bold">Início</h1>
      <div className="my-8 flex flex-wrap gap-y-4">
        {numeros.map(([nome, v], i) => (
          <div key={nome as string} className={`pr-8 ${i ? "border-l border-slate-300 pl-8" : ""}`}>
            <p className="text-4xl font-bold text-petrol">{v}</p>
            <p className="text-sm">{nome}</p>
          </div>
        ))}
      </div>
      <h2 className="mb-2 text-xl font-semibold">Últimas ordens de serviço</h2>
      <table className="w-full max-w-3xl">
        <thead><tr><th className="th">Nº</th><th className="th">Veículo</th><th className="th">Status</th><th className="th">Entrada</th></tr></thead>
        <tbody>
          {(ult.data || []).map((o: any) => (
            <tr key={o.numero}>
              <td className="td">{o.numero}</td>
              <td className="td">{o.veiculos?.placa} · {o.veiculos?.modelo}</td>
              <td className="td">{STATUS[o.status]}</td>
              <td className="td">{data(o.data_entrada)}</td>
            </tr>
          ))}
          {!ult.data?.length && <tr><td className="td" colSpan={4}>Nenhuma ordem de serviço ainda. Cadastre um cliente e um veículo para abrir a primeira.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
