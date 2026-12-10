import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function entrar(fd: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(fd.get("email")),
    password: String(fd.get("senha")),
  });
  if (error) redirect("/login?erro=1");
  redirect("/");
}

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <section className="flex flex-col justify-end bg-petrol p-10 text-white">
        <h1 className="text-5xl font-bold leading-none">Mecânica<br />Knecht</h1>
        <p className="mt-4 max-w-sm text-white/80">Ordens de serviço, clientes e veículos da oficina em um só lugar.</p>
      </section>
      <section className="flex items-center justify-center p-10">
        <form action={entrar} className="w-full max-w-sm space-y-4">
          <h2 className="text-2xl font-semibold">Entrar</h2>
          {erro && <p role="alert" className="rounded bg-red-100 p-3 text-sm text-red-800">E-mail ou senha incorretos.</p>}
          <label className="block text-sm font-medium">E-mail
            <input name="email" type="email" required autoComplete="email" className="input mt-1" />
          </label>
          <label className="block text-sm font-medium">Senha
            <input name="senha" type="password" required autoComplete="current-password" className="input mt-1" />
          </label>
          <button className="btn w-full">Entrar</button>
        </form>
      </section>
    </main>
  );
}
