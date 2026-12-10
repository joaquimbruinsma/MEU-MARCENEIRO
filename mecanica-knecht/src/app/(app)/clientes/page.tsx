import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function criar(fd: FormData) {
  "use server";
  const s = await createClient();
  const v = (k: string) => String(fd.get(k) || "").trim() || null;
  const { error } = await s.from("clientes").insert({
    nome: v("nome"), cpf_cnpj: v("cpf_cnpj"), telefone: v("telefone"),
    whatsapp: v("whatsapp"), email: v("email"), cidade: v("cidade"),
  });
  if (error) redirect("/clientes?erro=" + encodeURIComponent(error.message));
  revalidatePath("/clientes");
  redirect("/clientes");
}

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; erro?: string }> }) {
  const { q, erro } = await searchParams;
  const s = await createClient();
  let query = s.from("clientes").select("id,nome,cpf_cnpj,telefone,cidade").order("nome");
  if (q) query = query.ilike("nome", `%${q}%`);
  const { data: lista } = await query;
  return (
    <>
      <h1 className="text-3xl font-bold">Clientes</h1>
      {erro && <p role="alert" className="my-4 max-w-2xl rounded bg-red-100 p-3 text-sm text-red-800">{erro}</p>}
      <details className="my-6 max-w-2xl rounded border border-slate-300 bg-white p-4">
        <summary className="cursor-pointer font-semibold">Novo cliente</summary>
        <form action={criar} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input name="nome" required placeholder="Nome completo" className="input sm:col-span-2" />
          <input name="cpf_cnpj" placeholder="CPF ou CNPJ" className="input" />
          <input name="telefone" placeholder="Telefone" className="input" />
          <input name="whatsapp" placeholder="WhatsApp" className="input" />
          <input name="email" type="email" placeholder="E-mail" className="input" />
          <input name="cidade" placeholder="Cidade" className="input sm:col-span-2" />
          <button className="btn sm:col-span-2">Salvar cliente</button>
        </form>
      </details>
      <form className="mb-4 flex max-w-md gap-2">
        <input name="q" defaultValue={q} placeholder="Buscar por nome" className="input" />
        <button className="btn">Buscar</button>
      </form>
      <table className="w-full max-w-3xl">
        <thead><tr><th className="th">Nome</th><th className="th">CPF/CNPJ</th><th className="th">Telefone</th><th className="th">Cidade</th></tr></thead>
        <tbody>
          {(lista || []).map((c: any) => (
            <tr key={c.id}><td className="td">{c.nome}</td><td className="td">{c.cpf_cnpj}</td><td className="td">{c.telefone}</td><td className="td">{c.cidade}</td></tr>
          ))}
          {!lista?.length && <tr><td className="td" colSpan={4}>Nenhum cliente encontrado.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
