import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { STATUS, brl, data } from "@/lib/os";

async function criar(fd: FormData) {
  "use server";
  const s = await createClient();
  const v = (k: string) => String(fd.get(k) || "").trim() || null;
  const { data: vei } = await s.from("veiculos").select("cliente_id").eq("id", v("veiculo_id")).single();
  const { error } = await s.from("ordens_servico").insert({
    veiculo_id: v("veiculo_id"), cliente_id: vei?.cliente_id,
    km_entrada: v("km_entrada") ? Number(v("km_entrada")) : null,
    defeito_relatado: v("defeito_relatado"),
    valor_mao_de_obra: Number(v("valor_mao_de_obra") || 0),
    valor_pecas: Number(v("valor_pecas") || 0),
  });
  if (error) redirect("/ordens?erro=" + encodeURIComponent(error.message));
  revalidatePath("/ordens");
  redirect("/ordens");
}

async function mudarStatus(fd: FormData) {
  "use server";
  const s = await createClient();
  const status = String(fd.get("status"));
  const patch: any = { status };
  if (status === "pronta") patch.data_conclusao = new Date().toISOString();
  if (status === "entregue") patch.data_entrega = new Date().toISOString();
  await s.from("ordens_servico").update(patch).eq("id", String(fd.get("id")));
  revalidatePath("/ordens");
}

export default async function Ordens({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const s = await createClient();
  const [{ data: veiculos }, { data: lista }] = await Promise.all([
    s.from("veiculos").select("id,placa,modelo,clientes(nome)").order("placa"),
    s.from("ordens_servico").select("id,numero,status,data_entrada,valor_total,defeito_relatado,veiculos(placa,modelo),clientes(nome)")
      .order("numero", { ascending: false }),
  ]);
  return (
    <>
      <h1 className="text-3xl font-bold">Ordens de serviço</h1>
      {erro && <p role="alert" className="my-4 max-w-2xl rounded bg-red-100 p-3 text-sm text-red-800">{erro}</p>}
      <details className="my-6 max-w-2xl rounded border border-slate-300 bg-white p-4">
        <summary className="cursor-pointer font-semibold">Nova ordem de serviço</summary>
        <form action={criar} className="mt-4 grid gap-3 sm:grid-cols-2">
          <select name="veiculo_id" required defaultValue="" className="input sm:col-span-2">
            <option value="" disabled>Escolha o veículo</option>
            {(veiculos || []).map((v: any) => <option key={v.id} value={v.id}>{v.placa} · {v.modelo} · {v.clientes?.nome}</option>)}
          </select>
          <input name="km_entrada" type="number" placeholder="Km de entrada" className="input sm:col-span-2" />
          <textarea name="defeito_relatado" rows={3} placeholder="Defeito relatado pelo cliente" className="input sm:col-span-2" />
          <input name="valor_mao_de_obra" type="number" step="0.01" min="0" placeholder="Mão de obra (R$)" className="input" />
          <input name="valor_pecas" type="number" step="0.01" min="0" placeholder="Peças (R$)" className="input" />
          <button className="btn sm:col-span-2">Abrir ordem de serviço</button>
        </form>
      </details>
      <table className="w-full max-w-5xl">
        <thead><tr><th className="th">Nº</th><th className="th">Veículo</th><th className="th">Cliente</th><th className="th">Entrada</th><th className="th">Total</th><th className="th">Status</th></tr></thead>
        <tbody>
          {(lista || []).map((o: any) => (
            <tr key={o.id}>
              <td className="td font-semibold">{o.numero}</td>
              <td className="td">{o.veiculos?.placa} · {o.veiculos?.modelo}</td>
              <td className="td">{o.clientes?.nome}</td>
              <td className="td">{data(o.data_entrada)}</td>
              <td className="td">{brl(o.valor_total)}</td>
              <td className="td">
                <form action={mudarStatus} className="flex gap-2">
                  <input type="hidden" name="id" value={o.id} />
                  <select name="status" defaultValue={o.status} className="input !w-auto" aria-label={`Status da OS ${o.numero}`}>
                    {Object.entries(STATUS).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
                  </select>
                  <button className="btn">Salvar</button>
                </form>
              </td>
            </tr>
          ))}
          {!lista?.length && <tr><td className="td" colSpan={6}>Nenhuma ordem de serviço ainda.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
