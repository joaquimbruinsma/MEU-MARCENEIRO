import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function criar(fd: FormData) {
  "use server";
  const s = await createClient();
  const v = (k: string) => String(fd.get(k) || "").trim() || null;
  const num = (k: string) => (v(k) ? Number(v(k)) : null);
  const { error } = await s.from("veiculos").insert({
    cliente_id: v("cliente_id"), placa: v("placa"), marca: v("marca"), modelo: v("modelo"),
    ano_modelo: num("ano_modelo"), cor: v("cor"), km_atual: num("km_atual"),
  });
  if (error) redirect("/veiculos?erro=" + encodeURIComponent(error.message));
  revalidatePath("/veiculos");
  redirect("/veiculos");
}

export default async function Veiculos({ searchParams }: { searchParams: Promise<{ q?: string; erro?: string }> }) {
  const { q, erro } = await searchParams;
  const s = await createClient();
  const { data: clientes } = await s.from("clientes").select("id,nome").order("nome");
  let query = s.from("veiculos").select("id,placa,marca,modelo,ano_modelo,km_atual,clientes(nome)").order("placa");
  if (q) query = query.ilike("placa", `%${q.replace(/[^A-Za-z0-9]/g, "")}%`);
  const { data: lista } = await query;
  return (
    <>
      <h1 className="text-3xl font-bold">Veículos</h1>
      {erro && <p role="alert" className="my-4 max-w-2xl rounded bg-red-100 p-3 text-sm text-red-800">{erro}</p>}
      <details className="my-6 max-w-2xl rounded border border-slate-300 bg-white p-4">
        <summary className="cursor-pointer font-semibold">Novo veículo</summary>
        <form action={criar} className="mt-4 grid gap-3 sm:grid-cols-2">
          <select name="cliente_id" required className="input sm:col-span-2" defaultValue="">
            <option value="" disabled>Escolha o cliente</option>
            {(clientes || []).map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <input name="placa" required placeholder="Placa (ABC1D23)" className="input" />
          <input name="marca" placeholder="Marca" className="input" />
          <input name="modelo" required placeholder="Modelo" className="input" />
          <input name="ano_modelo" type="number" placeholder="Ano do modelo" className="input" />
          <input name="cor" placeholder="Cor" className="input" />
          <input name="km_atual" type="number" placeholder="Km atual" className="input" />
          <button className="btn sm:col-span-2">Salvar veículo</button>
        </form>
      </details>
      <form className="mb-4 flex max-w-md gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por placa" className="input" />
        <button className="btn">Buscar</button>
      </form>
      <table className="w-full max-w-3xl">
        <thead><tr><th className="th">Placa</th><th className="th">Veículo</th><th className="th">Cliente</th><th className="th">Km</th></tr></thead>
        <tbody>
          {(lista || []).map((v: any) => (
            <tr key={v.id}><td className="td font-semibold">{v.placa}</td><td className="td">{v.marca} {v.modelo} {v.ano_modelo}</td><td className="td">{v.clientes?.nome}</td><td className="td">{v.km_atual}</td></tr>
          ))}
          {!lista?.length && <tr><td className="td" colSpan={4}>Nenhum veículo encontrado.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
